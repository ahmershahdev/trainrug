import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import { randomUUID } from "node:crypto";
import { existsSync, mkdtempSync, unlinkSync, rmdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../server/app";
import { createResendMailer } from "../server/mail";
import { verifyCaptcha, type CaptchaConfig } from "../server/bot-protection";
import { LocalStore, connectStore, type Store } from "../server/store";
import { MongoClient } from "mongodb";
import { exercises, today } from "../shared/domain";
import { exerciseGuides, guideFor, mediaFor } from "../shared/exercise-guides";

let server: Server;
let origin: string;
let database: Store;
const databaseName = `trainrung_test_${randomUUID().replaceAll("-", "")}`;
test("editorial exercise guides match the catalogue and local media", () => {
  assert.equal(Object.keys(exerciseGuides).length, exercises.length);
  for (const exercise of exercises) {
    const guide = guideFor(exercise);
    assert.ok(guide, exercise.name);
    assert.equal(guide.phases.length, 3);
    assert.ok(
      guide.phases.every(
        (phase) =>
          phase.title && phase.cue && ["start", "work"].includes(phase.image),
      ),
    );
    assert.ok(
      guide.primary.length &&
        guide.supporting.length &&
        guide.formChecks.length &&
        guide.commonMistakes.length,
    );
    assert.ok(guide.summary && guide.easier && guide.harder && guide.practice);
    assert.ok(["vertical", "horizontal"].includes(guide.layout));
    assert.equal(new URL(guide.reference.url).protocol, "https:");
    const media = mediaFor(exercise);
    assert.ok(media);
    for (const asset of [media.video, media.poster, media.captions]) {
      assert.ok(existsSync(join(process.cwd(), "public", asset)), asset);
    }
  }
});
before(async () => {
  database = await connectStore(process.env.TEST_MONGODB_URI, databaseName);
  server = createApp(database, {
    production: false,
    origin: "http://localhost",
    adminEmail: "admin@example.test",
  }).listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  origin = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
});
after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await database.close();
  if (process.env.TEST_MONGODB_URI) {
    const client = new MongoClient(process.env.TEST_MONGODB_URI);
    await client.connect();
    try {
      await client.db(databaseName).dropDatabase();
    } finally {
      await client.close();
    }
  }
});
test(
  "shared Mongo rate counters are atomic",
  { skip: !process.env.TEST_MONGODB_URI },
  async () => {
    const counter = database.rateLimitStore!("test-counter", 60_000);
    const increments = await Promise.all(
      Array.from({ length: 10 }, () => counter.increment("same-client")),
    );
    assert.deepEqual(
      increments.map((entry) => entry.totalHits).sort((a, b) => a - b),
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    );
    await counter.resetKey("same-client");
    assert.equal((await counter.increment("same-client")).totalHits, 1);
  },
);

class Client {
  constructor(private base = origin) {}
  cookies = new Map<string, string>();
  csrf = "";
  async request(
    path: string,
    method = "GET",
    body?: unknown,
    headers: Record<string, string> = {},
  ) {
    const res = await fetch(`${this.base}/api${path}`, {
      method,
      headers: {
        cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; "),
        ...(method === "GET"
          ? {}
          : {
              "Content-Type": "application/json",
              "X-CSRF-Token": this.csrf,
              origin: this.base,
            }),
        ...headers,
      },
      body: method === "GET" ? undefined : JSON.stringify(body ?? {}),
    });
    for (const raw of res.headers.getSetCookie()) {
      const [kv] = raw.split(";");
      const pos = kv.indexOf("=");
      this.cookies.set(kv.slice(0, pos), kv.slice(pos + 1));
    }
    const data = await res.json();
    if (data.csrf) this.csrf = data.csrf;
    return { status: res.status, data, headers: res.headers };
  }
  async start() {
    return this.request("/session");
  }
  async demo() {
    await this.start();
    return this.request("/auth/demo", "POST");
  }
}
test("reCAPTCHA v3 action, score, hostname and v2 fallback protect accounts", async () => {
  const requests: string[] = [];
  const config: CaptchaConfig = {
    v3SiteKey: "public-v3",
    v2SiteKey: "public-v2",
    v3Secret: "secret-v3",
    v2Secret: "secret-v2",
    minScore: 0.5,
    hostnames: ["localhost"],
    verify: async (_url, options) => {
      const body = options?.body as URLSearchParams;
      const proof = body.get("response")!;
      requests.push(proof);
      if (proof === "outage") return new Response("", { status: 503 });
      if (proof === "duplicate")
        return Response.json({
          success: false,
          "error-codes": ["timeout-or-duplicate"],
        });
      if (proof === "malformed")
        return Response.json({ success: "true", hostname: "localhost" });
      if (proof === "checkbox")
        return Response.json({ success: true, hostname: "localhost" });
      return Response.json({
        success: true,
        hostname: proof === "foreign" ? "attacker.example" : "localhost",
        action: proof === "wrong-action" ? "login" : "register",
        score: proof === "low" ? 0.2 : 0.9,
        ...(proof === "quota" ? { "error-codes": ["Over free quota."] } : {}),
      });
    },
  };
  assert.equal(
    await verifyCaptcha(config, "register", { v3: "wrong-action" }),
    "challenge",
  );
  assert.equal(
    await verifyCaptcha(config, "register", { v3: "foreign" }),
    "challenge",
  );
  assert.equal(
    await verifyCaptcha(config, "register", { v3: "quota" }),
    "challenge",
  );
  assert.equal(
    await verifyCaptcha(config, "register", { v3: "high" }),
    "passed",
  );
  assert.equal(
    await verifyCaptcha(config, "register", { v3: "high", v2: "checkbox" }),
    "challenge",
  );
  assert.equal(
    await verifyCaptcha(config, "register", { v2: "duplicate" }),
    "challenge",
  );
  assert.equal(
    await verifyCaptcha(config, "register", { v2: "malformed" }),
    "unavailable",
  );
  let release!: () => void;
  const barrier = new Promise<void>((resolve) => {
    release = resolve;
  });
  const throttledConfig: CaptchaConfig = {
    ...config,
    verify: async () => {
      await barrier;
      return Response.json({ success: true, hostname: "localhost" });
    },
  };
  const pending = Array.from({ length: 32 }, () =>
    verifyCaptcha(throttledConfig, "register", { v2: "fixture" }),
  );
  try {
    assert.equal(
      await verifyCaptcha(throttledConfig, "register", { v2: "extra" }),
      "unavailable",
    );
  } finally {
    release();
  }
  assert.ok(
    (await Promise.all(pending)).every((result) => result === "passed"),
  );
  const captchaServer = createApp(new LocalStore(), {
    production: false,
    origin: "http://localhost",
    captcha: config,
  }).listen(0, "127.0.0.1");
  await new Promise<void>((resolve) =>
    captchaServer.once("listening", resolve),
  );
  try {
    const client = new Client(
      `http://127.0.0.1:${(captchaServer.address() as { port: number }).port}`,
    );
    const session = await client.start();
    assert.deepEqual(session.data.captcha, {
      v3SiteKey: "public-v3",
      v2SiteKey: "public-v2",
    });
    assert.match(
      session.headers.get("content-security-policy")!,
      /www\.google\.com\/recaptcha/,
    );
    const data = {
      email: "captcha@example.test",
      name: "Captcha test",
      password: "Synthetic strong password",
      consent: true,
    };
    const before = requests.length;
    assert.equal(
      (
        await client.request("/auth/register", "POST", {
          ...data,
          website: "bot",
          captcha: { v3: "high" },
        })
      ).status,
      400,
    );
    assert.equal(requests.length, before);
    const missing = await client.request("/auth/register", "POST", data);
    assert.equal(missing.data.code, "CAPTCHA_REQUIRED");
    for (const route of ["/AUTH/REGISTER", "/auth/register/"]) {
      const bypass = await client.request(route, "POST", data);
      assert.equal(bypass.status, 403);
      assert.equal(bypass.data.code, "CAPTCHA_REQUIRED");
      assert.equal(
        (await client.request(route, "POST", { ...data, website: "bot" }))
          .status,
        400,
      );
    }
    const low = await client.request("/auth/register", "POST", {
      ...data,
      captcha: { v3: "low" },
      website: "",
    });
    assert.equal(low.data.code, "CAPTCHA_REQUIRED");
    const outage = await client.request("/auth/register", "POST", {
      ...data,
      captcha: { v3: "outage" },
    });
    assert.equal(outage.status, 503);
    const accepted = await client.request("/auth/register", "POST", {
      ...data,
      captcha: { v2: "checkbox" },
      website: "",
    });
    assert.equal(accepted.status, 201);
  } finally {
    await new Promise<void>((resolve) => captchaServer.close(() => resolve()));
  }
});
test("Resend delivery uses authenticated requests and the same idempotency key on retry", async () => {
  const calls: { headers: Record<string, string>; body: string }[] = [];
  const transport: typeof fetch = async (url, options) => {
    assert.equal(url, "https://api.resend.com/emails");
    calls.push({
      headers: options!.headers as Record<string, string>,
      body: options!.body as string,
    });
    return new Response("{}", { status: calls.length === 1 ? 503 : 200 });
  };
  await createResendMailer(
    "test-api-key",
    "Trainrung <mail@example.test>",
    transport,
  )(
    "member@example.test",
    "Verify your Trainrung account",
    "https://trainrug.ahmershah.dev/verify?token=synthetic&email=member@example.test",
  );
  assert.equal(calls.length, 2);
  assert.equal(calls[0].headers.Authorization, "Bearer test-api-key");
  assert.equal(
    calls[0].headers["Idempotency-Key"],
    calls[1].headers["Idempotency-Key"],
  );
  assert.equal(calls[0].body, calls[1].body);
  assert.equal(JSON.parse(calls[0].body).to[0], "member@example.test");
  assert.match(JSON.parse(calls[0].body).html, /Verify email/);
});
test("security headers, CSRF, private caching and validation", async () => {
  const c = new Client();
  const session = await c.start();
  assert.equal(session.status, 200);
  assert.match(session.headers.get("content-security-policy")!, /nonce-/);
  assert.match(session.headers.get("cache-control")!, /no-store/);
  assert.equal(
    (await c.request("/auth/demo", "POST", {}, { "X-CSRF-Token": "wrong" }))
      .status,
    403,
  );
  assert.equal(
    (
      await c.request(
        "/auth/demo",
        "POST",
        {},
        { origin: "https://attacker.test" },
      )
    ).status,
    403,
  );
  assert.equal((await c.request("/workspace")).status, 401);
  assert.equal(
    (await c.request("/workspace/profile", "PATCH", {}, { origin: "" })).status,
    403,
  );
  assert.equal(
    (
      await c.request("/workspace/profile", "PATCH", {
        oversized: "x".repeat(70_000),
      })
    ).status,
    413,
  );
  assert.equal(
    (
      await c.request(
        "/workspace/profile",
        "PATCH",
        {},
        { "Content-Encoding": "gzip" },
      )
    ).status,
    415,
  );
  await assert.rejects(
    database.find("account", { email: { $ne: null } } as never),
    /Invalid store lookup/,
  );
  assert.equal(
    (
      await c.request("/auth/register", "POST", {
        email: "weak@example.test",
        name: "Weak fixture",
        password: "aaaaaaaaaaaa",
        consent: true,
        website: "",
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await c.request("/auth/login", "POST", {
        email: { $ne: null },
        password: "anything",
      })
    ).status,
    400,
  );
  const library = await c.request("/exercises");
  assert.equal(library.status, 200);
  assert.match(library.headers.get("cache-control")!, /public/);
  for (const encoding of ["gzip", "br", "identity"]) {
    const response = await fetch(`${origin}/api/exercises`, {
      headers: { "Accept-Encoding": encoding },
    });
    assert.equal(response.status, 200);
    assert.equal(
      response.headers.get("content-encoding"),
      encoding === "identity" ? null : encoding,
    );
    assert.match(response.headers.get("vary")!, /Accept-Encoding/i);
    assert.deepEqual(await response.json(), library.data);
  }
});
test("production cookies, no cross-origin writes and account-scoped throttling", async () => {
  assert.throws(
    () =>
      createApp(new LocalStore(), {
        production: true,
        origin: "https://trainrug.ahmershah.dev",
      }),
    /CAPTCHA/,
  );
  const production = createApp(new LocalStore(), {
    production: true,
    origin: "https://trainrug.ahmershah.dev",
    allowDemo: false,
    mail: async () => {},
    captcha: {
      v3SiteKey: "test-v3",
      v2SiteKey: "test-v2",
      v3Secret: "test-secret-v3",
      v2Secret: "test-secret-v2",
      hostnames: ["trainrug.ahmershah.dev"],
      minScore: 0.5,
      verify: async () =>
        Response.json({ success: true, hostname: "trainrug.ahmershah.dev" }),
    },
  }).listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => production.once("listening", resolve));
  const base = `http://127.0.0.1:${(production.address() as { port: number }).port}`;
  try {
    const c = new Client(base);
    const session = await c.start();
    assert.match(
      session.headers.getSetCookie()[0],
      /__Host-tr_csrf=.*HttpOnly.*Secure.*SameSite=Strict/i,
    );
    assert.match(session.headers.get("strict-transport-security")!, /max-age=/);
    assert.equal(session.data.demoAvailable, false);
    assert.equal(
      (
        await c.request(
          "/auth/demo",
          "POST",
          {},
          { origin: "https://trainrug.ahmershah.dev" },
        )
      ).status,
      403,
    );
    const result = await c.request(
      "/auth/register",
      "POST",
      {
        email: "production@example.test",
        name: "Test",
        password: "Long synthetic password",
        consent: true,
        captcha: { v2: "fixture" },
      },
      { origin: "https://trainrug.ahmershah.dev" },
    );
    assert.equal(result.status, 201);
    assert.equal(result.data.developmentLink, undefined);
    let limited = 0;
    for (let i = 0; i < 13; i++) {
      const r = await c.request(
        "/auth/login",
        "POST",
        {
          email: "unknown@example.test",
          password: "wrong",
          captcha: { v2: "fixture" },
        },
        { origin: "https://trainrug.ahmershah.dev" },
      );
      if (r.status === 429) limited++;
    }
    assert.ok(limited >= 1);
  } finally {
    await new Promise<void>((resolve) => production.close(() => resolve()));
  }
});
test("concurrent workspace writes, replay and object scope", async () => {
  const a = new Client();
  const b = new Client();
  const seed = await a.demo();
  await b.demo();
  assert.equal(seed.status, 200);
  const operation = randomUUID();
  const payload = {
    version: seed.data.workspace.version,
    operation,
    value: { date: today(), amount: 250 },
  };
  const results = await Promise.all([
    a.request("/workspace/hydration", "POST", payload),
    a.request("/workspace/hydration", "POST", {
      ...payload,
      operation: randomUUID(),
      value: { date: today(), amount: 500 },
    }),
  ]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  const successful =
    results[0].status === 200 ? payload : { ...payload, operation: "unknown" };
  if (results[0].status === 200) {
    assert.equal(
      (await a.request("/workspace/hydration", "POST", successful)).status,
      200,
    );
  }
  const fresh = await a.request("/workspace");
  assert.equal(fresh.data.workspace.records.hydration.length, 2);
  const owned = fresh.data.workspace.records.hydration[0].id;
  const other = await b.request("/workspace");
  assert.equal(
    (
      await b.request("/workspace/hydration", "POST", {
        version: other.data.workspace.version,
        operation: randomUUID(),
        id: owned,
      })
    ).status,
    404,
  );
  assert.equal(
    (
      await a.request("/workspace/hydration", "POST", {
        version: fresh.data.workspace.version,
        operation: randomUUID(),
        value: { date: today(), amount: -1 },
      })
    ).status,
    400,
  );
  assert.equal((await a.request("/admin")).status, 403);
});
test("workout scheduling, record CRUD and editable model drafts", async () => {
  const c = new Client();
  const demo = await c.demo();
  let version = demo.data.workspace.version;
  async function save(kind: string, value: unknown, id?: string) {
    const result = await c.request(`/workspace/${kind}`, "POST", {
      version,
      operation: randomUUID(),
      value,
      id,
    });
    assert.equal(result.status, 200, JSON.stringify(result.data));
    version = result.data.workspace.version;
    return result.data.workspace.records[kind];
  }
  const scheduled = await save("schedule", {
    name: "Power day",
    date: today(),
    notes: "Planned workout",
  });
  const scheduleId = scheduled.find(
    (r: { name: string }) => r.name === "Power day",
  ).id;
  const recorded = await save("workouts", {
    name: "Power day",
    date: today(),
    duration: 32,
    notes: "Complete",
    sets: [{ exercise: "Goblet squat", count: 3, reps: 12, weight: 15 }],
    scheduleId,
  });
  assert.ok(
    recorded.some((record: { name: string }) => record.name === "Power day"),
  );
  assert.equal(
    (await c.request("/workspace")).data.workspace.records.schedule.length,
    0,
  );
  const nutrition = await save("nutrition", {
    name: "Test meal",
    date: today(),
    meal: "Lunch",
    calories: 500,
    protein: 22,
    carbs: 50,
    fat: 8,
  });
  const meal = nutrition.find((r: { name: string }) => r.name === "Test meal");
  await save(
    "nutrition",
    {
      name: "Updated meal",
      date: today(),
      meal: "Lunch",
      calories: 510,
      protein: 22,
      carbs: 50,
      fat: 8,
    },
    meal.id,
  );
  assert.ok(
    !(await save("nutrition", undefined, meal.id)).some(
      (r: { id: string }) => r.id === meal.id,
    ),
  );
  const model = await c.request("/recommend", "POST", { group: "Full body" });
  assert.equal(model.status, 200);
  assert.ok(model.data.exercises.length > 0);
  await save("plans", model.data);
  await save("habits", { name: "A short walk", date: today(), done: true });
  await save("feedback", {
    subject: "Test suggestion",
    message: "Useful workspace.",
  });
  assert.equal(
    (
      await c.request("/workspace/unknown", "POST", {
        version,
        operation: randomUUID(),
        value: {},
      })
    ).status,
    404,
  );
});
test("local persistence survives a new store instance", async () => {
  const directory = mkdtempSync(join(tmpdir(), "trainrung-"));
  const file = join(directory, "store.json");
  try {
    const local = new LocalStore(file);
    assert.equal(
      await local.create({
        _id: "fixture",
        version: 0,
        type: "event",
        members: ["member"],
      }),
      true,
    );
    assert.equal(
      await local.create({
        _id: "fixture",
        version: 0,
        type: "event",
        members: [],
      }),
      false,
    );
    const reopened = new LocalStore(file);
    assert.deepEqual((await reopened.get("fixture"))?.members, ["member"]);
    assert.equal(await reopened.get("constructor"), null);
  } finally {
    unlinkSync(file);
    rmdirSync(directory);
  }
});
test("account verification, login, password recovery, logout and trainer boundaries", async () => {
  const c = new Client();
  await c.start();
  const email = "member@example.test";
  const password = "A local strong password!";
  const registration = await c.request("/auth/register", "POST", {
    email,
    name: "Member",
    password,
    consent: true,
  });
  assert.equal(registration.status, 201);
  assert.equal(
    (await c.request("/auth/login", "POST", { email, password })).status,
    403,
  );
  const url = new URL(registration.data.developmentLink);
  const verification = await c.request("/auth/verify", "POST", {
    email,
    token: url.searchParams.get("token"),
  });
  assert.equal(verification.status, 200);
  assert.equal(verification.data.user.verified, true);
  const anonymous = new Client();
  await anonymous.start();
  assert.equal(
    (
      await c.request(
        "/workspace/profile",
        "PATCH",
        {},
        {
          cookie: `tr_session=${c.cookies.get("tr_session")}; tr_csrf=${anonymous.csrf}`,
          "X-CSRF-Token": anonymous.csrf,
        },
      )
    ).status,
    403,
  );
  assert.equal(
    (await c.request("/coaching/program", "POST", { member: "someone" }))
      .status,
    403,
  );
  assert.equal((await c.request("/auth/logout", "POST")).status, 200);
  assert.equal((await c.request("/workspace")).status, 401);
  const recovery = await c.request("/auth/recover", "POST", { email });
  const reset = new URL(recovery.data.developmentLink);
  const competing = await Promise.all(
    Array.from({ length: 2 }, () =>
      c.request("/auth/reset", "POST", {
        email,
        token: reset.searchParams.get("token"),
        password: "New strong passphrase!",
      }),
    ),
  );
  assert.equal(
    competing.filter((response) => response.status === 200).length,
    1,
  );
  assert.ok(competing.some((response) => [400, 409].includes(response.status)));
  assert.equal(
    (await c.request("/auth/login", "POST", { email, password })).status,
    401,
  );
  assert.equal(
    (
      await c.request("/auth/login", "POST", {
        email,
        password: "New strong passphrase!",
      })
    ).status,
    200,
  );
});
test("ten concurrent enrollment retries stay unique and capacity is respected", async () => {
  const clients = Array.from({ length: 10 }, () => new Client());
  await Promise.all(clients.map((c) => c.demo()));
  const joined = await Promise.all(
    clients.map((c) => c.request("/events/mobility", "POST", { join: true })),
  );
  assert.ok(joined.every((r) => r.status === 200));
  await Promise.all(
    clients.map((c) => c.request("/events/mobility", "POST", { join: true })),
  );
  const event = (await clients[0].request("/events")).data.find(
    (e: { id: string }) => e.id === "mobility",
  );
  assert.equal(event.booked, 10);
  await Promise.all(
    clients.map((c) => c.request("/events/mobility", "POST", { join: false })),
  );
  assert.equal(
    (await clients[0].request("/events")).data.find(
      (e: { id: string }) => e.id === "mobility",
    ).booked,
    0,
  );
});
test("competing enrollments cannot exceed event capacity", async () => {
  const eventId = `event-test-${randomUUID()}`;
  const members = Array.from({ length: 20 }, () => randomUUID());
  const joined = await Promise.all(
    members.map((member) =>
      database.changeEnrollment(eventId, member, 15, true),
    ),
  );
  assert.equal(joined.filter(Boolean).length, 15);
  const selected = members[joined.findIndex(Boolean)];
  assert.deepEqual(
    await database.changeEnrollment(eventId, selected, 15, true),
    { enrolled: true, booked: 15 },
  );
  assert.equal(
    await database.changeEnrollment(eventId, randomUUID(), 15, true),
    null,
  );
  assert.deepEqual(
    await database.changeEnrollment(eventId, selected, 15, false),
    { enrolled: false, booked: 14 },
  );
  assert.deepEqual(
    await database.changeEnrollment(eventId, randomUUID(), 15, true),
    { enrolled: true, booked: 15 },
  );
});
test("administrator, trainer consent, assigned program and catalog invalidation", async () => {
  const roleDatabaseName = `${databaseName}_roles`;
  const roleDatabase = await connectStore(
    process.env.TEST_MONGODB_URI,
    roleDatabaseName,
  );
  const local = createApp(roleDatabase, {
    production: false,
    origin: "http://localhost",
    adminEmail: "admin@example.test",
  }).listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => local.once("listening", resolve));
  const base = `http://127.0.0.1:${(local.address() as { port: number }).port}`;
  const password = "Test-only strong passphrase!";
  async function register(name: string, email: string) {
    const c = new Client(base);
    await c.start();
    const result = await c.request("/auth/register", "POST", {
      email,
      name,
      password,
      consent: true,
    });
    assert.equal(result.status, 201);
    const verification = await c.request("/auth/verify", "POST", {
      email,
      token: new URL(result.data.developmentLink).searchParams.get("token"),
    });
    assert.equal(verification.status, 200);
    return { c, snapshot: verification.data };
  }
  try {
    const admin = await register("Admin", "admin@example.test");
    const trainer = await register("Coach", "trainer@example.test");
    const member = await register("Member", "client@example.test");
    assert.equal(admin.snapshot.user.role, "admin");
    const listing = await admin.c.request("/admin");
    const coach = listing.data.accounts.find(
      (a: { email: string }) => a.email === "trainer@example.test",
    );
    assert.equal(
      (
        await admin.c.request(`/admin/${coach.id}`, "PATCH", {
          role: "trainer",
          suspended: false,
          version: coach.version,
        })
      ).status,
      200,
    );
    assert.equal((await trainer.c.request("/workspace")).status, 401);
    assert.equal(
      (
        await trainer.c.request("/auth/login", "POST", {
          email: "trainer@example.test",
          password,
        })
      ).data.user.role,
      "trainer",
    );
    const profile = {
      ...member.snapshot.workspace.profile,
      trainerEmail: "trainer@example.test",
      consent: true,
    };
    const updated = await member.c.request("/workspace/profile", "PATCH", {
      version: member.snapshot.workspace.version,
      operation: randomUUID(),
      value: profile,
    });
    assert.equal(updated.status, 200);
    const trainerView = await trainer.c.request("/coaching");
    assert.equal(trainerView.data.people[0].id, member.snapshot.user.id);
    assert.equal(
      (
        await trainer.c.request("/coaching/message", "POST", {
          to: member.snapshot.user.id,
          body: "Review your planned routine.",
          operation: randomUUID(),
        })
      ).status,
      201,
    );
    assert.equal(
      (
        await trainer.c.request("/coaching/program", "POST", {
          member: member.snapshot.user.id,
          operation: randomUUID(),
          plan: {
            name: "Foundation",
            description: "A reviewed routine",
            exercises: ["Goblet squat"],
            days: 2,
          },
        })
      ).status,
      201,
    );
    const memberView = await member.c.request("/coaching");
    assert.equal(memberView.data.programs[0].name, "Foundation");
    assert.equal(memberView.data.messages.length, 1);
    assert.equal(
      (
        await member.c.request("/workspace/profile", "PATCH", {
          version: updated.data.workspace.version,
          operation: randomUUID(),
          value: { ...profile, consent: false },
        })
      ).status,
      200,
    );
    assert.equal((await trainer.c.request("/coaching")).data.people.length, 0);
    assert.equal(
      (
        await trainer.c.request("/coaching/message", "POST", {
          to: member.snapshot.user.id,
          body: "Denied",
          operation: randomUUID(),
        })
      ).status,
      403,
    );
    const old = await member.c.request("/exercises");
    const oldTag = old.headers.get("etag")!;
    assert.ok(oldTag);
    const unchanged = await fetch(`${base}/api/exercises`, {
      headers: { "If-None-Match": oldTag, "Cache-Control": "max-age=0" },
    });
    assert.equal(unchanged.status, 304);
    assert.match(unchanged.headers.get("vary")!, /Accept-Encoding/i);
    const current = await admin.c.request("/admin");
    const newExercise = {
      name: "Test movement",
      group: "Core",
      equipment: "Bodyweight",
      level: "Beginner",
      instruction: "Move with control.",
    };
    const catalogEdit = {
      version: current.data.catalog.version,
      value: newExercise,
    };
    assert.equal(
      (await admin.c.request("/admin/catalog", "POST", catalogEdit)).status,
      200,
    );
    assert.equal(
      (await admin.c.request("/admin/catalog", "POST", catalogEdit)).status,
      409,
    );
    const catalog = await member.c.request("/exercises");
    assert.ok(
      catalog.data.some((e: { name: string }) => e.name === newExercise.name),
    );
    assert.notEqual(old.headers.get("etag"), catalog.headers.get("etag"));
    const revalidated = await fetch(`${base}/api/exercises`, {
      headers: { "If-None-Match": oldTag, "Cache-Control": "max-age=0" },
    });
    assert.equal(revalidated.status, 200);
    assert.deepEqual(await revalidated.json(), catalog.data);
    const updatedCatalog = await admin.c.request("/admin");
    assert.equal(
      (
        await admin.c.request("/admin/catalog", "POST", {
          version: updatedCatalog.data.catalog.version,
          value: { ...newExercise, name: "Test—movement" },
        })
      ).status,
      409,
    );
    assert.equal(
      (await member.c.request("/admin/catalog", "POST", catalogEdit)).status,
      403,
    );
  } finally {
    await new Promise<void>((resolve) => local.close(() => resolve()));
    await roleDatabase.close();
    if (process.env.TEST_MONGODB_URI) {
      const client = new MongoClient(process.env.TEST_MONGODB_URI);
      await client.connect();
      try {
        await client.db(roleDatabaseName).dropDatabase();
      } finally {
        await client.close();
      }
    }
  }
});

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { Server } from "node:http";
import { performance } from "node:perf_hooks";
import { setTimeout as delay } from "node:timers/promises";
import { MongoClient } from "mongodb";
import { createApp } from "../server/app";
import { connectStore, type Store } from "../server/store";
import { today, type Workspace } from "../shared/domain";

const uri = process.env.TEST_MONGODB_URI;
assert.ok(uri, "Set TEST_MONGODB_URI to a disposable local MongoDB instance.");
const address = new URL(uri);
assert.ok(
  address.protocol === "mongodb:" &&
    ["127.0.0.1", "localhost", "[::1]"].includes(address.hostname),
  "The stress harness only accepts a loopback MongoDB URI.",
);
const databaseName = `trainrung_stress_${randomUUID().replaceAll("-", "")}`;
let store: Store | undefined;
let server: Server | undefined;
let origin = "";
let nextClient = 1;

type Snapshot = { user: { id: string }; workspace: Workspace };
type Command = { version: number; operation: string; value: unknown };

class Measurements {
  readonly samples: number[] = [];
  readonly statuses = new Map<number, number>();

  record(status: number, ms: number) {
    this.samples.push(ms);
    this.statuses.set(status, (this.statuses.get(status) ?? 0) + 1);
  }

  report(name: string, clients: number, elapsedMs: number) {
    const sorted = [...this.samples].sort((a, b) => a - b);
    const percentile = (p: number) =>
      Number(sorted[Math.ceil(sorted.length * p) - 1].toFixed(2));
    console.log(
      JSON.stringify({
        phase: name,
        clients,
        requests: sorted.length,
        statuses: Object.fromEntries(this.statuses),
        seconds: Number((elapsedMs / 1000).toFixed(2)),
        p50Ms: percentile(0.5),
        p95Ms: percentile(0.95),
        p99Ms: percentile(0.99),
      }),
    );
  }
}

class Client {
  private cookies = new Map<string, string>();
  private csrf = "";
  private readonly ip = `192.0.2.${nextClient++}`;
  private initial!: Snapshot;
  private added = 0;

  async request<T>(path: string, body?: unknown, measurements?: Measurements) {
    const start = performance.now();
    const response = await fetch(`${origin}/api${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        "X-Forwarded-For": this.ip,
        cookie: [...this.cookies]
          .map(([key, value]) => `${key}=${value}`)
          .join("; "),
        ...(body === undefined
          ? {}
          : {
              "Content-Type": "application/json",
              "X-CSRF-Token": this.csrf,
              origin,
            }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
    for (const cookie of response.headers.getSetCookie()) {
      const pair = cookie.split(";")[0];
      const separator = pair.indexOf("=");
      this.cookies.set(pair.slice(0, separator), pair.slice(separator + 1));
    }
    const data = (await response.json()) as T & { csrf?: string };
    if (typeof data.csrf === "string") this.csrf = data.csrf;
    measurements?.record(response.status, performance.now() - start);
    return { status: response.status, data };
  }

  async start() {
    assert.equal((await this.request("/session")).status, 200);
    const result = await this.request<Snapshot>("/auth/demo", {});
    assert.equal(result.status, 200);
    assert.ok(result.data.user.id);
    this.initial = result.data;
  }

  async workspace() {
    const result = await this.request<Snapshot>("/workspace");
    assert.equal(result.status, 200);
    return result.data;
  }

  async cycle(measurements: Measurements) {
    const catalog = await this.request<unknown[]>(
      "/exercises",
      undefined,
      measurements,
    );
    assert.equal(catalog.status, 200);
    assert.equal(catalog.data.length, 12);
    const previous = await this.request<Snapshot>(
      "/workspace",
      undefined,
      measurements,
    );
    assert.equal(previous.status, 200);
    const command: Command = {
      version: previous.data.workspace.version,
      operation: randomUUID(),
      value: { date: today(), amount: 250 },
    };
    const saved = await this.request<Snapshot>(
      "/workspace/hydration",
      command,
      measurements,
    );
    assert.equal(saved.status, 200);
    const replay = await this.request<Snapshot>(
      "/workspace/hydration",
      command,
      measurements,
    );
    assert.equal(replay.status, 200);
    assert.equal(replay.data.workspace.version, saved.data.workspace.version);
    assert.equal(
      replay.data.workspace.records.hydration.length,
      saved.data.workspace.records.hydration.length,
    );
    const workout = await this.request<Snapshot>(
      "/workspace/workouts",
      {
        version: replay.data.workspace.version,
        operation: randomUUID(),
        value: {
          name: `Stress fixture ${this.added + 1}`,
          date: today(),
          duration: 20,
          notes: "Synthetic local stress fixture",
          sets: [{ exercise: "Goblet squat", count: 3, reps: 12, weight: 15 }],
        },
      },
      measurements,
    );
    assert.equal(workout.status, 200);
    this.added++;
  }

  async verify() {
    const latest = await this.workspace();
    assert.equal(latest.user.id, this.initial.user.id);
    assert.equal(
      latest.workspace.records.hydration.length,
      this.initial.workspace.records.hydration.length + this.added,
    );
    assert.equal(
      latest.workspace.records.workouts.length,
      this.initial.workspace.records.workouts.length + this.added,
    );
    assert.equal(
      latest.workspace.version,
      this.initial.workspace.version + this.added * 2,
    );
    return latest;
  }
}

async function openServer() {
  store = await connectStore(uri, databaseName);
  // The proxy is simulated only on this loopback listener so test clients have distinct IP budgets.
  server = createApp(store, {
    production: false,
    origin: "http://localhost",
    trustProxy: 1,
  }).listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server!.once("listening", resolve));
  const bound = server.address();
  assert.ok(bound && typeof bound !== "string");
  origin = `http://127.0.0.1:${bound.port}`;
}

async function closeServer() {
  if (server) {
    const closing = server;
    server = undefined;
    await new Promise<void>((resolve, reject) =>
      closing.close((error) => (error ? reject(error) : resolve())),
    );
  }
  if (store) {
    await store.close();
    store = undefined;
  }
}

async function phase(name: string, count: number, cycles: number, pauseMs = 0) {
  const clients = Array.from({ length: count }, () => new Client());
  await Promise.all(clients.map((client) => client.start()));
  const measurements = new Measurements();
  const start = performance.now();
  await Promise.all(
    clients.map(async (client) => {
      for (let i = 0; i < cycles; i++) {
        await client.cycle(measurements);
        if (pauseMs && i < cycles - 1) await delay(pauseMs);
      }
    }),
  );
  measurements.report(name, count, performance.now() - start);
  await Promise.all(clients.map((client) => client.verify()));
  return clients;
}

try {
  await openServer();
  const baseline = await phase("baseline-5", 5, 8);
  const load = await phase("baseline-10", 10, 8);
  const spike = await phase("spike-20", 20, 10);
  const soak = await phase("short-soak-10", 10, 16, 4000);

  const joins = await Promise.all(
    spike.map((client) => client.request("/events/mobility", { join: true })),
  );
  assert.equal(joins.filter((result) => result.status === 200).length, 15);
  assert.equal(joins.filter((result) => result.status === 409).length, 5);
  await Promise.all(
    spike
      .filter((_, i) => joins[i].status === 200)
      .map(async (client) => {
        assert.equal(
          (await client.request("/events/mobility", { join: true })).status,
          200,
        );
      }),
  );
  const events =
    await spike[0].request<{ id: string; booked: number }[]>("/events");
  assert.equal(
    events.data.find((event) => event.id === "mobility")?.booked,
    15,
  );
  await Promise.all(
    spike.map(async (client) => {
      assert.equal(
        (await client.request("/events/mobility", { join: false })).status,
        200,
      );
    }),
  );
  const empty =
    await spike[0].request<{ id: string; booked: number }[]>("/events");
  assert.equal(empty.data.find((event) => event.id === "mobility")?.booked, 0);
  console.log(
    "Capacity spike: 15 accepted, 5 rejected, replay and cancellation verified.",
  );

  const race = new Client();
  await race.start();
  const before = await race.workspace();
  const commands = Array.from({ length: 20 }, () => ({
    version: before.workspace.version,
    operation: randomUUID(),
    value: { date: today(), amount: 250 },
  }));
  const results = await Promise.all(
    commands.map((command) =>
      race.request<Snapshot>("/workspace/hydration", command),
    ),
  );
  assert.equal(results.filter((result) => result.status === 200).length, 1);
  assert.equal(results.filter((result) => result.status === 409).length, 19);
  const winner = commands[results.findIndex((result) => result.status === 200)];
  assert.equal(
    (await race.request("/workspace/hydration", winner)).status,
    200,
  );
  const after = await race.workspace();
  assert.equal(
    after.workspace.records.hydration.length,
    before.workspace.records.hydration.length + 1,
  );
  console.log(
    "Workspace race: 1 accepted, 19 conflicts, replay recorded exactly once.",
  );

  // Align with the server's fixed minute window before checking the precise IP budget.
  const offset = Date.now() % 60_000;
  if (offset > 50_000) await delay(60_100 - offset);
  const abusive = new Client();
  const throttled = await Promise.all(
    Array.from({ length: 200 }, () => abusive.request("/exercises")),
  );
  assert.equal(throttled.filter((result) => result.status === 200).length, 180);
  assert.equal(throttled.filter((result) => result.status === 429).length, 20);
  assert.equal((await new Client().request("/exercises")).status, 200);
  console.log(
    "IP burst: 180 accepted, 20 rate-limited, another client remained available.",
  );

  await closeServer();
  await openServer();
  const clients = [...baseline, ...load, ...spike, ...soak];
  await Promise.all(clients.map((client) => client.verify()));
  assert.equal(
    (await race.workspace()).workspace.records.hydration.length,
    after.workspace.records.hydration.length,
  );
  console.log(
    `Restart recovery: ${clients.length + 1} independent workspaces and sessions verified.`,
  );
} finally {
  await closeServer();
  const cleanup = new MongoClient(uri);
  await cleanup.connect();
  try {
    await cleanup.db(databaseName).dropDatabase();
  } finally {
    await cleanup.close();
  }
}

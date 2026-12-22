import express, {
  type Request,
  type Response,
  type NextFunction,
} from "express";
import helmet from "helmet";
import compression from "compression";
import { rateLimit, ipKeyGenerator } from "express-rate-limit";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { verifyCaptcha, type CaptchaConfig } from "./bot-protection";
import {
  cookie,
  csrfToken,
  validCsrf,
  equal,
  hash,
  passwordHash,
  passwordMatches,
  setCookie,
  token,
  PasswordCapacityError,
} from "./security";
import { type Document, type Store } from "./store";
import { getCatalog, saveCatalog } from "./catalog";
import { buildRoutine, engagementReminder } from "./model";
import { passwordStrength } from "../shared/password-policy";
import { exerciseSlug } from "../shared/exercise-guides";
import {
  defaultProfile,
  date,
  demoWorkspace,
  emptyRecords,
  events,
  exerciseSchema,
  kinds,
  profileSchema,
  schemas,
  text,
  type Kind,
  type Role,
  type Workspace,
  type User,
} from "../shared/domain";

export type Account = Document & {
  type: "account";
  email: string;
  role: Role;
  demo: boolean;
  verified: boolean;
  consentAt?: string;
  password: string;
  suspended: boolean;
  workspace: Workspace;
  sessions: { hash: string; expires: number }[];
  sessionHashes: string[];
  verification?: { hash: string; expires: number };
  reset?: { hash: string; expires: number };
  operations: string[];
};
type EventDoc = Document & { type: "event"; members: string[] };
type Message = Document & {
  type: "message";
  from: string;
  to: string;
  body: string;
  createdAt: string;
};
type Program = Document & {
  type: "program";
  trainer: string;
  member: string;
  name: string;
  description: string;
  exercises: string[];
  days: number;
  createdAt: string;
};
type Audit = Document & {
  type: "audit";
  actor: string;
  action: string;
  createdAt: string;
};
type Context = Response<any, { account?: Account; nonce: string }>;
type Config = {
  production: boolean;
  origin: string;
  adminEmail?: string;
  trustProxy?: number;
  allowDemo?: boolean;
  mail?: (email: string, subject: string, url: string) => Promise<void>;
  captcha?: CaptchaConfig;
};
const DAY = 86400000;
const emailSchema = z
  .email()
  .max(254)
  .transform((s) => s.toLowerCase());
const passwordSchema = z
  .string()
  .min(12)
  .max(128)
  .refine(
    (value) => passwordStrength(value) >= 2,
    "Choose a unique password without common or repeated patterns.",
  );
const identifier = z.string().regex(/^[a-zA-Z0-9-]{1,100}$/);
const command = z
  .object({
    version: z.number().int().nonnegative(),
    operation: z.uuid(),
    id: identifier.optional(),
    value: z.unknown().optional(),
  })
  .strict();
const user = (a: Account): User => ({
  id: a._id,
  email: a.demo ? "" : a.email,
  role: a.role,
  demo: a.demo,
  verified: a.verified,
});
const snapshot = (a: Account) => ({
  user: user(a),
  workspace: {
    ...a.workspace,
    records: { ...emptyRecords(), ...a.workspace.records },
  },
});
const failure = (res: Response, status: number, message: string) =>
  res.status(status).json({ error: message });

export function createApp(store: Store, config: Config) {
  if (config.production && (!config.captcha || !config.mail))
    throw new Error(
      "Production authentication requires CAPTCHA and email transport.",
    );
  const app = express();
  const allowDemo = config.allowDemo ?? !config.production;
  const prefix = config.production ? "__Host-" : "";
  const sessionName = `${prefix}tr_session`;
  const csrfName = `${prefix}tr_csrf`;
  app.disable("x-powered-by");
  app.set("query parser", "simple");
  if (config.trustProxy) app.set("trust proxy", config.trustProxy);
  app.use((req, res: Context, next) => {
    res.locals.nonce = token();
    next();
  });
  app.use((req, res: Context, next) =>
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: [
            "'self'",
            `'nonce-${res.locals.nonce}'`,
            ...(config.captcha
              ? [
                  "https://www.google.com/recaptcha/",
                  "https://www.gstatic.com/recaptcha/",
                ]
              : []),
          ],
          styleSrc: ["'self'", `'nonce-${res.locals.nonce}'`],
          imgSrc: ["'self'", "data:"],
          fontSrc: ["'self'"],
          connectSrc: [
            "'self'",
            ...(config.production ? [] : ["ws:", "wss:"]),
            ...(config.captcha ? ["https://www.google.com/recaptcha/"] : []),
          ],
          frameSrc: [
            "'self'",
            ...(config.captcha
              ? [
                  "https://www.google.com/recaptcha/",
                  "https://recaptcha.google.com/recaptcha/",
                ]
              : []),
          ],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          upgradeInsecureRequests: config.production ? [] : null,
        },
      },
      strictTransportSecurity: config.production,
      crossOriginEmbedderPolicy: false,
      referrerPolicy: { policy: "no-referrer" },
    })(req, res, next),
  );
  app.use(
    compression({
      filter: (req, res) =>
        (!/^\/api(?:\/|$)/i.test(req.path) || req.path === "/api/exercises") &&
        compression.filter(req, res),
    }),
  );
  app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "private, no-store");
    res.set("X-Robots-Tag", "noindex");
    next();
  });
  app.use(
    "/api",
    rateLimit({
      windowMs: 60_000,
      limit: 180,
      store: store.rateLimitStore?.("api", 60_000),
      standardHeaders: "draft-8",
      legacyHeaders: false,
      message: { error: "Too many requests. Try again shortly." },
    }),
  );
  app.use("/api", (req, res, next) => {
    if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
    const origin = req.get("origin");
    const expected = config.production
      ? config.origin
      : `${req.protocol}://${req.get("host")}`;
    if (
      origin !== expected ||
      req.get("sec-fetch-site") === "cross-site" ||
      !req.is("application/json")
    )
      return failure(res, 403, "Request origin or content type rejected.");
    const csrf = cookie(req, csrfName);
    if (
      !validCsrf(csrf, cookie(req, sessionName)) ||
      !equal(csrf, req.get("x-csrf-token") ?? "")
    )
      return failure(res, 403, "Security token expired. Refresh the page.");
    next();
  });
  const authLimit = rateLimit({
    windowMs: 15 * 60_000,
    limit: 25,
    store: store.rateLimitStore?.("auth-ip", 15 * 60_000),
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many account requests. Try again later." },
  });
  const authAction = (req: Request) => {
    const path = req.path.toLowerCase();
    let end = path.length;
    while (end > 0 && path[end - 1] === "/") end--;
    return path.slice(0, end);
  };
  const protectedActions = new Set([
    "/register",
    "/login",
    "/recover",
    "/resend",
    "/reset",
  ]);
  app.use("/api/auth", (req, res, next) =>
    protectedActions.has(authAction(req)) ||
    ["/verify", "/demo"].includes(authAction(req))
      ? authLimit(req, res, next)
      : next(),
  );
  app.use(
    "/api",
    express.json({ limit: "64kb", strict: true, inflate: false }),
  );
  app.use(
    "/api/auth",
    rateLimit({
      windowMs: 15 * 60_000,
      limit: 12,
      store: store.rateLimitStore?.("auth-email", 15 * 60_000),
      keyGenerator: (req) =>
        typeof req.body?.email === "string"
          ? hash(req.body.email.trim().toLowerCase())
          : ipKeyGenerator(req.ip ?? ""),
      skip: (req) => typeof req.body?.email !== "string",
      standardHeaders: "draft-8",
      legacyHeaders: false,
      message: { error: "Too many account requests. Try again later." },
    }),
  );
  app.use("/api/auth", async (req, res, next) => {
    const action = authAction(req);
    if (req.method !== "POST" || !protectedActions.has(action)) return next();
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body))
      return failure(res, 400, "Invalid account request.");
    const { website, captcha, ...body } = req.body;
    if (website !== undefined && website !== "")
      return failure(res, 400, "Account request rejected.");
    if (config.captcha) {
      const result = await verifyCaptcha(
        config.captcha,
        action.slice(1),
        captcha,
      );
      if (result === "unavailable")
        return res.status(503).json({
          error:
            "Human verification is temporarily unavailable. Please try again.",
          code: "CAPTCHA_UNAVAILABLE",
        });
      if (result !== "passed")
        return res.status(403).json({
          error: "Complete the human verification checkbox to continue.",
          code: "CAPTCHA_REQUIRED",
        });
    }
    req.body = body;
    next();
  });
  const memberLimit = rateLimit({
    windowMs: 60_000,
    limit: 100,
    store: store.rateLimitStore?.("member", 60_000),
    keyGenerator: (req, res) =>
      res.locals.account?._id ?? ipKeyGenerator(req.ip ?? ""),
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many workspace requests. Try again shortly." },
  });
  async function account(req: Request) {
    const current = cookie(req, sessionName);
    if (!current) return null;
    const hashed = hash(current);
    const [a] = await store.find<Account>("account", { sessionHashes: hashed });
    return a &&
      !a.suspended &&
      a.sessions.some((s) => s.hash === hashed && s.expires > Date.now())
      ? a
      : null;
  }
  async function required(req: Request, res: Context, next: NextFunction) {
    const a = await account(req);
    if (!a) return failure(res, 401, "Sign in to continue.");
    a.workspace.records = { ...emptyRecords(), ...a.workspace.records };
    res.locals.account = a;
    return memberLimit(req, res, next);
  }
  function permitted(res: Context, roles: Role[]) {
    const a = res.locals.account!;
    return a.verified && roles.includes(a.role) && !a.demo;
  }
  async function audit(actor: string, action: string) {
    await store.create<Audit>({
      _id: randomUUID(),
      type: "audit",
      version: 0,
      actor,
      action,
      createdAt: new Date().toISOString(),
    });
  }
  async function updateAccount(
    id: string,
    edit: (a: Account) => void | boolean,
  ) {
    for (let attempt = 0; attempt < 8; attempt++) {
      const a = await store.get<Account>(id);
      if (!a) return null;
      const version = a.version;
      if (edit(a) === false) return null;
      a.version++;
      if (await store.replace(a, version)) return a;
    }
    return null;
  }
  async function signIn(a: Account, res: Response, upgradedPassword?: string) {
    const secret = token();
    const updated = await updateAccount(a._id, (current) => {
      if (
        current.suspended ||
        !current.verified ||
        current.password !== a.password ||
        current.role !== a.role
      )
        return false;
      if (upgradedPassword) current.password = upgradedPassword;
      current.sessions = [
        ...current.sessions.filter((s) => s.expires > Date.now()).slice(-9),
        { hash: hash(secret), expires: Date.now() + 7 * DAY },
      ];
      current.sessionHashes = current.sessions.map((s) => s.hash);
    });
    if (!updated || updated.suspended)
      return failure(res, 409, "Account changed. Try again.");
    setCookie(res, sessionName, secret, config.production, 7 * DAY);
    const csrf = csrfToken(secret);
    setCookie(res, csrfName, csrf, config.production, 7 * DAY);
    res.json({ ...snapshot(updated), csrf });
  }
  function createAccount(
    email: string,
    name: string,
    password: string,
    demo = false,
  ): Account {
    return {
      _id: randomUUID(),
      version: 0,
      type: "account",
      email,
      role: "member",
      demo,
      verified: demo,
      password,
      suspended: false,
      workspace: demo
        ? demoWorkspace(name)
        : {
            profile: defaultProfile(name),
            records: emptyRecords(),
            version: 0,
          },
      sessions: [],
      sessionHashes: [],
      operations: [],
    };
  }
  async function sendLink(
    email: string,
    subject: string,
    path: string,
    secret: string,
  ) {
    const url = `${config.origin}${path}?token=${encodeURIComponent(secret)}&email=${encodeURIComponent(email)}`;
    if (config.mail) {
      await config.mail(email, subject, url);
      return undefined;
    }
    if (!config.production) return url;
    throw new Error("Mail transport unavailable");
  }
  app.get("/api/session", async (req, res) => {
    const session = cookie(req, sessionName);
    const previous = cookie(req, csrfName);
    const csrf = validCsrf(previous, session) ? previous : csrfToken(session);
    setCookie(res, csrfName, csrf, config.production, 7 * DAY);
    const a = await account(req);
    res.json({
      csrf,
      ...(a ? snapshot(a) : { user: null, workspace: null }),
      demoAvailable: allowDemo,
      captcha: config.captcha
        ? {
            v3SiteKey: config.captcha.v3SiteKey,
            v2SiteKey: config.captcha.v2SiteKey,
          }
        : null,
    });
  });
  app.post("/api/auth/demo", async (req, res) => {
    if (!allowDemo) return failure(res, 403, "Demo access is disabled.");
    const a = createAccount(`${randomUUID()}@demo.invalid`, "Alex", "", true);
    await store.create(a);
    await signIn(a, res);
  });
  app.post("/api/auth/register", async (req, res) => {
    const input = z
      .object({
        email: emailSchema,
        name: text(70),
        password: passwordSchema,
        consent: z.literal(true),
      })
      .strict()
      .parse(req.body);
    if (
      /(@mailinator\.com|@tempmail\.com|@guerrillamail\.com|@demo\.invalid)$/.test(
        input.email,
      )
    )
      return failure(res, 400, "Use a permanent email address.");
    const a = createAccount(
      input.email,
      input.name,
      await passwordHash(input.password),
    );
    a.consentAt = new Date().toISOString();
    const secret = token();
    a.verification = { hash: hash(secret), expires: Date.now() + DAY };
    if (!(await store.create(a)))
      return failure(
        res,
        409,
        "An account already exists. Sign in or request a password reset.",
      );
    let developmentLink: string | undefined;
    try {
      developmentLink = await sendLink(
        a.email,
        "Verify your Trainrung account",
        "/verify",
        secret,
      );
    } catch {
      console.error("Verification email delivery failed.");
      return res.status(503).json({
        error:
          "Your account was created, but the verification email could not be delivered. Request a fresh verification link.",
        code: "MAIL_DELIVERY",
      });
    }
    res.status(201).json({
      message: "Check your email to verify your account.",
      developmentLink,
    });
  });
  app.post("/api/auth/verify", async (req, res) => {
    const input = z
      .object({ email: emailSchema, token: z.string().max(128) })
      .strict()
      .parse(req.body);
    const [a] = await store.find<Account>("account", { email: input.email });
    if (
      !a ||
      a.suspended ||
      a.demo ||
      !a.verification ||
      a.verification.expires < Date.now() ||
      !equal(a.verification.hash, hash(input.token))
    )
      return failure(res, 400, "Verification link is invalid or expired.");
    const expected = a.version;
    a.verified = true;
    delete a.verification;
    a.version++;
    if (config.adminEmail?.toLowerCase() === a.email) a.role = "admin";
    if (!(await store.replace(a, expected)))
      return failure(res, 409, "Account changed. Please sign in.");
    await signIn(a, res);
  });
  app.post("/api/auth/login", async (req, res) => {
    const input = z
      .object({ email: emailSchema, password: z.string().min(1).max(128) })
      .strict()
      .parse(req.body);
    const [a] = await store.find<Account>("account", { email: input.email });
    const encoded =
      a?.password || "s2:00000000000000000000000000000000:" + "0".repeat(128);
    const valid = await passwordMatches(input.password, encoded);
    if (!a || !valid || a.suspended || a.demo)
      return failure(res, 401, "Email or password is incorrect.");
    if (!a.verified)
      return failure(res, 403, "Verify your email before signing in.");
    await signIn(
      a,
      res,
      a.password.startsWith("s2:")
        ? undefined
        : await passwordHash(input.password),
    );
  });
  app.post("/api/auth/resend", async (req, res) => {
    const { email } = z.object({ email: emailSchema }).strict().parse(req.body);
    const [a] = await store.find<Account>("account", { email });
    let developmentLink: string | undefined;
    if (a && !a.demo && !a.verified && !a.suspended) {
      const secret = token();
      const updated = await updateAccount(a._id, (current) => {
        if (current.verified || current.suspended) return false;
        current.verification = {
          hash: hash(secret),
          expires: Date.now() + DAY,
        };
      });
      if (updated) {
        try {
          developmentLink = await sendLink(
            email,
            "Verify your Trainrung account",
            "/verify",
            secret,
          );
        } catch {
          console.error("Verification email delivery failed.");
        }
      }
    }
    res.json({
      message:
        "If an unverified account exists, check your inbox for a verification link. You can request a new link if it does not arrive.",
      developmentLink,
    });
  });
  app.post("/api/auth/recover", async (req, res) => {
    const { email } = z.object({ email: emailSchema }).strict().parse(req.body);
    const [a] = await store.find<Account>("account", { email });
    let developmentLink: string | undefined;
    if (a && !a.demo && !a.suspended) {
      const secret = token();
      const updated = await updateAccount(a._id, (current) => {
        if (current.suspended || current.demo) return false;
        current.reset = {
          hash: hash(secret),
          expires: Date.now() + 30 * 60_000,
        };
      });
      if (updated) {
        try {
          developmentLink = await sendLink(
            email,
            "Reset your Trainrung password",
            "/reset",
            secret,
          );
        } catch {
          console.error("Password recovery email delivery failed.");
        }
      }
    }
    res.json({
      message:
        "If that account exists, check your inbox for a recovery link. You can request a new link if it does not arrive.",
      developmentLink,
    });
  });
  app.post("/api/auth/reset", async (req, res) => {
    const input = z
      .object({
        email: emailSchema,
        token: z.string().max(128),
        password: passwordSchema,
      })
      .strict()
      .parse(req.body);
    const [a] = await store.find<Account>("account", { email: input.email });
    if (
      !a ||
      a.suspended ||
      a.demo ||
      !a.reset ||
      a.reset.expires < Date.now() ||
      !equal(a.reset.hash, hash(input.token))
    )
      return failure(res, 400, "Recovery link is invalid or expired.");
    const expected = a.version;
    a.password = await passwordHash(input.password);
    delete a.reset;
    a.sessions = [];
    a.sessionHashes = [];
    a.version++;
    if (!(await store.replace(a, expected)))
      return failure(res, 409, "Account changed. Request a new recovery link.");
    res.json({ message: "Password updated. Sign in to continue." });
  });
  app.post("/api/auth/logout", async (req, res) => {
    const a = await account(req);
    if (a) {
      const revoked = await updateAccount(a._id, (current) => {
        current.sessions = current.sessions.filter(
          (s) => s.hash !== hash(cookie(req, sessionName)),
        );
        current.sessionHashes = current.sessions.map((s) => s.hash);
      });
      if (!revoked)
        return failure(res, 409, "Account changed. Retry signing out.");
    }
    setCookie(res, sessionName, "", config.production, 0);
    const csrf = csrfToken("");
    setCookie(res, csrfName, csrf, config.production, 7 * DAY);
    res.json({ ok: true, csrf });
  });
  app.get("/api/exercises", async (req, res) => {
    const catalog = await getCatalog(store);
    res.set("Cache-Control", "public, max-age=0, must-revalidate");
    res.vary("Accept-Encoding");
    res.json(catalog.items);
  });
  app.get("/api/workspace", required, (req, res: Context) =>
    res.json(snapshot(res.locals.account!)),
  );
  app.patch("/api/workspace/profile", required, async (req, res: Context) => {
    const input = command.parse(req.body);
    const profile = profileSchema.parse(input.value);
    const a = res.locals.account!;
    if (profile.trainerEmail) {
      const [trainer] = await store.find<Account>("account", {
        email: profile.trainerEmail.toLowerCase(),
      });
      if (
        !trainer ||
        trainer.role !== "trainer" ||
        !trainer.verified ||
        trainer.suspended ||
        trainer._id === a._id
      )
        return failure(res, 400, "Enter the email of an active trainer.");
      profile.trainerEmail = trainer.email;
    }
    if (a.operations.includes(input.operation)) return res.json(snapshot(a));
    if (a.workspace.version !== input.version)
      return failure(
        res,
        409,
        "Your workspace has changed. Review the latest data and retry.",
      );
    const expected = a.version;
    a.workspace.profile = profile;
    a.workspace.version++;
    a.version++;
    a.operations = [...a.operations.slice(-499), input.operation];
    if (!(await store.replace(a, expected)))
      return failure(
        res,
        409,
        "Your workspace has changed. Review the latest data and retry.",
      );
    res.json(snapshot(a));
  });
  app.post("/api/workspace/:kind", required, async (req, res: Context) => {
    const kind = req.params.kind as Kind;
    if (!kinds.includes(kind)) return failure(res, 404, "Unknown record type.");
    const input = command.parse(req.body);
    const a = res.locals.account!;
    if (a.operations.includes(input.operation)) return res.json(snapshot(a));
    if (a.workspace.version !== input.version)
      return failure(
        res,
        409,
        "Your workspace has changed. Review the latest data and retry.",
      );
    const rows = a.workspace.records[kind] as {
      id: string;
      updatedAt: string;
    }[];
    const index = input.id ? rows.findIndex((r) => r.id === input.id) : -1;
    if (input.id && index < 0) return failure(res, 404, "Record was removed.");
    if (input.value === undefined) {
      if (index < 0) return failure(res, 400, "Choose a record to delete.");
      rows.splice(index, 1);
    } else {
      const value = schemas[kind].parse(input.value);
      const row = {
        ...value,
        id: input.id ?? randomUUID(),
        updatedAt: new Date().toISOString(),
      };
      if (index >= 0) rows[index] = row;
      else {
        if (rows.length >= 1500)
          return failure(
            res,
            422,
            "Record limit reached. Export and remove older records.",
          );
        rows.unshift(row);
      }
      if (
        kind === "workouts" &&
        index < 0 &&
        "scheduleId" in value &&
        value.scheduleId
      ) {
        if (
          !a.workspace.records.schedule.some(
            (session) => session.id === value.scheduleId,
          )
        )
          return failure(
            res,
            409,
            "Scheduled session has changed. Refresh your calendar.",
          );
        a.workspace.records.schedule = a.workspace.records.schedule.filter(
          (session) => session.id !== value.scheduleId,
        );
      }
    }
    const expected = a.version;
    a.version++;
    a.workspace.version++;
    a.operations = [...a.operations.slice(-499), input.operation];
    if (
      Buffer.byteLength(JSON.stringify(a.workspace), "utf8") >
      8 * 1024 * 1024
    )
      return failure(
        res,
        422,
        "Workspace storage limit reached. Export and remove older data.",
      );
    if (!(await store.replace(a, expected)))
      return failure(
        res,
        409,
        "Your workspace has changed. Review the latest data and retry.",
      );
    res.json(snapshot(a));
  });
  app.post("/api/recommend", required, async (req, res: Context) => {
    const { group } = z
      .object({
        group: z.enum([
          "Full body",
          "Lower body",
          "Upper body",
          "Core",
          "Cardio",
        ]),
      })
      .strict()
      .parse(req.body);
    const catalog = await getCatalog(store);
    const routine = buildRoutine(
      res.locals.account!.workspace.profile,
      group,
      catalog.items,
    );
    if (!routine.exercises.length)
      return failure(
        res,
        422,
        "No suitable exercises exist for that focus. Try a different focus.",
      );
    res.json(routine);
  });
  app.get("/api/recommend/check-in", required, (req, res: Context) => {
    const day = date.parse(req.query.date);
    res.json(engagementReminder(res.locals.account!.workspace, day));
  });
  app.get("/api/events", required, async (req, res: Context) => {
    const a = res.locals.account!;
    res.json(
      await Promise.all(
        events.map(async (e) => {
          const doc = await store.get<EventDoc>(`event-${e.id}`);
          return {
            ...e,
            enrolled: doc?.members.includes(a._id) ?? false,
            booked: doc?.members.length ?? 0,
          };
        }),
      ),
    );
  });
  app.post("/api/events/:id", required, async (req, res: Context) => {
    const event = events.find((e) => e.id === req.params.id);
    if (!event) return failure(res, 404, "Event not found.");
    const { join } = z.object({ join: z.boolean() }).strict().parse(req.body);
    const a = res.locals.account!;
    const id = `event-${event.id}`;
    const result = await store.changeEnrollment(
      id,
      a._id,
      event.capacity,
      join,
    );
    if (!result) return failure(res, 409, "This event is full.");
    res.json(result);
  });
  async function relations(a: Account) {
    if (a.demo) return [];
    const all =
      a.role === "trainer"
        ? await store.find<Account>("account", { trainerEmail: a.email })
        : a.workspace.profile.trainerEmail && a.workspace.profile.consent
          ? await store.find<Account>("account", {
              email: a.workspace.profile.trainerEmail,
            })
          : [];
    return all.filter(
      (person) =>
        !person.suspended &&
        person.verified &&
        (a.role === "trainer"
          ? person.workspace.profile.trainerEmail === a.email &&
            person.workspace.profile.consent
          : person.role === "trainer" &&
            a.workspace.profile.trainerEmail === person.email &&
            a.workspace.profile.consent),
    );
  }
  app.get("/api/coaching", required, async (req, res: Context) => {
    const a = res.locals.account!;
    const people = await relations(a);
    const ids = new Set(people.map((p) => p._id));
    const messages = (
      await store.find<Message>("message", { participant: a._id })
    ).filter(
      (m) =>
        (m.from === a._id && ids.has(m.to)) ||
        (m.to === a._id && ids.has(m.from)),
    );
    const programs = (
      await store.find<Program>("program", { participant: a._id })
    ).filter(
      (p) =>
        (p.trainer === a._id && ids.has(p.member)) ||
        (p.member === a._id && ids.has(p.trainer)),
    );
    res.json({
      people: people.map((p) => ({
        id: p._id,
        name: p.workspace.profile.name,
        ...(a.role === "trainer"
          ? {
              focus: p.workspace.profile.focus,
              workouts: p.workspace.records.workouts.length,
              goals: p.workspace.records.goals,
            }
          : {}),
      })),
      messages,
      programs,
    });
  });
  app.post("/api/coaching/message", required, async (req, res: Context) => {
    const a = res.locals.account!;
    const input = z
      .object({ to: identifier, body: text(1500), operation: z.uuid() })
      .strict()
      .parse(req.body);
    if (!(await relations(a)).some((p) => p._id === input.to))
      return failure(res, 403, "Coaching access is not available.");
    await store.create<Message>({
      _id: `message-${a._id}-${input.operation}`,
      type: "message",
      version: 0,
      from: a._id,
      to: input.to,
      body: input.body,
      createdAt: new Date().toISOString(),
    });
    res.status(201).json({ ok: true });
  });
  app.post("/api/coaching/program", required, async (req, res: Context) => {
    const a = res.locals.account!;
    if (!permitted(res, ["trainer"]))
      return failure(res, 403, "Trainer access required.");
    const { member, operation, plan } = z
      .object({ member: identifier, operation: z.uuid(), plan: schemas.plans })
      .strict()
      .parse(req.body);
    if (!(await relations(a)).some((p) => p._id === member))
      return failure(res, 403, "Member access is not available.");
    await store.create<Program>({
      _id: `program-${a._id}-${operation}`,
      type: "program",
      version: 0,
      trainer: a._id,
      member,
      ...plan,
      createdAt: new Date().toISOString(),
    });
    res.status(201).json({ ok: true });
  });
  app.get("/api/admin", required, async (req, res: Context) => {
    if (!permitted(res, ["admin"]))
      return failure(res, 403, "Administrator access required.");
    const accounts = await store.find<Account>("account");
    const audits = await store.find<Audit>("audit");
    res.json({
      catalog: await getCatalog(store),
      accounts: accounts
        .filter((a) => !a.demo)
        .map((a) => ({
          id: a._id,
          email: a.email,
          name: a.workspace.profile.name,
          role: a.role,
          verified: a.verified,
          suspended: a.suspended,
          version: a.version,
          feedback: a.workspace.records.feedback,
        })),
      audits: audits.slice(-100).reverse(),
      stats: {
        members: accounts.filter((a) => !a.demo).length,
        workouts: accounts
          .filter((a) => !a.demo)
          .reduce((n, a) => n + a.workspace.records.workouts.length, 0),
        demos: accounts.filter((a) => a.demo).length,
      },
    });
  });
  app.post("/api/admin/catalog", required, async (req, res: Context) => {
    if (!permitted(res, ["admin"]))
      return failure(res, 403, "Administrator access required.");
    const input = z
      .object({
        version: z.number().int().nonnegative(),
        previousName: text(90).optional(),
        value: exerciseSchema.optional(),
      })
      .strict()
      .parse(req.body);
    const catalog = await getCatalog(store);
    if (catalog.version !== input.version)
      return failure(res, 409, "Catalog changed. Refresh and retry.");
    const index = input.previousName
      ? catalog.items.findIndex((e) => e.name === input.previousName)
      : -1;
    if (input.previousName && index < 0)
      return failure(res, 404, "Exercise not found.");
    if (input.value) {
      if (
        catalog.items.some(
          (e, i) =>
            i !== index &&
            (e.name.toLowerCase() === input.value!.name.toLowerCase() ||
              exerciseSlug(e.name) === exerciseSlug(input.value!.name)),
        )
      )
        return failure(res, 409, "An exercise with that name exists.");
      if (index < 0) {
        if (catalog.items.length >= 300)
          return failure(res, 422, "Catalog limit reached.");
        catalog.items.push(input.value);
      } else catalog.items[index] = input.value;
    } else {
      if (index < 0) return failure(res, 400, "Choose an exercise.");
      catalog.items.splice(index, 1);
    }
    if (!(await saveCatalog(store, catalog, input.version)))
      return failure(res, 409, "Catalog changed. Refresh and retry.");
    await audit(
      res.locals.account!._id,
      `Updated exercise catalog: ${input.previousName ?? input.value?.name}`,
    );
    res.json({ ok: true });
  });
  app.patch("/api/admin/:id", required, async (req, res: Context) => {
    if (!permitted(res, ["admin"]))
      return failure(res, 403, "Administrator access required.");
    const actor = res.locals.account!;
    const input = z
      .object({
        role: z.enum(["member", "trainer"]),
        suspended: z.boolean(),
        version: z.number().int(),
      })
      .strict()
      .parse(req.body);
    const a = await store.get<Account>(identifier.parse(req.params.id));
    if (
      !a ||
      a.type !== "account" ||
      a.demo ||
      a.role === "admin" ||
      a._id === actor._id
    )
      return failure(res, 403, "This account cannot be modified.");
    if (input.version !== a.version)
      return failure(res, 409, "Account changed. Refresh and retry.");
    a.role = input.role;
    a.suspended = input.suspended;
    a.sessions = [];
    a.sessionHashes = [];
    a.version++;
    if (!(await store.replace(a, input.version)))
      return failure(res, 409, "Account changed. Refresh and retry.");
    await audit(actor._id, `Updated access for ${a._id}`);
    res.json({ ok: true });
  });
  app.get("/api/health", (req, res) => res.json({ status: "ok" }));
  app.use("/api", (req, res) => failure(res, 404, "Endpoint not found."));
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) return next(err);
    if (err instanceof z.ZodError)
      return failure(
        res,
        400,
        err.issues
          .slice(0, 8)
          .map((i) => `${i.path.join(".") || "Input"}: ${i.message}`)
          .join("; "),
      );
    if ((err as { status?: number }).status === 413)
      return failure(res, 413, "Request is too large.");
    if ((err as { status?: number }).status === 400)
      return failure(res, 400, "Invalid request body.");
    if ((err as { status?: number }).status === 415)
      return failure(res, 415, "Unsupported request encoding.");
    if (err instanceof PasswordCapacityError)
      return failure(
        res,
        503,
        "Account processing is busy. Try again shortly.",
      );
    console.error("Request failed", err instanceof Error ? err.name : "Error");
    failure(res, 500, "Something went wrong. Try again shortly.");
  });
  return app;
}

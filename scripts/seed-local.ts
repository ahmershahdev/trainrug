import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { LocalStore } from "../server/store";
import { passwordHash, token } from "../server/security";
import type { Account } from "../server/app";
import { demoWorkspace, type Role } from "../shared/domain";

const store = new LocalStore(".local/trainrung.json");
const output = ".local/demo-accounts.json";
type Credential = { email: string; password: string; role: Role };
const existing: Credential[] = existsSync(output)
  ? JSON.parse(readFileSync(output, "utf8"))
  : [];
const credentials: Credential[] = [];
for (const role of ["admin", "trainer", "member"] as const) {
  const email = `${role}@trainrung.example.test`;
  const account = (await store.find<Account>("account", { email }))[0];
  if (account) {
    const saved = existing.find((c) => c.email === email);
    if (saved) credentials.push(saved);
    continue;
  }
  const password = token();
  const workspace = demoWorkspace(
    role === "member"
      ? "Alex Morgan"
      : role === "trainer"
        ? "Jordan Lee"
        : "Trainrung Admin",
  );
  if (role === "member") {
    workspace.profile.trainerEmail = "trainer@trainrung.example.test";
    workspace.profile.consent = true;
  }
  const doc: Account = {
    _id: randomUUID(),
    version: 0,
    type: "account",
    email,
    role,
    demo: false,
    verified: true,
    password: await passwordHash(password),
    suspended: false,
    workspace,
    sessions: [],
    sessionHashes: [],
    operations: [],
    consentAt: new Date().toISOString(),
  };
  if (await store.create(doc)) credentials.push({ email, password, role });
}
mkdirSync(".local", { recursive: true });
writeFileSync(output, JSON.stringify(credentials, null, 2), { mode: 0o600 });
console.log(
  "Synthetic local accounts are ready. Credentials are stored in .local/demo-accounts.json (ignored by Git).",
);

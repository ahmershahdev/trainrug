import {
  createHash,
  createHmac,
  randomBytes,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import type { Request, Response } from "express";

const derive = promisify(scrypt);
const deriveStrong = (password: string, salt: string) =>
  new Promise<Buffer>((resolve, reject) => {
    scrypt(
      password,
      salt,
      64,
      { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (error, key) => (error ? reject(error) : resolve(key)),
    );
  });
export const token = () => randomBytes(32).toString("base64url");
export const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export function equal(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
const randomTokenPattern = /^[A-Za-z0-9_-]{43}$/;
// The authenticated session secret signs CSRF tokens, so tokens from another
// browser or a previous session cannot authorize a mutation.
function csrfSignature(nonce: string, session: string) {
  return createHmac("sha256", session)
    .update(`trainrung:csrf:${nonce}`)
    .digest("base64url");
}
export function csrfToken(session: string) {
  const nonce = token();
  return session ? `${nonce}.${csrfSignature(nonce, session)}` : nonce;
}
export function validCsrf(value: string, session: string) {
  if (!session) return randomTokenPattern.test(value);
  const [nonce, signature, ...extra] = value.split(".");
  return (
    extra.length === 0 &&
    randomTokenPattern.test(nonce) &&
    typeof signature === "string" &&
    equal(signature, csrfSignature(nonce, session))
  );
}

export class PasswordCapacityError extends Error {}
let passwordJobs = 0;
async function passwordJob<T>(derive: () => Promise<T>): Promise<T> {
  if (passwordJobs >= 8)
    throw new PasswordCapacityError("Password processing is busy");
  passwordJobs++;
  try {
    return await derive();
  } finally {
    passwordJobs--;
  }
}
export async function passwordHash(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `s2:${salt}:${(await passwordJob(() => deriveStrong(password, salt))).toString("hex")}`;
}
export async function passwordMatches(password: string, encoded: string) {
  const strong = encoded.startsWith("s2:");
  const [salt, expected] = encoded.slice(strong ? 3 : 0).split(":");
  const calculated = await passwordJob(async () =>
    strong
      ? await deriveStrong(password, salt)
      : ((await derive(password, salt, 64)) as Buffer),
  );
  return equal(calculated.toString("hex"), expected);
}
export function cookie(req: Request, name: string) {
  return (
    req.headers.cookie
      ?.split(";")
      .map((c) => c.trim())
      .find((c) => c.startsWith(`${name}=`))
      ?.slice(name.length + 1) ?? ""
  );
}
export function setCookie(
  res: Response,
  name: string,
  value: string,
  secure: boolean,
  maxAge: number,
) {
  res.cookie(name, value, {
    httpOnly: true,
    secure,
    sameSite: "strict",
    path: "/",
    maxAge,
  });
}

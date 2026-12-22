import { z } from "zod";
import { hash } from "./security";

export type CaptchaPublic = { v3SiteKey: string; v2SiteKey: string };
export type CaptchaConfig = CaptchaPublic & {
  v3Secret: string;
  v2Secret: string;
  hostnames: string[];
  minScore: number;
  verify?: typeof fetch;
};
const proofSchema = z
  .object({
    v3: z.string().min(1).max(4096).optional(),
    v2: z.string().min(1).max(4096).optional(),
  })
  .strict()
  .refine((value) => Boolean(value.v2) !== Boolean(value.v3));
const verificationSchema = z.object({
  success: z.boolean(),
  hostname: z.string().optional(),
  action: z.string().optional(),
  score: z.number().min(0).max(1).optional(),
  "error-codes": z.array(z.string()).optional(),
});
type Result = "passed" | "challenge" | "unavailable";
let verificationInFlight = 0;

export function captchaFromEnvironment(
  origin: string,
  production: boolean,
): CaptchaConfig | undefined {
  const values = [
    process.env.RECAPTCHA_V3_SITE_KEY,
    process.env.RECAPTCHA_V3_SECRET_KEY,
    process.env.RECAPTCHA_V2_SITE_KEY,
    process.env.RECAPTCHA_V2_SECRET_KEY,
  ].map((value) => value?.trim());
  if (values.every((value) => !value)) return undefined;
  if (values.some((value) => !value))
    throw new Error("Configure both reCAPTCHA v3 and v2 site and secret keys.");
  // Reject Google's publicly documented always-pass test credentials in production.
  if (
    production &&
    values.some((value) =>
      [
        "03b970ed8171d73b58bbc9a5c72e3e4eec28503b56b3bb400a0801857dd45614",
        "f5e95c9954635b65acab57e6d5ea663eb900f06dc8794a90358f5abb1c77d4e0",
      ].includes(hash(value!)),
    )
  )
    throw new Error("Production cannot use public reCAPTCHA test credentials.");
  const minScore = Number(process.env.RECAPTCHA_MIN_SCORE || "0.5");
  if (!Number.isFinite(minScore) || minScore < 0 || minScore > 1)
    throw new Error("RECAPTCHA_MIN_SCORE must be between 0 and 1.");
  return {
    v3SiteKey: values[0]!,
    v3Secret: values[1]!,
    v2SiteKey: values[2]!,
    v2Secret: values[3]!,
    minScore,
    hostnames: [
      new URL(origin).hostname,
      ...(production ? [] : ["localhost", "127.0.0.1"]),
    ],
  };
}

export async function verifyCaptcha(
  config: CaptchaConfig,
  action: string,
  proof: unknown,
): Promise<Result> {
  const parsed = proofSchema.safeParse(proof);
  if (!parsed.success) return "challenge";
  const { v2, v3 } = parsed.data;
  const response = v2 || v3;
  if (!response) return "challenge";
  if (verificationInFlight >= 32) return "unavailable";
  verificationInFlight++;
  try {
    const reply = await (config.verify || fetch)(
      "https://www.google.com/recaptcha/api/siteverify",
      {
        method: "POST",
        body: new URLSearchParams({
          secret: v2 ? config.v2Secret : config.v3Secret,
          response,
        }),
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!reply.ok) return "unavailable";
    const verified = verificationSchema.safeParse(await reply.json());
    if (!verified.success) return "unavailable";
    const result = verified.data;
    if (
      !result.success ||
      !result.hostname ||
      !config.hostnames.includes(result.hostname) ||
      result["error-codes"]?.length
    )
      return "challenge";
    if (v2) return "passed";
    return result.action === action &&
      typeof result.score === "number" &&
      result.score >= config.minScore &&
      result.score <= 1
      ? "passed"
      : "challenge";
  } catch {
    return "unavailable";
  } finally {
    verificationInFlight--;
  }
}

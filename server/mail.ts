import { hash } from "./security";

const escape = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ]!,
  );
export function createResendMailer(
  apiKey: string,
  from: string,
  transport: typeof fetch = fetch,
) {
  return async (email: string, subject: string, url: string) => {
    const action = subject.startsWith("Verify")
      ? "Verify email"
      : "Reset password";
    const body = JSON.stringify({
      from,
      to: [email],
      subject,
      text: `${subject}\n\n${url}\n\nIf you did not request this, you can ignore this message.`,
      html: `<!doctype html><html><body style="margin:0;background:#f4f5ee;font-family:Arial,sans-serif;color:#20251c"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px"><table role="presentation" width="100%" style="max-width:520px;background:white;border:1px solid #dfe3d8;border-radius:12px"><tr><td style="padding:32px"><p style="font-size:24px;font-weight:800;letter-spacing:-1px">trainrung<span style="color:#689222">.</span></p><h1 style="font-size:25px;line-height:1.2">${escape(subject)}</h1><p>Use the button below to continue securely to your Trainrung workspace.</p><p style="margin:28px 0"><a href="${escape(url)}" style="display:inline-block;background:#c7f75b;padding:14px 22px;border-radius:7px;text-decoration:none;color:#20251c;font-weight:700">${action}</a></p><p style="color:#65715d;font-size:13px">This link expires. If you did not request this, you can ignore the message.</p></td></tr></table></td></tr></table></body></html>`,
    });
    const headers = {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `trainrung/${hash(`${email}:${subject}:${url}`)}`,
    };
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const result = await transport("https://api.resend.com/emails", {
          method: "POST",
          headers,
          body,
          signal: AbortSignal.timeout(8000),
        });
        if (result.ok) return;
        if (
          result.status !== 429 &&
          result.status !== 409 &&
          result.status < 500
        )
          throw new Error("Email delivery rejected");
      } catch (error) {
        if (
          attempt === 1 ||
          (error instanceof Error &&
            error.message === "Email delivery rejected")
        )
          throw error;
      }
      if (attempt === 0)
        await new Promise((resolve) => setTimeout(resolve, 400));
    }
    throw new Error("Email delivery unavailable");
  };
}
export function mailFromEnvironment() {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM || process.env.MAIL_FROM;
  if (!key && !from) return undefined;
  if (!key || !from)
    throw new Error("Configure RESEND_API_KEY and RESEND_FROM together.");
  return createResendMailer(key, from);
}

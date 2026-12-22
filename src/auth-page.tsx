import { useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  Eye,
  EyeOff,
  MailCheck,
  ShieldCheck,
  LockKeyhole,
} from "lucide-react";
import { Alert } from "@mui/material";
import { Brand, message } from "./main";
import { ApiError, request, type Session, type Snapshot } from "./api";
import { useCaptcha } from "./captcha";
import { passwordStrength } from "../shared/password-policy";

const content: Record<
  string,
  { title: string; description: string; button: string }
> = {
  login: {
    title: "Welcome back.",
    description: "Sign in to pick up where you left off.",
    button: "Sign in",
  },
  register: {
    title: "Start your climb.",
    description: "Build your personal training workspace.",
    button: "Create account",
  },
  recover: {
    title: "Reset your access.",
    description:
      "Enter your account email and we’ll send you a password reset link.",
    button: "Send recovery link",
  },
  resend: {
    title: "Check your inbox.",
    description: "Request a fresh verification link for your account.",
    button: "Resend verification",
  },
  reset: {
    title: "Set a new password.",
    description: "Choose a strong password to secure your workspace.",
    button: "Update password",
  },
  verify: {
    title: "Verify your email.",
    description: "Confirm your email to activate your training workspace.",
    button: "Verify email",
  },
};
function PasswordField({
  name,
  label,
  value,
  setValue,
  newPassword,
  forgot,
}: {
  name: string;
  label: string;
  value: string;
  setValue: (value: string) => void;
  newPassword?: boolean;
  forgot?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="password-field">
      <div className="label-row">
        <label htmlFor={name}>{label}</label>
        {forgot && <a href="/recover">Forgot password?</a>}
      </div>
      <div className="password-input">
        <input
          id={name}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={newPassword ? "new-password" : "current-password"}
          placeholder={
            newPassword ? "At least 12 characters" : "Enter your password"
          }
          value={value}
          onChange={(e) => setValue(e.target.value)}
          required
          minLength={newPassword ? 12 : 1}
          maxLength={128}
        />
        <button
          type="button"
          aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
          aria-pressed={visible}
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOff size={20} /> : <Eye size={20} />}
        </button>
      </div>
    </div>
  );
}
export function AccountPage({
  path,
  session,
  onSession,
}: {
  path: string;
  session: Session;
  onSession: (snapshot: Snapshot) => void;
}) {
  const mode = path.slice(1);
  const config = content[mode];
  const params = new URLSearchParams(location.search);
  const token = params.get("token") || "";
  const linkEmail = params.get("email") || "";
  const [email, setEmail] = useState(linkEmail);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [needsVerification, setNeedsVerification] = useState(false);
  const hasPassword = ["login", "register", "reset"].includes(mode);
  const newPassword = ["register", "reset"].includes(mode);
  const invalidLink =
    ["verify", "reset"].includes(mode) && (!token || !linkEmail);
  const strength = passwordStrength(password);
  const captcha = useCaptcha(
    mode === "verify" ? null : session.captcha,
    mode,
    busy,
  );
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      busyRef.current ||
      invalidLink ||
      (captcha.challenge && !captcha.solved)
    )
      return;
    if (newPassword && password !== confirmation) {
      setError("Passwords do not match.");
      return;
    }
    if (newPassword && passwordStrength(password) < 2) {
      setError(
        "Choose a longer, unique password and avoid common or repeated patterns.",
      );
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    setLink("");
    setNeedsVerification(false);
    const data = new FormData(event.currentTarget);
    try {
      let body: Record<string, unknown> = { email };
      if (mode === "register")
        body = {
          email,
          name: data.get("name"),
          password,
          consent: data.get("consent") === "on",
          website: data.get("website"),
        };
      else if (mode === "login")
        body = { email, password, website: data.get("website") };
      else if (mode === "verify") body = { email: linkEmail, token };
      else if (mode === "reset")
        body = {
          email: linkEmail,
          token,
          password,
          website: data.get("website"),
        };
      else body.website = data.get("website");
      if (mode !== "verify") body.captcha = await captcha.getProof();
      const response = await request<
        Snapshot & { message?: string; developmentLink?: string }
      >(`/auth/${mode}`, "POST", body);
      if (response.user) {
        onSession(response);
        const next = params.get("next");
        let destination = "/app/overview";
        if (mode === "login" && next) {
          try {
            const parsed = new URL(next, location.origin);
            const exercise = parsed.searchParams.get("exercise");
            if (
              parsed.origin === location.origin &&
              parsed.pathname === "/app/workouts" &&
              exercise &&
              exercise.length <= 90
            )
              destination = `/app/workouts?exercise=${encodeURIComponent(exercise)}`;
          } catch {
            /* use the workspace overview */
          }
        }
        location.assign(destination);
        return;
      }
      setNotice(response.message || "Request complete.");
      setLink(response.developmentLink || "");
      setPassword("");
      setConfirmation("");
    } catch (e) {
      if (e instanceof ApiError && e.code === "CAPTCHA_REQUIRED")
        captcha.setChallenge(true);
      if (
        e instanceof ApiError &&
        ((mode === "login" &&
          e.status === 403 &&
          /verify your email/i.test(e.message)) ||
          e.code === "MAIL_DELIVERY")
      )
        setNeedsVerification(true);
      setError(message(e));
    } finally {
      captcha.retry();
      busyRef.current = false;
      setBusy(false);
    }
  }
  function resetNotice() {
    captcha.resetWidgets();
    setNotice("");
    setError("");
    setLink("");
  }
  return (
    <main className="auth-page refined-auth">
      <aside className="auth-art">
        <Brand light />
        <div className="auth-art-copy">
          <span className="eyebrow light">
            <span className="status-dot" /> YOUR TRAINING SPACE
          </span>
          <h2>
            SHOW UP.
            <br />
            MOVE <em>FORWARD.</em>
          </h2>
          <p>One rep, one session, one habit at a time.</p>
        </div>
        <div className="auth-art-footer">
          <ShieldCheck size={20} /> Private workspace & secure account access
        </div>
      </aside>
      <section className="auth-panel">
        <div className="auth-top">
          <a className="back-link" href="/">
            <ArrowLeft size={17} /> Back to home
          </a>
          <a className="auth-help" href="/help">
            Need help? <ArrowUpRight size={15} />
          </a>
        </div>
        <div className="auth-form-wrap">
          <span className="auth-kicker">
            <LockKeyhole size={17} />{" "}
            {mode === "register" ? "BUILD YOUR ACCOUNT" : "YOUR ACCOUNT"}
          </span>
          <h1>{config.title}</h1>
          <p className="auth-description">{config.description}</p>
          {invalidLink ? (
            <div className="auth-result">
              <MailCheck size={40} />
              <h2>This link is incomplete.</h2>
              <p>
                Request a new {mode === "verify" ? "verification" : "recovery"}{" "}
                link to continue.
              </p>
              <a
                className="action dark"
                href={mode === "verify" ? "/resend" : "/recover"}
              >
                Request new link
                <ArrowRight size={18} />
              </a>
            </div>
          ) : notice ? (
            <div className="auth-result" role="status">
              <MailCheck className="result-icon" size={42} />
              <h2>
                {mode === "reset" ? "Password updated." : "Check your email."}
              </h2>
              <p>{notice}</p>
              {link && (
                <a className="development-link" href={link}>
                  Open local development email link <ArrowUpRight size={16} />
                </a>
              )}
              <a className="action dark" href="/login">
                Continue to sign in <ArrowRight size={18} />
              </a>
              {mode !== "reset" && (
                <button className="inline-action" onClick={resetNotice}>
                  Send another link
                </button>
              )}
            </div>
          ) : (
            <form className="form-stack premium-form" onSubmit={submit}>
              {mode === "register" && (
                <label htmlFor="full-name">
                  Full name
                  <input
                    id="full-name"
                    name="name"
                    placeholder="e.g. Alex Morgan"
                    autoComplete="name"
                    required
                    maxLength={70}
                  />
                </label>
              )}
              {!["verify", "reset"].includes(mode) ? (
                <label htmlFor="email">
                  Email address
                  <input
                    id="email"
                    type="email"
                    name="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    required
                    maxLength={254}
                  />
                </label>
              ) : (
                <p className="account-email">
                  Account <strong>{linkEmail}</strong>
                </p>
              )}
              {hasPassword && (
                <PasswordField
                  name="password"
                  label="Password"
                  value={password}
                  setValue={setPassword}
                  newPassword={newPassword}
                  forgot={mode === "login"}
                />
              )}
              {newPassword && (
                <>
                  <div className="strength-meter" aria-live="polite">
                    <div className="strength-label">
                      <span>Password strength</span>
                      <strong className={`strength-text strength-${strength}`}>
                        {
                          [
                            "Enter a password",
                            "Weak",
                            "Fair",
                            "Good",
                            "Strong",
                          ][strength]
                        }
                      </strong>
                    </div>
                    <div
                      className={`strength-bars strength-${strength}`}
                      aria-hidden="true"
                    >
                      {[1, 2, 3, 4].map((level) => (
                        <i
                          key={level}
                          className={level <= strength ? "filled" : ""}
                        />
                      ))}
                    </div>
                    <small>
                      {password.length < 12
                        ? "Use at least 12 characters. A longer passphrase is a good choice."
                        : "Longer, unique passwords and different character types improve strength."}
                    </small>
                  </div>
                  <PasswordField
                    name="confirm-password"
                    label="Confirm password"
                    value={confirmation}
                    setValue={setConfirmation}
                    newPassword
                  />
                  {confirmation && (
                    <p
                      className={
                        password === confirmation ? "field-good" : "field-error"
                      }
                    >
                      {password === confirmation ? (
                        <>
                          <Check size={15} /> Passwords match
                        </>
                      ) : (
                        "Passwords do not match"
                      )}
                    </p>
                  )}
                </>
              )}
              {mode === "register" && (
                <label className="check-label auth-consent">
                  <input type="checkbox" name="consent" required />
                  <span>
                    I agree to the{" "}
                    <a href="/terms" target="_blank" rel="noreferrer">
                      Terms of service
                    </a>{" "}
                    and{" "}
                    <a href="/privacy" target="_blank" rel="noreferrer">
                      Privacy policy
                    </a>
                    .
                  </span>
                </label>
              )}
              {mode !== "verify" && (
                <div className="auth-honeypot" aria-hidden="true">
                  <label>
                    Website
                    <input name="website" tabIndex={-1} autoComplete="off" />
                  </label>
                </div>
              )}
              {captcha.markup}
              {error && (
                <Alert severity="error">
                  {error}
                  {needsVerification && (
                    <p>
                      <a href="/resend">Resend verification email</a>
                    </p>
                  )}
                </Alert>
              )}
              <button
                className="action dark auth-submit"
                type="submit"
                disabled={busy || (captcha.challenge && !captcha.solved)}
              >
                {busy ? "Please wait…" : config.button}
                <ArrowRight size={20} />
              </button>
            </form>
          )}
          {mode === "login" ? (
            <div className="auth-secondary">
              <p>
                New to Trainrung? <a href="/register">Create an account</a>
              </p>
              <div className="auth-secondary-divider" />
              <p>
                Need a new verification email?{" "}
                <a href="/resend">Resend verification</a>
              </p>
            </div>
          ) : (
            <div className="auth-secondary">
              <p>
                {mode === "register"
                  ? "Already training with us?"
                  : "Remembered your password?"}{" "}
                <a href="/login">Sign in</a>
              </p>
              {mode === "register" && (
                <p>
                  Waiting for an email?{" "}
                  <a href="/resend">Resend verification</a>
                </p>
              )}
            </div>
          )}
        </div>
        <div className="auth-panel-footer">
          <span>© {new Date().getFullYear()} Trainrung</span>
          <a href="/privacy">Privacy</a>
          <a href="/terms">Terms</a>
        </div>
      </section>
    </main>
  );
}

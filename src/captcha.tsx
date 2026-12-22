import { useEffect, useRef, useState } from "react";
import { ShieldCheck } from "lucide-react";
import type { Session } from "./api";

type CaptchaApi = {
  ready: (callback: () => void) => void;
  render: (element: HTMLElement, options: Record<string, unknown>) => number;
  execute: (widget: number, options: { action: string }) => Promise<string>;
  reset: (widget: number) => void;
};
declare global {
  interface Window {
    grecaptcha?: CaptchaApi;
  }
}
let loading: Promise<CaptchaApi> | undefined;
const loadError = "Human verification could not load. Please retry.";

function loadCaptcha(): Promise<CaptchaApi> {
  if (loading) return loading;
  loading = new Promise<CaptchaApi>((resolve, reject) => {
    let script: HTMLScriptElement | undefined;
    const timer = window.setTimeout(() => fail(), 12_000);
    function fail() {
      clearTimeout(timer);
      script?.remove();
      reject(new Error(loadError));
    }
    function ready() {
      const api = window.grecaptcha;
      if (!api) return fail();
      api.ready(() => {
        clearTimeout(timer);
        if (
          typeof api.render === "function" &&
          typeof api.execute === "function"
        )
          resolve(api);
        else fail();
      });
    }
    if (typeof window.grecaptcha?.render === "function") return ready();
    script = document.createElement("script");
    script.src = "https://www.google.com/recaptcha/api.js?render=explicit";
    script.async = true;
    script.defer = true;
    script.nonce =
      document.querySelector<HTMLMetaElement>('meta[property="csp-nonce"]')
        ?.nonce || "";
    script.onload = ready;
    script.onerror = fail;
    document.head.append(script);
  }).catch((error) => {
    loading = undefined;
    throw error;
  });
  return loading;
}
type Widget = { id: number; element: HTMLDivElement };

function resetWidget(widget: Widget | undefined) {
  if (!widget?.element.isConnected) return true;
  try {
    window.grecaptcha?.reset(widget.id);
    return true;
  } catch {
    return false;
  }
}
async function executeProof(api: CaptchaApi, widget: number, action: string) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      api.execute(widget, { action }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("Verification timed out.")),
          12_000,
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export function useCaptcha(
  config: Session["captcha"],
  action: string,
  busy: boolean,
) {
  const invisible = useRef<HTMLDivElement>(null);
  const checkbox = useRef<HTMLDivElement>(null);
  const v3 = useRef<Widget | undefined>(undefined);
  const v2 = useRef<Widget | undefined>(undefined);
  const proof = useRef("");
  const [challenge, setChallenge] = useState(false);
  const [solved, setSolved] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const v2SiteKey = config?.v2SiteKey;
  useEffect(() => {
    if (!v2SiteKey || !challenge || !checkbox.current) return;
    const element = checkbox.current;
    let active = true;
    if (v2.current?.element === element) return;
    setReady(false);
    loadCaptcha()
      .then((api) => {
        if (!active || !element.isConnected) return;
        const id = api.render(element, {
          sitekey: v2SiteKey,
          theme: "light",
          size: element.clientWidth < 304 ? "compact" : "normal",
          callback: (token: string) => {
            if (!active) return;
            proof.current = token;
            setSolved(Boolean(token));
            setError("");
          },
          "expired-callback": () => {
            if (!active) return;
            proof.current = "";
            setSolved(false);
            setError("Verification expired. Please check the box again.");
          },
          "error-callback": () => {
            if (!active) return;
            proof.current = "";
            setSolved(false);
            setError("Verification is unavailable. Please retry.");
          },
        });
        v2.current = { id, element };
        setReady(true);
      })
      .catch((e) => {
        if (active) setError(e instanceof Error ? e.message : loadError);
      });
    return () => {
      active = false;
    };
  }, [v2SiteKey, challenge, loadAttempt]);

  async function getProof() {
    if (!config) return undefined;
    if (challenge) {
      if (!proof.current)
        throw new Error("Complete the human verification checkbox.");
      const response = proof.current;
      proof.current = "";
      setSolved(false);
      return { v2: response };
    }
    try {
      const api = await loadCaptcha();
      const element = invisible.current;
      if (!element) throw new Error("Verification is unavailable.");
      if (v3.current?.element !== element) {
        v3.current = {
          id: api.render(element, {
            sitekey: config.v3SiteKey,
            size: "invisible",
          }),
          element,
        };
      }
      const token = await executeProof(api, v3.current.id, action);
      if (!token) throw new Error("Verification is unavailable.");
      return { v3: token };
    } catch {
      setChallenge(true);
      throw new Error("Complete the human verification checkbox to continue.");
    }
  }
  function retry() {
    proof.current = "";
    setSolved(false);
    if (!resetWidget(v2.current))
      setError("Verification needs to be refreshed. Please retry.");
  }
  function retryChallenge() {
    setError("");
    proof.current = "";
    setSolved(false);
    if (!v2.current || !resetWidget(v2.current)) {
      v2.current = undefined;
      setReady(false);
      setLoadAttempt((attempt) => attempt + 1);
    }
  }
  function resetWidgets() {
    resetWidget(v2.current);
    resetWidget(v3.current);
    v2.current = undefined;
    v3.current = undefined;
    proof.current = "";
    setSolved(false);
    setChallenge(false);
    setReady(false);
    setError("");
  }
  return {
    getProof,
    challenge,
    solved,
    setChallenge,
    retry,
    resetWidgets,
    markup: config ? (
      <section className="captcha-verification" aria-label="Human verification">
        <div ref={invisible} />
        {challenge ? (
          <div className="captcha-box">
            <div className="captcha-heading">
              <ShieldCheck size={19} aria-hidden="true" />
              <strong>Verify you're human</strong>
            </div>
            <p className="captcha-instruction">
              Complete the checkbox to continue securely.
            </p>
            <div className="captcha-widget" ref={checkbox} key={loadAttempt} />
            {!ready && !error && (
              <p className="captcha-instruction" role="status">
                Loading verification…
              </p>
            )}
            {error && (
              <>
                <p className="field-error" role="alert">
                  {error}
                </p>
                <button
                  className="inline-action"
                  type="button"
                  onClick={retryChallenge}
                >
                  Retry verification
                </button>
              </>
            )}
          </div>
        ) : (
          <button
            className="captcha-alternative"
            type="button"
            disabled={busy}
            onClick={() => setChallenge(true)}
          >
            <ShieldCheck size={16} aria-hidden="true" /> Use checkbox
            verification
          </button>
        )}
        <p className="captcha-note">
          Protected by Google reCAPTCHA.{" "}
          <a
            href="https://policies.google.com/privacy"
            target="_blank"
            rel="noreferrer"
          >
            Privacy
          </a>{" "}
          ·{" "}
          <a
            href="https://policies.google.com/terms"
            target="_blank"
            rel="noreferrer"
          >
            Terms
          </a>
        </p>
      </section>
    ) : null,
  };
}

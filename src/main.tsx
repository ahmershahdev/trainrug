import React, { lazy, Suspense, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { CacheProvider } from "@emotion/react";
import createCache from "@emotion/cache";
import {
  ThemeProvider,
  createTheme,
  Button,
  Alert,
  CircularProgress,
} from "@mui/material";
import {
  ArrowUpRight,
  ArrowRight,
  Activity,
  Dumbbell,
  ChevronRight,
  ArrowUp,
  MoreHorizontal,
  WifiOff,
  X,
  MoveUpRight,
  Utensils,
  ChartNoAxesCombined,
} from "lucide-react";
import "@fontsource-variable/dm-sans";
import "@fontsource/barlow-condensed/600.css";
import "@fontsource/barlow-condensed/700.css";
import { ExerciseLibrary, ExerciseDetail } from "./exercise-library";
export { ExerciseLibrary } from "./exercise-library";
import { getSession, request, type Session, type Snapshot } from "./api";
import {
  publicPages,
  accountRoutes,
  workspaceRoutes,
} from "../shared/public-pages";
import { AccountPage } from "./auth-page";
const Dashboard = lazy(() =>
  import("./workspace").then((module) => ({ default: module.Dashboard })),
);
import "./styles.css";

const theme = createTheme({
  palette: {
    primary: { main: "#c7f75b", contrastText: "#1b2015" },
    error: { main: "#ac3a35" },
  },
  typography: {
    fontFamily: "DM Sans Variable, sans-serif",
    button: { textTransform: "none", fontWeight: 700 },
  },
  shape: { borderRadius: 8 },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true, disableRipple: true },
      styleOverrides: { root: { minHeight: 44 } },
    },
  },
});
const cache = createCache({
  key: "tr",
  nonce: document.querySelector<HTMLMetaElement>('meta[property="csp-nonce"]')
    ?.nonce,
});
export const message = (e: unknown) =>
  e instanceof Error ? e.message : "Something went wrong.";
export function Brand({ light = false }: { light?: boolean }) {
  return (
    <a
      href="/"
      className={`brand ${light ? "brand-light" : ""}`}
      aria-label="Trainrung home"
    >
      <img src="/favicon.svg" alt="" width="36" height="36" />
      <span>
        trainrung<span className="brand-dot">.</span>
      </span>
    </a>
  );
}
export function Breadcrumb({ label }: { label: string }) {
  return (
    <nav className="breadcrumb" aria-label="Breadcrumb">
      <a href="/">Home</a>
      <ChevronRight size={14} />
      <span aria-current="page">{label}</span>
    </nav>
  );
}
function Header({ session }: { session: Session | null }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  function openMenu() {
    dialog.current?.showModal();
    setOpen(true);
  }
  function closeMenu() {
    dialog.current?.close();
    setOpen(false);
  }
  return (
    <header className="site-header">
      <Brand />
      <nav className="public-nav" aria-label="Main navigation">
        <a href="/features">Features</a>
        <a href="/training">Training</a>
        <a href="/exercises">Exercises</a>
        <a href="/about">About</a>
      </nav>
      <div className="header-actions">
        {session?.user ? (
          <a className="action dark header-account" href="/app/overview">
            My workspace <ArrowUpRight size={17} />
          </a>
        ) : (
          <>
            <a className="header-signin" href="/login">
              Sign in
            </a>
            <a className="action dark header-account" href="/register">
              Get started <ArrowUpRight size={17} />
            </a>
          </>
        )}
        <button
          className="gym-bag-trigger"
          aria-label="Open menu"
          aria-expanded={open}
          aria-controls="public-menu"
          onClick={openMenu}
        >
          <span className="bag-icon" aria-hidden="true">
            <MoreHorizontal size={20} />
          </span>
          <span className="bag-label">Menu</span>
        </button>
      </div>
      <dialog
        ref={dialog}
        id="public-menu"
        className="bag-dialog"
        aria-label="Site menu"
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeMenu();
        }}
      >
        <div className="bag-menu">
          <div className="bag-handle" />
          <div className="bag-lid">
            <Brand light />
            <button
              className="bag-close"
              aria-label="Close menu"
              onClick={closeMenu}
            >
              <X />
            </button>
          </div>
          <div className="bag-zipper" aria-hidden="true">
            <span />
          </div>
          <div className="bag-contents">
            <nav aria-label="Explore Trainrung">
              <p>Explore</p>
              {[
                ["Home", "/"],
                ["About", "/about"],
                ["Features", "/features"],
                ["Training", "/training"],
                ["Exercise library", "/exercises"],
                ["Coaching", "/coaching"],
                ["Community", "/community"],
              ].map(([label, href]) => (
                <a href={href} key={href}>
                  {label}
                  <ArrowUpRight size={17} />
                </a>
              ))}
            </nav>
            <nav aria-label="Help and account">
              <p>Account & help</p>
              {[
                ["Help center", "/help"],
                ["Privacy policy", "/privacy"],
                ["Terms of service", "/terms"],
                ...(session?.user
                  ? [["Settings", "/app/settings"]]
                  : [["Sign in", "/login"]]),
              ].map(([label, href]) => (
                <a href={href} key={href}>
                  {label}
                  <ArrowUpRight size={17} />
                </a>
              ))}
            </nav>
          </div>
          <a
            className="action lime bag-cta"
            href={session?.user ? "/app/overview" : "/register"}
          >
            {session?.user ? "Return to workspace" : "Start your training"}{" "}
            <ArrowUpRight size={19} />
          </a>
        </div>
      </dialog>
    </header>
  );
}
function Footer({ session }: { session?: Session | null }) {
  return (
    <footer className="site-footer">
      <div className="footer-grid">
        <div className="footer-brand">
          <Brand light />
          <p>
            Plan your training, build healthy routines and follow your own
            progress.
          </p>
        </div>
        <nav aria-label="Platform links">
          <h3>Platform</h3>
          <a href="/features">Features</a>
          <a href="/training">Training</a>
          <a href="/exercises">Exercise library</a>
          <a href="/coaching">Coaching</a>
        </nav>
        <nav aria-label="Trainrung links">
          <h3>Trainrung</h3>
          <a href="/about">About</a>
          <a href="/community">Community</a>
          <a href="/help">Help center</a>
        </nav>
        <nav aria-label="Account and legal">
          <h3>Account & legal</h3>
          {session?.user ? (
            <>
              <a href="/app/overview">My workspace</a>
              <a href="/app/settings">Settings</a>
            </>
          ) : (
            <>
              <a href="/login">Sign in</a>
              <a href="/register">Create account</a>
            </>
          )}
          <a href="/privacy">Privacy policy</a>
          <a href="/terms">Terms of service</a>
        </nav>
      </div>
      <div className="footer-bottom">
        <small>© {new Date().getFullYear()} Trainrung</small>
        <span>Every rep counts.</span>
      </div>
    </footer>
  );
}
function PublicInformation({
  path,
  session,
}: {
  path: string;
  session: Session | null;
}) {
  const page = publicPages[path];
  return (
    <>
      <Header session={session} />
      <main className={`info-page ${page.legal ? "legal-page" : ""}`}>
        <section className="info-hero">
          <Breadcrumb label={page.label} />
          <span className="eyebrow">
            <span className="status-dot" />
            {page.category}
          </span>
          <h1>
            {page.headline}
            <br />
            <em>{page.accent}</em>
          </h1>
          <p>{page.description}</p>
          {!page.legal && (
            <a className="action lime" href={page.action.href}>
              {page.action.label}
              <ArrowUpRight size={19} />
            </a>
          )}
        </section>
        <section className="info-content section-wrap">
          {page.legal && (
            <aside className="legal-nav">
              <strong>On this page</strong>
              {page.sections.map((section, index) => (
                <a href={`#section-${index + 1}`} key={section.title}>
                  {section.title}
                </a>
              ))}
            </aside>
          )}
          <div className={page.legal ? "legal-sections" : "info-sections"}>
            {page.sections.map((s, index) => (
              <article id={`section-${index + 1}`} key={s.title}>
                <h2>{s.title}</h2>
                <p>{s.body}</p>
              </article>
            ))}
          </div>
        </section>
        {page.legal ? (
          <div className="section-wrap legal-next">
            <a className="action dark" href={page.action.href}>
              {page.action.label}
              <ArrowRight size={18} />
            </a>
          </div>
        ) : (
          <section className="info-bottom">
            <h2>Ready to get started?</h2>
            <a
              className="action dark"
              href={session?.user ? "/app/overview" : "/register"}
            >
              {session?.user ? "Open workspace" : "Create account"}
              <ArrowUpRight size={19} />
            </a>
          </section>
        )}
      </main>
      <Footer session={session} />
    </>
  );
}
function ErrorPage({ session }: { session: Session | null }) {
  return (
    <>
      <Header session={session} />
      <main className="error-page">
        <div className="error-plate" aria-hidden="true">
          <span>404</span>
          <i />
          <strong>OFF TRACK</strong>
        </div>
        <div>
          <span className="eyebrow">PAGE NOT FOUND</span>
          <h1>
            WRONG
            <br />
            <em>TURN.</em>
          </h1>
          <p>
            This page is no longer on your route. Return home or explore the
            training platform.
          </p>
          <div className="error-actions">
            <a className="action lime" href="/">
              Back to home
              <ArrowRight />
            </a>
            <a className="text-action" href="/help">
              Help center <ArrowUpRight size={17} />
            </a>
          </div>
        </div>
      </main>
      <Footer session={session} />
    </>
  );
}
function ScrollPlate() {
  const [visible, setVisible] = useState(false);
  const [rolling, setRolling] = useState(false);
  useEffect(() => {
    const sync = () => {
      setVisible(window.scrollY > 450);
      if (window.scrollY < 25) setRolling(false);
    };
    sync();
    window.addEventListener("scroll", sync, { passive: true });
    return () => window.removeEventListener("scroll", sync);
  }, []);
  function go() {
    setRolling(true);
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  return visible || rolling ? (
    <button
      className={`scroll-plate ${rolling ? "rolling" : ""}`}
      aria-label="Scroll to top"
      onClick={go}
    >
      <span className="plate-weight">5 KG</span>
      <ArrowUp size={19} />
      <span className="plate-rim" />
    </button>
  ) : null;
}
function Landing({
  session,
  onDemo,
}: {
  session: Session | null;
  onDemo: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const demo = async () => {
    setBusy(true);
    setError("");
    try {
      await onDemo();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Header session={session} />
      <main id="main">
        <section className="hero">
          <div className="hero-image" />
          <div className="hero-content">
            <div className="eyebrow light">
              <span className="status-dot" /> THE TRAINING WORKSPACE
            </div>
            <h1>
              EVERY REP
              <br /> <em>COUNTS.</em>
            </h1>
            <p>
              Train with intention. Track your workouts, build healthier habits,
              and see the progress you make one step at a time.
            </p>
            <div className="hero-actions">
              <a
                className="action lime"
                href={session?.user ? "/app/overview" : "/register"}
              >
                {session?.user ? "Open workspace" : "Start training"}{" "}
                <ArrowUpRight size={20} />
              </a>
              {!session?.user && session?.demoAvailable && (
                <button className="text-action" disabled={busy} onClick={demo}>
                  {busy ? "Opening…" : "Explore live demo"}{" "}
                  <ArrowRight size={18} />
                </button>
              )}
            </div>
            {error && <Alert severity="error">{error}</Alert>}
          </div>
        </section>
        <section className="value-strip">
          <span>
            <Activity /> Training, in sync.
          </span>
          <span>
            <Dumbbell /> Built for every level.
          </span>
          <span>
            <Utensils /> Fuel and recover.
          </span>
          <span>
            <ChartNoAxesCombined /> Progress you can see.
          </span>
        </section>
        <section id="method" className="method section-wrap">
          <div className="section-heading">
            <span className="eyebrow">
              <span className="status-dot" /> YOUR ROUTINE, SIMPLIFIED
            </span>
            <h2>
              THE WORK.
              <br />
              THE <span>REWARD.</span>
            </h2>
            <p>
              One place for the things that make you stronger, day after day.
            </p>
          </div>
          <div className="feature-grid">
            {[
              {
                icon: Dumbbell,
                title: "Train with purpose",
                body: "Plan your workout, track sets and reps, and revisit your personal bests.",
                display: "03",
                subtitle: "Sets · Reps · Load",
              },
              {
                icon: Utensils,
                title: "Fuel your movement",
                body: "Log meals, water and sleep to understand what supports your training.",
                display: "2.2 L",
                subtitle: "Daily hydration target",
              },
              {
                icon: Activity,
                title: "See the change",
                body: "Follow your consistency, personal goals and progress over time.",
                display: "↗",
                subtitle: "One day at a time",
              },
            ].map((item) => (
              <article className="feature-card" key={item.title}>
                <div className="feature-top">
                  <item.icon size={26} />
                </div>
                <div className="feature-visual">
                  <strong>{item.display}</strong>
                  <span>{item.subtitle}</span>
                </div>
                <h3>{item.title}</h3>
                <p>{item.body}</p>
              </article>
            ))}
          </div>
        </section>
        <section className="bottom-cta">
          <div>
            <span className="eyebrow">YOUR NEXT MOVE</span>
            <h2>
              MAKE IT
              <br />A HABIT.
            </h2>
          </div>
          <a
            href={session?.user ? "/app/overview" : "/register"}
            className="action dark"
          >
            {session?.user ? "Open workspace" : "Create your workspace"}{" "}
            <MoveUpRight />
          </a>
        </section>
      </main>
      <Footer session={session} />
    </>
  );
}
function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState("");
  const path = location.pathname.replace(/\/$/, "") || "/";
  useEffect(() => {
    getSession()
      .then(setSession)
      .catch((e) => setError(message(e)));
  }, []);
  function update(snapshot: Snapshot) {
    setSession((current) => (current ? { ...current, ...snapshot } : null));
  }
  async function demo() {
    const snapshot = await request<Snapshot>("/auth/demo", "POST");
    update(snapshot);
    location.assign("/app/overview");
  }
  if (path === "/") return <Landing session={session} onDemo={demo} />;
  if (path === "/exercises")
    return (
      <>
        <Header session={session} />
        <ExerciseLibrary />
        <Footer session={session} />
      </>
    );
  if (path.startsWith("/exercises/") && path.split("/").length === 3) {
    let slug: string;
    try {
      slug = decodeURIComponent(path.split("/")[2]);
    } catch {
      return <ErrorPage session={session} />;
    }
    return (
      <>
        <Header session={session} />
        <ExerciseDetail slug={slug} session={session} />
        <Footer session={session} />
      </>
    );
  }
  if (publicPages[path])
    return <PublicInformation path={path} session={session} />;
  if (!accountRoutes.includes(path) && !workspaceRoutes.includes(path))
    return <ErrorPage session={session} />;
  if (error)
    return (
      <main className="center-screen">
        <Brand />
        <Alert severity="error">{error}</Alert>
        <Button variant="contained" onClick={() => location.reload()}>
          Retry connection
        </Button>
      </main>
    );
  if (!session)
    return (
      <main className="center-screen">
        <Brand />
        <CircularProgress size={28} />
        <span>Loading your workspace…</span>
      </main>
    );
  if (accountRoutes.includes(path))
    return <AccountPage path={path} session={session} onSession={update} />;
  if (workspaceRoutes.includes(path))
    return session.user && session.workspace ? (
      <Dashboard
        user={session.user}
        workspace={session.workspace}
        update={update}
      />
    ) : (
      <main className="center-screen">
        <Brand />
        <h1>Your workspace awaits.</h1>
        <a className="action dark" href="/login">
          Sign in <ArrowRight />
        </a>
        {session.demoAvailable && (
          <Button onClick={demo}>Explore live demo</Button>
        )}
      </main>
    );
  return <ErrorPage session={session} />;
}
function ConnectionStatus() {
  const [offline, setOffline] = useState(!navigator.onLine);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return offline ? (
    <div className="connection-status" role="status">
      <WifiOff size={17} /> Connection paused. Reconnect to save your changes.
    </div>
  ) : null;
}
if (import.meta.env.PROD && "serviceWorker" in navigator)
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
createRoot(document.getElementById("root")!).render(
  <CacheProvider value={cache}>
    <ThemeProvider theme={theme}>
      <Suspense
        fallback={
          <main className="center-screen">
            <Brand />
            <CircularProgress size={28} />
            <span>Loading your workspace…</span>
          </main>
        }
      >
        <App />
        <ScrollPlate />
        <ConnectionStatus />
      </Suspense>
    </ThemeProvider>
  </CacheProvider>,
);

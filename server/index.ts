import { existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import express, {
  type Request,
  type Response,
  type NextFunction,
} from "express";
import { createApp } from "./app";
import { mailFromEnvironment } from "./mail";
import { captchaFromEnvironment } from "./bot-protection";
import {
  publicPages,
  publicRoutes,
  accountRoutes,
  workspaceRoutes,
} from "../shared/public-pages";
import { connectStore } from "./store";
import { getCatalog } from "./catalog";
import { rateLimit } from "express-rate-limit";
import type { Exercise } from "../shared/domain";
import {
  exercisePath,
  findExercise,
  guideFor,
  mediaFor,
} from "../shared/exercise-guides";

if (existsSync(".env")) process.loadEnvFile(".env");
const production =
  process.argv.includes("--production") ||
  process.env.NODE_ENV === "production";
const built = production || process.argv.includes("--preview");
const port = Number(process.env.PORT || 3000);
const publicUrl = new URL(
  process.env.PUBLIC_URL || "https://trainrug.ahmershah.dev",
).origin;
const mail = mailFromEnvironment();
const captcha = captchaFromEnvironment(publicUrl, production);
if (production && (!process.env.MONGODB_URI || !mail || !captcha))
  throw new Error(
    "Production requires MongoDB, Resend and both reCAPTCHA key pairs.",
  );
if (production && !publicUrl.startsWith("https://"))
  throw new Error("Production PUBLIC_URL must use HTTPS.");
const store = await connectStore(
  process.env.MONGODB_URI,
  process.env.MONGODB_DATABASE || "trainrung",
  process.env.LOCAL_STORE_PATH || ".local/trainrung.json",
);
const app = createApp(store, {
  production,
  origin: production ? publicUrl : `http://localhost:${port}`,
  adminEmail: process.env.ADMIN_EMAIL,
  trustProxy: Number(process.env.TRUST_PROXY || 0),
  mail,
  captcha,
  allowDemo: !production || process.env.ALLOW_DEMO === "true",
});
const pageLimit = rateLimit({
  windowMs: 60_000,
  limit: 150,
  store: store.rateLimitStore?.("pages", 60_000),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: "Too many page requests. Try again shortly.",
  handler: (req, res, next, options) =>
    res
      .status(options.statusCode)
      .set("Cache-Control", "no-store")
      .type("text")
      .send(options.message),
});
app.get("/index.html", (req, res) => res.redirect(308, "/"));
app.get("/sitemap.xml", pageLimit, async (req, res) => {
  const catalog = await getCatalog(store);
  const routes = [
    ...publicRoutes,
    ...catalog.items.map((exercise) => exercisePath(exercise, catalog.items)),
  ];
  return res
    .type("application/xml")
    .set("Cache-Control", "public, max-age=0, must-revalidate")
    .vary("Accept-Encoding")
    .send(
      `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${routes.map((path) => `<url><loc>${escape(publicUrl + path)}</loc></url>`).join("")}</urlset>`,
    );
});
app.get("/offline", (req, res) =>
  res
    .vary("Accept-Encoding")
    .sendFile(resolve(built ? "dist/offline.html" : "public/offline.html"), {
      headers: {
        "X-Robots-Tag": "noindex, nofollow",
        "Cache-Control": "no-cache",
      },
    }),
);
app.get("/sw.js", (req, res) => {
  const directory = resolve(built ? "dist" : "public");
  const worker = readFileSync(resolve(directory, "sw.js"), "utf8");
  const revision = createHash("sha256").update(worker);
  for (const file of ["offline.html", "offline.css", "favicon.svg"]) {
    revision.update(file).update(readFileSync(resolve(directory, file)));
  }
  res
    .type("application/javascript")
    .set({ "Cache-Control": "no-cache", "Service-Worker-Allowed": "/" })
    .vary("Accept-Encoding")
    .send(
      worker.replace(
        "__OFFLINE_REVISION__",
        revision.digest("hex").slice(0, 16),
      ),
    );
});
app.use((req, res, next) => {
  if (/\.(?:css|js|mjs|svg|json|html|txt|xml|vtt)$/i.test(req.path))
    res.vary("Accept-Encoding");
  next();
});
const vite = built
  ? undefined
  : await (
      await import("vite")
    ).createServer({ server: { middlewareMode: true }, appType: "custom" });
if (vite) app.use(vite.middlewares);
else
  app.use(
    "/assets",
    express.static(resolve("dist/assets"), {
      immutable: true,
      maxAge: "1y",
      fallthrough: false,
    }),
  );
app.use(
  express.static(resolve(built ? "dist" : "public"), {
    index: false,
    maxAge: 0,
  }),
);

const pages: Record<
  string,
  { title: string; description: string; content: string }
> = {
  "/": {
    title: "Trainrung — Every rep counts",
    description:
      "Plan workouts, log nutrition and recovery, and build sustainable fitness habits with Trainrung.",
    content:
      '<h1>Every rep counts.</h1><p>Your training. Your pace. Your progress. Plan sessions, track your lifts, build healthy habits and see how far you have come.</p><a href="/exercises">Explore exercises</a>',
  },
  "/exercises": {
    title: "Exercise library — Trainrung",
    description:
      "Explore strength, cardio and core exercises with movement instructions and equipment filters.",
    content: "<h1>Exercise library</h1><p>Find your next movement.</p>",
  },
  "/privacy": {
    title: "Privacy — Trainrung",
    description:
      "Learn how Trainrung handles account information, training records and coaching permissions.",
    content:
      "<h1>Your data, your choice.</h1><p>Trainrung stores your account and fitness records to provide your workspace. You control trainer access and can export your records.</p>",
  },
};
const escape = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (ch) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        ch
      ]!,
  );
// The template is owned by this application. Locate its unique metadata
// attributes directly so multiline tags do not require backtracking patterns.
function replaceTemplateTag(
  html: string,
  attribute: string,
  replacement: string,
) {
  const index = html.indexOf(attribute);
  if (index < 0) throw new Error(`Missing template attribute: ${attribute}`);
  const start = html.lastIndexOf("<", index);
  const end = html.indexOf(">", index);
  if (start < 0 || end < 0)
    throw new Error(`Malformed template tag: ${attribute}`);
  return html.slice(0, start) + replacement + html.slice(end + 1);
}
for (const [path, page] of Object.entries(publicPages)) {
  pages[path] = {
    title: `${page.title} — Trainrung`,
    description: page.description,
    content: `<h1>${escape(page.headline)} ${escape(page.accent)}</h1><p>${escape(page.description)}</p>${page.sections.map((section) => `<section><h2>${escape(section.title)}</h2><p>${escape(section.body)}</p></section>`).join("")}<a href="${escape(page.action.href)}">${escape(page.action.label)}</a>`,
  };
}
app.get(/.*/, pageLimit, async (req, res) => {
  const path = req.path.replace(/\/$/, "") || "/";
  let page = pages[path] ? { ...pages[path] } : undefined;
  let detailExercise: Exercise | undefined;
  let canonicalPath = path;
  if (path === "/exercises" && page) {
    const catalog = await getCatalog(store);
    page.content += catalog.items
      .map(
        (e) =>
          `<article><h2><a href="${escape(exercisePath(e, catalog.items))}">${escape(e.name)}</a></h2><p>${escape(e.group)} · ${escape(e.equipment)} · ${escape(e.level)}</p><p>${escape(guideFor(e)?.summary ?? e.instruction)}</p></article>`,
      )
      .join("");
  }
  if (/^\/exercises\/[^/]+$/.test(path)) {
    let slug = "";
    try {
      slug = decodeURIComponent(path.slice("/exercises/".length));
    } catch {
      /* Invalid URL encoding will receive a 404. */
    }
    const catalog = await getCatalog(store);
    detailExercise = findExercise(catalog.items, slug);
    if (detailExercise) {
      const exercise = detailExercise;
      canonicalPath = exercisePath(exercise, catalog.items);
      const guide = guideFor(exercise);
      const media = mediaFor(exercise);
      page = {
        title: `${exercise.name} — Exercise guide | Trainrung`,
        description: guide?.summary ?? exercise.instruction,
        content: `<nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/exercises">Exercise library</a> / ${escape(exercise.name)}</nav><h1>${escape(exercise.name)}</h1><p>${escape(guide?.summary ?? exercise.instruction)}</p><p>${escape(exercise.group)} · ${escape(exercise.equipment)} · ${escape(exercise.level)}</p>${media ? `<video controls playsinline preload="none" poster="${media.poster}"><source src="${media.video}" type="video/mp4"><track src="${media.captions}" kind="captions" srclang="en" label="English coaching cues"></video><p>AI-illustrated key positions with timed coaching cues.</p>` : ""}<p>${escape(exercise.instruction)}</p>${guide ? `<h2>Target muscles</h2><p>${escape(guide.primary.concat(guide.supporting).join(", "))}</p><h2>How to perform the movement</h2><ol>${guide.phases.map((phase) => `<li><h3>${escape(phase.title)}</h3><p>${escape(phase.cue)}</p></li>`).join("")}</ol><h2>Form checklist</h2><ul>${guide.formChecks.map((check) => `<li>${escape(check)}</li>`).join("")}</ul><h2>Common mistakes</h2>${guide.commonMistakes.map((item) => `<h3>${escape(item.mistake)}</h3><p>${escape(item.correction)}</p>`).join("")}<h2>Adjust the challenge</h2><p>${escape(guide.easier)}</p><p>${escape(guide.harder)}</p><p>${escape(guide.practice)}</p><a href="${escape(guide.reference.url)}">${escape(guide.reference.label)}</a>` : ""}<p><a href="/exercises">All exercises</a></p>`,
      };
    }
  }
  const detailMedia = detailExercise ? mediaFor(detailExercise) : null;
  const privatePage =
    accountRoutes.includes(path) || workspaceRoutes.includes(path);
  if (!page && !privatePage) res.status(404);
  const title =
    page?.title ||
    (
      {
        "/login": "Sign in",
        "/register": "Create account",
        "/recover": "Password recovery",
        "/resend": "Resend verification",
        "/reset": "Reset password",
        "/verify": "Verify email",
      } as Record<string, string>
    )[path]?.concat(" — Trainrung") ||
    (privatePage ? "Your workspace — Trainrung" : "Page not found — Trainrung");
  const description = page?.description || "Your personal fitness workspace.";
  const nonce = res.locals.nonce;
  let html = readFileSync(
    resolve(built ? "dist/index.html" : "index.html"),
    "utf8",
  );
  if (vite) html = await vite.transformIndexHtml(req.originalUrl, html);
  html = html.replace(
    /<title>.*?<\/title>/,
    () => `<title>${escape(title)}</title>`,
  );
  const metadata = [
    [
      'name="description"',
      `<meta name="description" content="${escape(description)}">`,
    ],
    [
      'rel="canonical"',
      page
        ? `<link rel="canonical" href="${escape(publicUrl + canonicalPath)}">`
        : '<meta name="robots" content="noindex, nofollow">',
    ],
    [
      'property="og:title"',
      `<meta property="og:title" content="${escape(title)}">`,
    ],
    [
      'property="og:description"',
      `<meta property="og:description" content="${escape(description)}">`,
    ],
    [
      'property="og:url"',
      `<meta property="og:url" content="${escape(publicUrl + (page ? canonicalPath : "/"))}">`,
    ],
  ];
  for (const [attribute, value] of metadata)
    html = replaceTemplateTag(html, attribute, value);
  if (detailMedia) {
    html = replaceTemplateTag(
      html,
      'property="og:image"',
      `<meta property="og:image" content="${publicUrl}${detailMedia.poster}">`,
    );
  }
  html = html.replace(
    '<div id="root"></div>',
    () =>
      `<div id="root">${page ? `<main><nav><a href="/">Trainrung</a></nav>${page.content}</main>` : privatePage ? `<main><h1>${escape(title.split(" — ")[0])}</h1><p>Loading Trainrung…</p></main>` : '<main><h1>404 · Page not found</h1><p>This page is no longer on your route.</p><a href="/">Back to home</a></main>'}</div>`,
  );
  const schema = page
    ? {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "WebSite",
            name: "Trainrung",
            url: publicUrl,
            publisher: {
              "@type": "Organization",
              name: "Trainrung",
              url: publicUrl,
              logo: `${publicUrl}/logo.svg`,
            },
          },
          {
            "@type": "WebPage",
            name: title,
            description,
            url: `${publicUrl}${canonicalPath}`,
          },
          ...(path === "/"
            ? [
                {
                  "@type": "SoftwareApplication",
                  name: "Trainrung",
                  applicationCategory: "HealthApplication",
                  operatingSystem: "Web",
                  url: publicUrl,
                  description,
                },
              ]
            : [
                {
                  "@type": "BreadcrumbList",
                  itemListElement: [
                    {
                      "@type": "ListItem",
                      position: 1,
                      name: "Home",
                      item: publicUrl,
                    },
                    {
                      "@type": "ListItem",
                      position: 2,
                      name: publicPages[path]?.label ?? "Exercise library",
                      item: `${publicUrl}${detailExercise ? "/exercises" : canonicalPath}`,
                    },
                    ...(detailExercise
                      ? [
                          {
                            "@type": "ListItem",
                            position: 3,
                            name: detailExercise.name,
                            item: `${publicUrl}${canonicalPath}`,
                          },
                        ]
                      : []),
                  ],
                },
              ]),
          ...(detailMedia && detailExercise
            ? [
                {
                  "@type": "VideoObject",
                  name: `${detailExercise.name} — Illustrated technique guide`,
                  description,
                  thumbnailUrl: `${publicUrl}${detailMedia.poster}`,
                  contentUrl: `${publicUrl}${detailMedia.video}`,
                  uploadDate: "2026-12-22",
                  duration: "PT14S",
                  inLanguage: "en",
                },
              ]
            : []),
        ],
      }
    : null;
  html = html
    .replace(
      "</head>",
      () =>
        `<meta property="csp-nonce" nonce="${nonce}">${schema ? `<script type="application/ld+json">${JSON.stringify(schema).replace(/</g, "\\u003c")}</script>` : ""}</head>`,
    )
    .replace(
      /<(script|style)(?=\s|>)(?![^>]*\bnonce=)/g,
      `<$1 nonce="${nonce}"`,
    );
  res.set("Cache-Control", "private, no-store");
  if (!page) res.set("X-Robots-Tag", "noindex, nofollow");
  res.type("html").send(html);
});
app.use((error: unknown, req: Request, res: Response, next: NextFunction) => {
  if (res.headersSent) return next(error);
  const status = (error as { status?: number }).status === 404 ? 404 : 500;
  res
    .status(status)
    .set("Cache-Control", "no-store")
    .type("text")
    .send(
      status === 404
        ? "Page not found."
        : "Unable to load Trainrung. Try again shortly.",
    );
});
const listening = () =>
  console.log(`Trainrung ready at http://localhost:${port}`);
const server = process.env.BIND_HOST
  ? app.listen(port, process.env.BIND_HOST, listening)
  : app.listen(port, listening);
server.requestTimeout = 30_000;
server.headersTimeout = 15_000;
server.keepAliveTimeout = 5_000;
server.maxHeadersCount = 100;
server.maxRequestsPerSocket = 1000;
for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.on(signal, () => {
    server.close(async () => {
      await vite?.close();
      await store.close();
      process.exit(0);
    });
  });

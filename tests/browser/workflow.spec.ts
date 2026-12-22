import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("configured CAPTCHA renders v3 and switches to v2 on a low score", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "chromium",
    "Provider UI simulation uses Chromium.",
  );
  await page.route("**/api/session", async (route) => {
    const response = await route.fetch();
    const session = await response.json();
    await route.fulfill({
      response,
      json: {
        ...session,
        captcha: { v3SiteKey: "v3-fixture", v2SiteKey: "v2-fixture" },
      },
    });
  });
  await page.route(
    "https://www.google.com/recaptcha/api.js?render=explicit",
    (route) =>
      route.fulfill({
        contentType: "application/javascript",
        body: `window.grecaptcha = {
          ready: callback => callback(),
          render: (container, options) => {
            if (options.sitekey !== 'v2-fixture') return 0;
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = 'Simulated human checkbox';
            button.dataset.size = options.size;
            button.dataset.theme = options.theme;
            button.onclick = () => options.callback('v2-fixture-response');
            window.expireCaptchaFixture = options['expired-callback'];
            container.append(button);
            return 1;
          },
          execute: () => Promise.resolve('v3-fixture-response'),
          reset: () => {}
        };`,
      }),
  );
  let requests = 0;
  await page.route("**/api/auth/register", async (route) => {
    const data = route.request().postDataJSON();
    requests++;
    if (requests === 1) {
      expect(data.captcha).toEqual({ v3: "v3-fixture-response" });
      await route.fulfill({
        status: 403,
        json: {
          error: "Complete the human verification checkbox to continue.",
          code: "CAPTCHA_REQUIRED",
        },
      });
    } else {
      expect(data.captcha).toEqual({ v2: "v2-fixture-response" });
      await route.fulfill({
        status: 201,
        json: { message: "Check your email to verify your account." },
      });
    }
  });
  await page.goto("/register");
  await page.getByLabel("Full name").fill("Captcha fixture");
  await page.getByLabel("Email address").fill("fixture@example.test");
  await page
    .getByLabel("Password", { exact: true })
    .fill("Fixture passphrase 2026!");
  await page
    .getByLabel("Confirm password", { exact: true })
    .fill("Fixture passphrase 2026!");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  const checkbox = page.getByRole("button", {
    name: "Simulated human checkbox",
  });
  await expect(checkbox).toHaveAttribute("data-theme", "light");
  await expect(
    page.getByRole("button", { name: "Create account" }),
  ).toBeDisabled();
  await checkbox.click();
  await expect(
    page.getByRole("button", { name: "Create account" }),
  ).toBeEnabled();
  await page.evaluate(() =>
    (
      window as unknown as { expireCaptchaFixture: () => void }
    ).expireCaptchaFixture(),
  );
  await expect(
    page.getByRole("button", { name: "Create account" }),
  ).toBeDisabled();
  await checkbox.click();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(
    page.getByRole("heading", { name: "Check your email." }),
  ).toBeVisible();
  expect(requests).toBe(2);
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/login");
  await page.getByRole("button", { name: "Use checkbox verification" }).click();
  await expect(
    page.getByRole("button", { name: "Simulated human checkbox" }),
  ).toHaveAttribute("data-size", "compact");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
});

test("public metadata, crawl controls, nonce rotation and 404 status", async ({
  request,
}) => {
  const home = await request.get("/");
  const again = await request.get("/");
  expect(home.status()).toBe(200);
  expect(home.headers()["content-security-policy"]).not.toEqual(
    again.headers()["content-security-policy"],
  );
  expect(await home.text()).toContain("https://trainrug.ahmershah.dev/");
  const catalog = await request.get("/exercises");
  expect(await catalog.text()).toContain("BreadcrumbList");
  const sitemap = await request.get("/sitemap.xml");
  expect(await sitemap.text()).toContain(
    "https://trainrug.ahmershah.dev/exercises",
  );
  expect((await request.get("/robots.txt")).status()).toBe(200);
  expect((await request.get("/llms.txt")).status()).toBe(200);
  expect((await request.get("/llms-full.txt")).status()).toBe(200);
  const privatePage = await request.get("/app/settings");
  expect(privatePage.headers()["x-robots-tag"]).toContain("noindex");
  expect((await request.get("/missing-page")).status()).toBe(404);
  for (const path of [
    "/about",
    "/features",
    "/training",
    "/coaching",
    "/community",
    "/help",
    "/privacy",
    "/terms",
  ]) {
    const response = await request.get(path);
    expect(response.status()).toBe(200);
    expect(await response.text()).toContain("BreadcrumbList");
  }
  const offline = await request.get("/offline");
  expect(offline.status()).toBe(200);
  expect(await offline.text()).toContain("TAKE A BREATHER");
  const worker = await request.get("/sw.js");
  expect(worker.headers()["cache-control"]).toContain("no-cache");
  expect(await worker.text()).toMatch(/trainrung-offline-[a-f0-9]{16}/);
  const script = (await home.text()).match(/src="(\/assets\/[^"]+\.js)"/)?.[1];
  expect(script).toBeTruthy();
  const asset = await request.get(script!);
  expect(asset.headers()["cache-control"]).toContain("immutable");
  expect(asset.headers()["cache-control"]).toContain("max-age=31536000");
});
test("gym bag navigation, password controls and public information pages", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Open menu" }).click();
  const menu = page.getByRole("dialog", { name: "Site menu" });
  await expect(menu).toBeVisible();
  if (
    testInfo.project.name === "chromium" ||
    testInfo.project.name === "mobile"
  )
    await page.screenshot({
      path: testInfo.outputPath("menu.png"),
      animations: "disabled",
    });
  await menu.getByRole("link", { name: "About", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "BUILT FOR THE CLIMB." }),
  ).toBeVisible();
  await page.goto("/");
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(
    page.getByRole("button", { name: "Scroll to top" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Scroll to top" }).click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(50);
  await page.goto("/register");
  await expect(
    page.getByRole("heading", { name: "Start your climb." }),
  ).toBeVisible();
  await page
    .getByLabel("Password", { exact: true })
    .fill("Unique training passphrase 93!");
  await expect(page.getByText("Strong", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Show password", exact: true })
    .click();
  await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute(
    "type",
    "text",
  );
  await page
    .getByRole("button", { name: "Hide password", exact: true })
    .click();
  await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute(
    "type",
    "password",
  );
  await page
    .getByLabel("Confirm password", { exact: true })
    .fill("Different password");
  await expect(
    page.getByText("Passwords do not match", { exact: true }),
  ).toBeVisible();
  await page
    .getByLabel("Confirm password", { exact: true })
    .fill("Unique training passphrase 93!");
  await expect(
    page.getByText("Passwords match", { exact: true }),
  ).toBeVisible();
  if (["chromium", "mobile"].includes(testInfo.project.name))
    await page.screenshot({
      path: testInfo.outputPath("signup.png"),
      fullPage: true,
    });
  await page.goto("/login");
  await expect(
    page.getByRole("link", { name: "Forgot password?" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Resend verification" }),
  ).toBeVisible();
  if (["chromium", "mobile"].includes(testInfo.project.name))
    await page.screenshot({
      path: testInfo.outputPath("login.png"),
      fullPage: true,
    });
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await expect(
    page.getByRole("heading", { name: "Reset your access." }),
  ).toBeVisible();
  await page.goto("/missing-page");
  await expect(
    page.getByRole("heading", { name: "WRONG TURN." }),
  ).toBeVisible();
});
test("registration, development email verification, reset and offline navigation", async ({
  page,
  context,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "chromium",
    "Complete account lifecycle uses one browser to respect account request limits.",
  );
  const email = `browser-${randomUUID()}@example.test`;
  const password = "Training password 2026!";
  await page.goto("/register");
  await page.getByLabel("Full name").fill("Browser member");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password", { exact: true }).fill(password);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(
    page.getByRole("heading", { name: "Check your email." }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Open local development email link" })
    .click();
  await page.getByRole("button", { name: "Verify email" }).click();
  await expect(
    page.getByRole("heading", { name: "Ready, Browser." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL((url) => url.pathname === "/");
  await page.goto("/recover");
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Send recovery link" }).click();
  await page
    .getByRole("link", { name: "Open local development email link" })
    .click();
  const updated = "Updated training password 2027!";
  await page.getByLabel("Password", { exact: true }).fill(updated);
  await page.getByLabel("Confirm password", { exact: true }).fill(updated);
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(
    page.getByRole("heading", { name: "Password updated." }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Continue to sign in" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/exercises/goblet-squat");
  await page.getByRole("link", { name: "Log this exercise" }).click();
  await expect(page).toHaveURL(/\/login\?next=/);
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(updated);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL((url) => url.pathname === "/app/workouts");
  await expect(page.getByLabel("Workout name")).toHaveValue(
    "Goblet squat session",
    { timeout: 15_000 },
  );
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  expect(
    await page.evaluate(async () =>
      (await caches.keys()).some((key) =>
        /^trainrung-offline-[a-f0-9]{16}$/.test(key),
      ),
    ),
  ).toBe(true);
  await context.setOffline(true);
  await page.goto("/about");
  await expect(
    page.getByRole("heading", { name: "TAKE A BREATHER." }),
  ).toBeVisible();
  await context.setOffline(false);
});

test("public site and complete demo training workflow", async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (entry) => {
    if (
      entry.type() === "error" &&
      /content security policy|violates.*directive/i.test(entry.text())
    )
      errors.push(entry.text());
  });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "EVERY REP COUNTS." }),
  ).toBeVisible();
  if (
    testInfo.project.name === "chromium" ||
    testInfo.project.name === "mobile"
  ) {
    await page.screenshot({
      path: testInfo.outputPath("landing.png"),
      fullPage: true,
    });
    await page.screenshot({
      path: testInfo.outputPath("landing-viewport.png"),
    });
  }
  await page.getByRole("button", { name: "Explore live demo" }).click();
  await expect(
    page.getByRole("heading", { name: "Ready, Alex." }),
  ).toBeVisible();
  if (
    testInfo.project.name === "chromium" ||
    testInfo.project.name === "mobile"
  ) {
    await page.screenshot({
      path: testInfo.outputPath("dashboard.png"),
      fullPage: true,
    });
    await page.screenshot({
      path: testInfo.outputPath("dashboard-viewport.png"),
    });
  }
  await page.getByRole("button", { name: "Log workout" }).click();
  await page.getByLabel("Workout name").fill("Browser test workout");
  await page.getByRole("button", { name: "Save record" }).click();
  await expect(page.getByText("Browser test workout")).toBeVisible();
  await page.getByRole("button", { name: "Log water" }).click();
  await page.getByLabel("Water (ml)").fill("350");
  await page.getByRole("button", { name: "Save record" }).click();
  await expect(page.getByText("Changes saved.")).toBeVisible();
  await page.goto("/app/plans");
  await page.getByRole("button", { name: "Create draft" }).click();
  await expect(page.getByLabel("Plan name")).toHaveValue(
    "Full body foundations",
  );
  await page.getByRole("button", { name: "Save record" }).click();
  await expect(page.getByText("Full body foundations")).toBeVisible();
  await page.goto("/app/workouts");
  await page.getByRole("button", { name: "Add scheduled session" }).click();
  await page.getByLabel("Session name").fill("Scheduled training");
  await page.getByRole("button", { name: "Save record" }).click();
  await expect(page.getByText("Scheduled training")).toBeVisible();
  await page.getByRole("button", { name: "Log session" }).click();
  await page.getByRole("button", { name: "Save record" }).click();
  await expect(page.getByText("Scheduled training")).toBeVisible();
  await expect(page.getByRole("button", { name: "Log session" })).toHaveCount(
    0,
  );
  await page.goto("/app/events");
  if (testInfo.project.name === "chromium") {
    let responseLost = false;
    await page.route("**/api/events/foundation", async (route) => {
      if (route.request().method() === "POST" && !responseLost) {
        responseLost = true;
        const response = await route.fetch();
        expect(response.status()).toBe(200);
        await route.abort("failed");
      } else {
        await route.continue();
      }
    });
  }
  await page.getByRole("button", { name: "Join event" }).first().click();
  await expect(page.getByRole("button", { name: "Leave event" })).toBeVisible({
    timeout: 15_000,
  });
  await page.getByRole("button", { name: "Leave event" }).click();
  await expect(page.getByRole("button", { name: "Join event" })).toHaveCount(3);
  await page.goto("/exercises");
  await page
    .getByRole("searchbox", { name: "Search exercises" })
    .fill("goblet");
  await expect(
    page.getByRole("heading", { name: "Goblet squat", level: 3 }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Movement guide" }).click();
  await expect(page).toHaveURL(/\/exercises\/goblet-squat$/);
  await expect(
    page.getByRole("heading", { name: "Goblet squat", level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByText("Hold one dumbbell close to your chest.", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Common mistakes" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Log this exercise" }).click();
  await expect(page.getByLabel("Workout name")).toHaveValue(
    "Goblet squat session",
  );
  await page.getByRole("button", { name: "Cancel" }).click();
  expect(errors).toEqual([]);
});

test("exercise guides include accessible videos, search filters and public metadata", async ({
  page,
  request,
}) => {
  await page.goto("/exercises");
  await expect(
    page.getByRole("heading", { name: "Exercise library" }),
  ).toBeVisible();
  await expect(page.getByText("12 movements available")).toBeVisible();
  await page.getByRole("button", { name: /^Core/ }).click();
  await expect(
    page.getByText("3 movements matching your filters"),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Equipment" })
    .selectOption("Bodyweight");
  await page
    .getByRole("searchbox", { name: "Search exercises" })
    .fill("abdominals");
  await expect(page.getByRole("heading", { name: "Dead bug" })).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.getByText("12 movements available")).toBeVisible();
  const response = await page.goto("/exercises/goblet-squat");
  expect(response?.status()).toBe(200);
  await expect(
    page.getByRole("heading", { name: "Goblet squat", level: 1 }),
  ).toBeVisible();
  const video = page.locator("video");
  await expect(video).toHaveAttribute(
    "poster",
    "/exercise-media/goblet-squat.webp",
  );
  await expect(video.locator("track")).toHaveAttribute(
    "src",
    "/exercise-media/goblet-squat.vtt",
  );
  const range = await request.get("/exercise-media/goblet-squat.mp4", {
    headers: { Range: "bytes=0-1023" },
  });
  expect(range.status()).toBe(206);
  expect(range.headers()["content-type"]).toContain("video/mp4");
  const captions = await request.get("/exercise-media/goblet-squat.vtt");
  expect(await captions.text()).toContain("WEBVTT");
  const graph = JSON.parse(
    (await page.locator('script[type="application/ld+json"]').textContent())!,
  )["@graph"];
  expect(
    graph.find((item: { "@type": string }) => item["@type"] === "VideoObject")
      ?.duration,
  ).toBe("PT14S");
  expect(
    graph.find(
      (item: { "@type": string }) => item["@type"] === "BreadcrumbList",
    )?.itemListElement,
  ).toHaveLength(3);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    "https://trainrug.ahmershah.dev/exercises/goblet-squat",
  );
  expect(await (await request.get("/sitemap.xml")).text()).toContain(
    "/exercises/goblet-squat",
  );
  const notFound = await page.goto("/exercises/missing-movement");
  expect(notFound?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { name: "Movement not found." }),
  ).toBeVisible();
});

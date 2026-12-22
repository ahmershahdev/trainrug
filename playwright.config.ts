import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/browser",
  timeout: 120_000,
  workers: 2,
  use: { baseURL: "http://localhost:3002", trace: "retain-on-failure" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
    {
      name: "mobile",
      use: { ...devices["iPhone 13"], browserName: "chromium" },
    },
  ],
  webServer: {
    command: "npm run preview",
    url: "http://localhost:3002/api/health",
    reuseExistingServer: false,
    env: {
      PORT: "3002",
      LOCAL_STORE_PATH: ".local/e2e.json",
      MONGODB_URI: "",
      RESEND_API_KEY: "",
      RESEND_FROM: "",
      MAIL_FROM: "",
      RECAPTCHA_V3_SITE_KEY: "",
      RECAPTCHA_V3_SECRET_KEY: "",
      RECAPTCHA_V2_SITE_KEY: "",
      RECAPTCHA_V2_SECRET_KEY: "",
      ADMIN_EMAIL: "",
      NODE_ENV: "development",
    },
    timeout: 120_000,
  },
});

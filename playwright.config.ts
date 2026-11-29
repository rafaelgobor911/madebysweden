import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3100);
const baseURL = `http://localhost:${PORT}`;

// Optional: point to a preinstalled Chromium (e.g. in sandboxes where
// `npx playwright install` is not available).
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined;

export default defineConfig({
  testDir: "./tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    launchOptions: { executablePath },
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    // CI runs against the production build; locally we reuse/start the dev server.
    command: process.env.CI ? `npm run start -- -p ${PORT}` : `npm run dev -- -p ${PORT}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    // Throwaway test values: the admin test login works only with demo mode on
    // (never in production) and signs its cookie with HASH_SALT.
    env: {
      NEXT_PUBLIC_DEMO_MODE: "true",
      HASH_SALT: process.env.HASH_SALT || "e2e-only-salt-not-a-secret-0000000000",
      // A member who signs up with this address gets the team role (forum staff tools).
      ADMIN_EMAILS: "moderacao.teste@example.com",
      ADMIN_TEST_LOGIN_EMAIL: "admin.teste@example.com",
      CRON_SECRET: process.env.CRON_SECRET || "e2e-only-cron-secret-not-a-secret-000000",
      NEXT_PUBLIC_SUPABASE_URL: "",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
    },
  },
});

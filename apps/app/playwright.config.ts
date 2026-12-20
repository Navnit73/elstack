import { defineConfig, devices } from "@playwright/test";

// Expects the app on E2E_BASE_URL (default http://localhost:3001) with a database (pnpm db:dev).
export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  use: { baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3001", ...devices["iPhone 13"], browserName: "chromium" },
  webServer: process.env.E2E_BASE_URL ? undefined : { command: "pnpm start -p 3001", url: "http://localhost:3001/login", reuseExistingServer: true, timeout: 120_000 },
});

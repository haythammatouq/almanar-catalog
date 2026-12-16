import { defineConfig, devices } from "@playwright/test";

/** Catalog interaction tests against `next dev`, where the badged development samples exist. */
export default defineConfig({
  testDir: "tests/e2e",
  testMatch: /.*\.dev\.spec\.ts/,
  outputDir: "test-results-dev",
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: "http://localhost:3000", trace: "retain-on-failure" },
  webServer: { command: "npx next dev -p 3000", url: "http://localhost:3000/ar", reuseExistingServer: true, timeout: 120_000 },
  projects: [
    { name: "desktop-chrome", use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 800 }, channel: "chrome" } },
    { name: "mobile-chrome", use: { ...devices["Pixel 7"], channel: "chrome" } },
  ],
});

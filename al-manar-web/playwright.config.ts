import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
export default defineConfig({
  testDir: "tests/e2e",
  testIgnore: /.*\.dev\.spec\.ts/,
  outputDir: "test-results",
  fullyParallel: false,
  workers: 2,
  reporter: [["list"], ["html", { outputFolder: "playwright-report", open: "never" }]],
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: "retain-on-failure", screenshot: "only-on-failure" },
  // Runs against the production build (npm run build first).
  webServer: { command: `npx next start -p ${PORT}`, url: `http://127.0.0.1:${PORT}/ar`, reuseExistingServer: true, timeout: 60_000 },
  projects: [
    { name: "desktop-chrome", use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 768 }, channel: "chrome" } },
    { name: "mobile-chrome", use: { ...devices["Pixel 7"], channel: "chrome" } },
  ],
});

import { env } from "node:process";
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./src/Tests/e2e",
  use: {
    ...devices["Desktop Chrome"],
    ...(env.PLAYWRIGHT_CHANNEL ? { channel: env.PLAYWRIGHT_CHANNEL } : {}),
    baseURL: "http://127.0.0.1:4173",
  },
  webServer: {
    command: "npm run dev -- --host 127.0.0.1 --port 4173 --strictPort",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: !env.CI,
  },
});
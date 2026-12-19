import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./offline-tests",
  timeout: 120_000,
  use: {
    baseURL: "http://127.0.0.1:4183",
    browserName: "chromium",
    ...(process.env.PLAYWRIGHT_CHROME === "1" ? { channel: "chrome" as const } : {}),
    trace: "retain-on-failure",
  },
  webServer: {
    command: "python -m http.server 4183 --bind 127.0.0.1 --directory dist",
    url: "http://127.0.0.1:4183",
    reuseExistingServer: false,
    timeout: 30_000,
  },
});

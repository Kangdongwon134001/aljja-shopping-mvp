import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  timeout: 30_000,
  use: {
    baseURL: "http://127.0.0.1:4181",
    browserName: "chromium",
    permissions: ["geolocation"],
    geolocation: { latitude: 37.440127, longitude: 126.807850 },
    ...(process.env.PLAYWRIGHT_CHROME === "1" ? { channel: "chrome" as const } : {}),
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm run dev -- --host 127.0.0.1 --port 4181 --strictPort",
    url: "http://127.0.0.1:4181",
    reuseExistingServer: false,
    timeout: 30_000,
  },
});


import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./integration-tests",
  timeout: 35_000,
  use: { baseURL: "http://127.0.0.1:4182", browserName: "chromium",
    permissions: ["geolocation"], geolocation: { latitude: 37.440127, longitude: 126.807850 },
    ...(process.env.PLAYWRIGHT_CHROME === "1" ? { channel: "chrome" as const } : {}), trace: "retain-on-failure" },
  webServer: [
    { command: "python scripts/serve_partner_test.py", url: "http://127.0.0.1:4193/api/partner/snapshot", reuseExistingServer: false, timeout: 30_000 },
    { command: "npm run dev -- --host 127.0.0.1 --port 4182 --strictPort", url: "http://127.0.0.1:4182", reuseExistingServer: false,
      env: { ALJJA_PARTNER_PORT: "4193", VITE_PARTNER_FEED_URL: "/partner-feed/snapshot" }, timeout: 30_000 },
  ],
});

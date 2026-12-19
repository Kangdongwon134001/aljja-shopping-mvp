import { chromium } from "@playwright/test";
import { gzipSync } from "node:zlib";

// Measure first-screen resources on a production server. Service worker installation is measured separately.
const url = process.env.ALJJA_URL || "http://127.0.0.1:4173/";
const browser = await chromium.launch({ ...(process.env.PLAYWRIGHT_CHROME === "1" ? { channel: "chrome" } : {}), headless: true });
try {
  const context = await browser.newContext({ serviceWorkers: "block", viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const resources = [];
  page.on("response", response => {
    if (new URL(response.url()).origin !== new URL(url).origin || response.status() !== 200) return;
    resources.push(response.body().then(body => ({ path: new URL(response.url()).pathname,
      bytes: body.length, gzipBytes: gzipSync(body, { level: 9 }).length })).catch(() => null));
  });
  await page.goto(url, { waitUntil: "networkidle" });
  await page.locator(".overview-streets path").first().waitFor({ state: "attached" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForLoadState("networkidle");
  const files = (await Promise.all(resources)).filter(Boolean);
  console.log(JSON.stringify({ scope: "first screen, service worker blocked, local-origin responses only",
    urls: files.length, bytes: files.reduce((n, f) => n + f.bytes, 0),
    gzipBytes: files.reduce((n, f) => n + f.gzipBytes, 0),
    mapShards: files.filter(f => /\/data\/map-overview\//.test(f.path)),
    data: files.filter(f => /\/data\//.test(f.path)) }, null, 2));
} finally { await browser.close(); }

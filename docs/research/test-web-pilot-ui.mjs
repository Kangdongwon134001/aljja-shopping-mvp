import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 850 }, acceptDownloads: true });
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(new URL("web-pilot.html", import.meta.url).href);
  assert.match(await page.locator("#cards").innerText(), /미확인/);
  await page.locator('[data-path="traffic.unique_visitors"]').fill("100");
  await page.locator('[data-path="traffic.activated_visitors"]').fill("20");
  assert.match(await page.locator("#rates").innerText(), /20.0%/);
  const download = page.waitForEvent("download");
  await page.locator("#export").click();
  assert.equal((await download).suggestedFilename(), "aljja-web-pilot.json");
  await page.locator("#import").setInputFiles({ name: "pilot.json", mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ period: "2026-11", sources: {},
      traffic: { unique_visitors: 10, activated_visitors: 2 } })) });
  assert.equal(await page.locator('[data-path="traffic.unique_visitors"]').inputValue(), "10");
  await page.locator('[data-path="traffic.activated_visitors"]').fill("11");
  assert.match(await page.locator("#message").innerText(), /확인하세요/);
  await page.setViewportSize({ width: 375, height: 812 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
  console.log("Pilot desktop, mobile, import, export and invalid input checks passed.");
} finally { await browser.close(); }

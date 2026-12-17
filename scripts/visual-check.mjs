import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const output = "../../work/aljja-shopping-visual";
await mkdir(output, { recursive: true });
for (const [name, viewport] of Object.entries({
  desktop: { width: 1440, height: 1000 },
  mobile: { width: 390, height: 844 }
})) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  page.on("pageerror", error => console.log(name, "ERROR", error.message));
  page.on("requestfailed", request => {
    if (!request.url().includes("tile.openstreetmap.org")) console.log(name, "FAILED", request.url(), request.failure()?.errorText);
  });
  await page.goto(process.env.ALJJA_URL || "http://127.0.0.1:4180/", { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "장보기 계획" }).waitFor();
  await page.waitForTimeout(4500);
  console.log(name, JSON.stringify(await page.evaluate(() => ({
    title: document.title,
    tiles: [...document.querySelectorAll(".leaflet-tile")].filter(i => i.complete && i.naturalWidth).length,
    tileCount: document.querySelectorAll(".leaflet-tile").length,
    width: document.documentElement.scrollWidth,
    text: document.body.innerText.slice(0, 700)
  }))));
  await page.screenshot({ path: output + "/" + name + ".png", fullPage: true });
  if (name === "mobile") {
    await page.getByRole("navigation", { name: "장보기 화면 전환" }).getByRole("button", { name: "주변 매장" }).click();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: output + "/mobile-map.png", fullPage: true });
  }
  await page.close();
}
await browser.close();


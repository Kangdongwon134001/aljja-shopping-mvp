import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

// Public, read-only flows. No login, order or payment is performed.
const targets = [
  ["US01", "https://www.groceryroutes.com/grocery-list-optimizer/"],
  ["FR03", "https://panierprix.fr/"],
  ["GB01", "https://www.trolley.co.uk/quick-list/"],
  ["KR03", "https://www.woomul.site/"],
  ["TW02", "https://flait.ai/zh-tw/features/shop/"],
];
const browser = await chromium.launch({
  headless: true,
  ...(process.env.PLAYWRIGHT_CHROME === "1" ? { channel: "chrome" } : {}),
});
const results = [];
try {
  for (const [id, url] of targets) {
    const page = await browser.newPage();
    const row = { id, url, checked_utc: new Date().toISOString() };
    try {
      const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 25000 });
      await page.waitForTimeout(1200);
      row.status = response?.status();
      row.title = await page.title();
      row.controls = await page.locator("input, textarea, button").count();
      if (id === "US01") {
        await page.locator("textarea").first().fill("milk\neggs\nbread");
        await page.locator("input").nth(0).fill("93001");
        await page.getByRole("button", { name: "Find my cheapest trip" }).click();
        await page.waitForTimeout(3500);
        row.result_visible = (await page.locator("body").innerText()).includes("grocery total");
      } else if (id === "FR03") {
        const before = await page.locator("body").innerText();
        await page.getByText("Commencer avec un panier type", { exact: false }).first().click();
        await page.waitForTimeout(800);
        row.list_changed = before !== await page.locator("body").innerText();
      } else if (id === "GB01") {
        await page.getByPlaceholder("Search for a product or brand").first().fill("milk");
        row.search_filled = true;
      }
    } catch (error) {
      row.error = String(error).slice(0, 200);
    } finally {
      await page.close();
      results.push(row);
    }
  }
} finally { await browser.close(); }
await mkdir(".local/global-research", { recursive: true });
await writeFile(".local/global-research/public-flows.json", JSON.stringify(results, null, 2));
console.log(results);

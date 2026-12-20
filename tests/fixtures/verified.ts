import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";

// Browser tests use isolated, explicitly synthetic observations.
export async function verifiedFixture(page: Page) {
  const catalog = JSON.parse(readFileSync("public/data/catalog.json", "utf8"));
  const now = new Date().toISOString();
  for (const product of catalog.products) for (const price of Object.values(product.prices) as { date: string; source?: string; sourceName?: string }[]) {
    price.date = now; price.source = "partner"; price.sourceName = "브라우저 시험 자료";
  }
  await page.route("**/data/catalog.json", route => route.fulfill({ json: catalog }));
  await page.addInitScript(() => {
    if (!localStorage.getItem("aljja-shopping-v1")) localStorage.setItem("aljja-shopping-v1", JSON.stringify({
      version: 2, initialized: true, items: [], lists: [],
      settings: { mode: "car", fuelPrice: 1600, efficiency: 12, fuelSource: "custom" },
    }));
  });
}
export async function addTestBasket(page: Page) {
  const search = page.getByRole("searchbox", { name: "동네 상품 검색" });
  for (const name of ["매일우유 오리지널(900ml)", "햇반(3개입)", "진라면 순한맛(5개입)"]) {
    await search.fill(name);
    await page.getByRole("button", { name: name + " 바로 담기", exact: true }).click();
  }
  await search.fill("");
}

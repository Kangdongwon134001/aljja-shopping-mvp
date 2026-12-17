import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

async function setupComparison(page: Page, fuelPrice: number, efficiency: number, noRoute = false) {
  const catalog = JSON.parse(readFileSync("public/data/catalog.json", "utf8"));
  catalog.stores = catalog.stores.filter((s: { id: string }) => ["gs-eungye", "emart-bucheon"].includes(s.id));
  catalog.products = catalog.products.filter((p: { name: string }) =>
    ["매일우유 오리지널(900ml)", "햇반(3개입)"].includes(p.name));
  const record = (price: number) => ({ price, comparable: true, date: "2026-11-20", sale: "", onePlusOne: "" });
  catalog.products.forEach((p: { prices: object }, index: number) => {
    p.prices = { "gs-eungye": record(1000), "emart-bucheon": record(index === 0 ? 900 : 2000) };
  });
  await page.route("**/data/catalog.json", route => route.fulfill({ json: catalog }));
  if (noRoute) await page.route("**/data/roads.json", route => route.fulfill({ status: 503 }));
  await page.addInitScript(({ fuelPrice, efficiency }) => {
    localStorage.setItem("aljja-shopping-v1", JSON.stringify({
      initialized: true, example: false, items: [], lists: [],
      settings: { mode: "car", fuelPrice, efficiency, fuelSource: "custom" },
    }));
  }, { fuelPrice, efficiency });
  await page.goto("/");
  await page.getByRole("button", { name: "상품 고르기" }).click();
  const shelf = page.getByRole("dialog", { name: "상품 고르기" });
  await shelf.getByRole("button", { name: "매일우유 오리지널(900ml) 장바구니에 담기" }).click();
  await shelf.getByRole("button", { name: "햇반(3개입) 장바구니에 담기" }).click();
  await shelf.getByRole("button", { name: /선택 완료/ }).click();
}

test("keeps one store when travel makes splitting costlier", async ({ page }) => {
  await setupComparison(page, 5000, 1);
  await expect(page.locator(".comparison-note")).toContainText("나눠 사면 이동비 포함", { timeout: 20000 });
  await page.getByText("비용 비교 내역", { exact: true }).click();
  const breakdown = page.locator(".cost-breakdown");
  await expect(breakdown.getByRole("row", { name: /상품값/ })).toBeVisible();
  await expect(breakdown.getByRole("row", { name: /이동비/ })).toBeVisible();
  await expect(breakdown.getByRole("row", { name: /총액/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "나눠 사기", exact: true })).toBeDisabled();
  await expect(page.locator(".visit")).toHaveCount(1);
});

test("offers splitting when the total is lower", async ({ page }) => {
  await setupComparison(page, 1, 1000);
  await expect(page.locator(".comparison-note")).toContainText("나눠 사면 더 저렴해요", { timeout: 20000 });
  await page.getByRole("button", { name: "나눠 사기", exact: true }).click();
  await expect(page.locator(".visit")).toHaveCount(2);
});

test("does not claim savings when routes are missing", async ({ page }) => {
  await setupComparison(page, 1000, 10, true);
  await expect(page.locator(".comparison-note")).toContainText("이동비가 확인되지 않아");
  await page.getByText("비용 비교 내역", { exact: true }).click();
  await expect(page.locator(".cost-breakdown").getByText("계산 불가").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "나눠 사기", exact: true })).toBeDisabled();
});

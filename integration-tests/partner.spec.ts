import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

const catalog = JSON.parse(readFileSync("public/data/catalog.json", "utf8")) as {
  products: { id: string; name: string; prices: Record<string, { comparable: boolean }> }[];
};
const product = catalog.products.find(p => p.prices["gs-eungye"]?.comparable)!;

test("local feed reaches the shopping screen and fails closed", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText(/매장 제공 자료를 불러왔어요/)).toBeVisible();
  await page.getByRole("button", { name: "상품 고르기" }).click();
  await page.getByRole("combobox", { name: "상품명 검색" }).fill(product.name);
  const option = page.getByRole("option").first();
  await expect(option).toContainText(product.name);
  await option.click();
  await page.getByRole("button", { name: /선택 완료/ }).click();
  await page.getByText("매장별 가격", { exact: true }).click();
  await expect(page.getByText(/시험용 자료 · 가격/)).toBeVisible();
  await expect(page.locator(".comparison-row").filter({ hasText: "시험용 자료" })).toContainText("1,234원");
  await page.getByRole("navigation", { name: "주요 메뉴" }).getByRole("button", { name: "비교 결과" }).click();
  await page.getByLabel("최근 확인된 재고만 비교").check();
  await expect(page.getByText("매장 제공 · 재고 있음")).toBeVisible({ timeout: 20_000 });
  await page.route("**/partner-feed/snapshot", route => route.abort());
  await page.reload();
  await expect(page.getByText(/매장 제공 자료를 불러오지 못했어요/)).toBeVisible();
  await expect(page.getByText("매장 제공 · 재고 있음")).toHaveCount(0);
});

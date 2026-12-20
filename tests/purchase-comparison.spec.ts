import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

async function setupComparison(page: Page, fuelPrice: number, efficiency: number, noRoute = false, noSingle = false) {
  const catalog = JSON.parse(readFileSync("public/data/catalog.json", "utf8"));
  const today = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
  catalog.observedDate = today;
  catalog.stores = catalog.stores.filter((s: { id: string }) => ["gs-eungye", "emart-bucheon"].includes(s.id));
  catalog.products = catalog.products.filter((p: { name: string }) =>
    ["매일우유 오리지널(900ml)", "햇반(3개입)"].includes(p.name));
  const record = (price: number) => ({ price, comparable: true, date: new Date().toISOString(), source: "partner", sourceName: "시험 자료", sale: "", onePlusOne: "" });
  catalog.products.forEach((p: { prices: object }, index: number) => {
    p.prices = noSingle
      ? (index === 0 ? { "gs-eungye": record(1000) } : { "emart-bucheon": record(1000) })
      : { "gs-eungye": record(1000), "emart-bucheon": record(index === 0 ? 900 : 2000) };
  });
  await page.route("**/data/catalog.json", route => route.fulfill({ json: catalog }));
  if (noRoute) await page.route("**/data/roads.json", route => route.fulfill({ status: 503 }));
  await page.addInitScript(({ fuelPrice, efficiency }) => {
    localStorage.setItem("aljja-shopping-v1", JSON.stringify({
      version: 2, initialized: true, items: [], lists: [],
      settings: { mode: "car", fuelPrice, efficiency, fuelSource: "custom" },
    }));
  }, { fuelPrice, efficiency });
  await page.goto("/");
  await page.getByRole("button", { name: "상품 고르기" }).click();
  const shelf = page.getByRole("dialog", { name: "상품 고르기" });
  await shelf.getByRole("button", { name: "매일우유 오리지널(900ml) 장바구니에 담기" }).click();
  await shelf.getByRole("button", { name: "다음 유형" }).click();
  await shelf.getByRole("button", { name: "햇반(3개입) 장바구니에 담기" }).click();
  await shelf.getByRole("button", { name: /선택 완료/ }).click();
  await page.getByRole("button", { name: "비교 결과 보기" }).click();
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
  await setupComparison(page, 1, 100);
  await expect(page.locator(".comparison-note")).toContainText("나눠 사면 더 저렴해요", { timeout: 20000 });
  await page.getByRole("button", { name: "나눠 사기", exact: true }).click();
  await expect(page.locator(".visit")).toHaveCount(2);
});

test("optional stop time can change the recommendation and is explained", async ({ page }) => {
  await setupComparison(page, 1, 100);
  await expect(page.locator(".comparison-note")).toContainText("나눠 사면 더 저렴해요", { timeout: 20000 });
  await page.getByRole("button", { name: "시간값 설정" }).click();
  const settings = page.getByRole("dialog", { name: "이동 설정" });
  await settings.getByLabel("추가 매장 방문 시간 환산").check();
  await settings.getByLabel("추가 매장 한 곳당 시간").fill("5");
  await settings.getByLabel("시간당 환산 금액").fill("60000");
  await settings.getByRole("button", { name: "설정 저장" }).click();
  await expect(page.locator(".comparison-note")).toContainText("시간 환산 포함 비용이");
  await expect(page.getByRole("button", { name: "나눠 사기", exact: true })).toBeDisabled();
  await page.getByText("비용 비교 내역", { exact: true }).click();
  await expect(page.locator(".cost-breakdown").getByRole("row", { name: /추가 방문 시간값/ })).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("aljja-shopping-v1") || "{}"));
  expect(saved.settings).toMatchObject({ stopMinutes: 5, hourlyTimeValue: 60000 });
});

test("does not claim savings when routes are missing", async ({ page }) => {
  await setupComparison(page, 1000, 10, true);
  await expect(page.locator(".comparison-note")).toContainText("이동비가 확인되지 않아");
  await page.getByText("비용 비교 내역", { exact: true }).click();
  await expect(page.locator(".cost-breakdown").getByText("계산 불가").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "나눠 사기", exact: true })).toBeDisabled();
});

test("describes missing single-store prices without claiming multiple visits are necessary", async ({ page }) => {
  await setupComparison(page, 1000, 10, false, true);
  const note = page.locator(".comparison-note");
  await expect(note).toContainText("한 곳 구매 가격은 미확인이에요", { timeout: 20000 });
  await expect(note).toContainText("한 매장에서 판매하는지도 확인");
  await expect(note).not.toContainText("여러 매장을 방문해야");
  await expect(page.locator(".visit")).toHaveCount(0);
  await page.getByRole("button", { name: "나눠 사기 조합 보기" }).click();
  await expect(page.locator(".visit")).toHaveCount(2);
});

import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

const catalog = JSON.parse(readFileSync("public/data/catalog.json", "utf8")) as {
  products: { id: string; name: string; prices: Record<string, { comparable: boolean }> }[];
};
const product = catalog.products.find(p => p.prices["gs-eungye"]?.comparable)!;
const second = catalog.products.find(p => p.id !== product.id && p.prices["gs-eungye"]?.comparable)!;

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

test("authorized merchant entry reaches the shopping feed", async ({ page }) => {
  await page.goto("/?mode=merchant");
  await page.getByLabel("등록 토큰").fill("synthetic-browser-test-token-" + "x".repeat(32));
  await page.getByRole("button", { name: "자료 서버 연결" }).click();
  await expect(page.getByRole("status")).toContainText("허용된 매장과 상품");
  await page.getByRole("combobox", { name: "상품", exact: true }).selectOption(second.id);
  await page.getByLabel("조건 없는 단품 판매가 (원)").fill("2234");
  await page.getByLabel("재고 상태").selectOption("available");
  await page.getByLabel("해당 시각에 확인한 값이에요").check();
  await page.getByRole("button", { name: "확인 자료 등록" }).click();
  await expect(page.getByRole("status")).toContainText("자료를 등록했어요");
  await page.getByText("CSV로 여러 상품 등록").click();
  const stamp = new Date().toISOString();
  const csv = "event_id,store_id,product_id,price_krw,price_basis,conditions,price_observed_at,stock_status,stock_observed_at\n" +
    `batch-test,gs-eungye,${second.id},2345,unconditional_unit,,${stamp},available,${stamp}\n`;
  await page.getByLabel("작성한 CSV 선택").setInputFiles({ name: "test.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await expect(page.getByText(/1행을 확인했어요/)).toBeVisible();
  await page.getByLabel("파일의 가격·재고·확인 시각을 점검했어요").check();
  await page.getByRole("button", { name: "일괄 등록" }).click();
  await expect(page.getByText(/등록 1건/)).toBeVisible();
  await page.goto("/?mode=live");
  await expect(page.getByText(/매장 제공 자료를 불러왔어요/)).toBeVisible();
  await page.getByRole("button", { name: "상품 고르기" }).click();
  const picker = page.getByRole("dialog", { name: "상품 고르기" });
  await picker.getByRole("combobox", { name: "상품명 검색" }).fill(second.name);
  await picker.getByRole("option").first().click();
  await picker.getByRole("button", { name: /선택 완료/ }).click();
  await page.getByText("매장별 가격", { exact: true }).click();
  await expect(page.locator(".comparison-row").filter({ hasText: "시험용 자료" })).toContainText("2,345원");
});

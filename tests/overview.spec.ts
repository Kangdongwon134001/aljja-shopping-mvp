import { expect, test } from "@playwright/test";

test("overview pins open the matching store and the comparison shows actual costs", async ({ page }) => {
  await page.goto("/");
  const overview = page.getByRole("region", { name: "장보기 홈" });
  await expect(overview.getByText(/가격 기록 매장 \d+곳/)).toBeVisible();
  const pin = overview.locator(".overview-pin").first();
  await expect(pin).toBeVisible();
  await pin.click();
  await expect(page).toHaveURL(/#stores$/);
  await expect(page.locator(".store-entry.expanded")).toBeVisible();
  await page.getByRole("navigation", { name: "주요 메뉴" }).getByRole("button", { name: "장바구니" }).click();
  await page.getByRole("button", { name: "예시 목록으로 체험" }).click();
  await page.getByRole("button", { name: "비교 결과 보기" }).click();
  await expect(page.getByRole("region", { name: "구매 방식별 비용 비교" })).toBeVisible({ timeout: 20_000 });
});

test("map preview failure leaves shopping and navigation available", async ({ page }) => {
  await page.route("**/data/map-overview.json", route => route.abort());
  await page.goto("/");
  await expect(page.getByText("지도 미리보기를 불러오지 못했어요.")).toBeVisible();
  await page.getByRole("button", { name: "상품 고르기" }).click();
  await expect(page.getByRole("dialog", { name: "상품 고르기" })).toBeVisible();
});

test("mobile overview stays within the viewport", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await expect(page.locator(".overview-streets path").first()).toBeAttached();
  await expect(page.getByRole("button", { name: "주변 매장 보기" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await page.getByRole("button", { name: "주변 매장 보기" }).click();
  await expect(page).toHaveURL(/#stores$/);
  await expect(page.getByLabel("주변 매장 지도")).toBeVisible();
});

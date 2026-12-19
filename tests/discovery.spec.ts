import { expect, test } from "@playwright/test";

test("local discovery connects search, product details and the store map", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-19T12:00:00+09:00"));
  await page.goto("/");
  const feed = page.getByRole("region", { name: "동네 상품 둘러보기" });
  await expect(feed).toBeVisible();
  await feed.getByRole("button", { name: "유제품", exact: true }).click();
  await expect(feed.getByRole("button", { name: /매일우유 오리지널.*상세 보기/ })).toBeVisible();
  await feed.getByRole("searchbox", { name: "동네 상품 검색" }).fill("진라면 순한맛");
  await feed.getByRole("button", { name: /진라면 순한맛.*상세 보기/ }).first().click();
  const detail = page.getByRole("dialog", { name: "상품 상세" });
  await expect(detail.getByText("주변 매장 가격 기록")).toBeVisible();
  await expect(detail.getByText("지난 조사", { exact: false }).first()).toBeVisible();
  await detail.getByRole("button", { name: /지난 조사.*재고 미확인/ }).first().click();
  await expect(page).toHaveURL(/#stores$/);
  await expect(page.locator(".store-entry.expanded")).toBeVisible();
});

test("favorites persist and adding a product opens the basket", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.setFixedTime(new Date("2026-12-19T12:00:00+09:00"));
  await page.goto("/");
  const feed = page.getByRole("region", { name: "동네 상품 둘러보기" });
  await feed.getByRole("button", { name: /매일우유 오리지널.*관심 등록/ }).click();
  await page.reload();
  await feed.getByRole("button", { name: /관심 상품 1개/ }).click();
  await expect(feed.getByRole("button", { name: /매일우유 오리지널.*관심 해제/ })).toBeVisible();
  await feed.getByRole("button", { name: /매일우유 오리지널.*상세 보기/ }).click();
  const detail = page.getByRole("dialog", { name: "상품 상세" });
  await detail.getByRole("button", { name: "장바구니 담기" }).click();
  await detail.getByRole("button", { name: "장바구니 보기" }).click();
  await expect(page.locator(".cart-item")).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

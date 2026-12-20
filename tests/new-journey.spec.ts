import { addTestBasket } from "./fixtures/verified";
import { expect, test } from "@playwright/test";

test("starts with an empty basket and explains the evidence before comparison", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("담은 상품이 없어요")).toBeVisible();
  await expect(page.getByRole("note")).toContainText("최근 24시간");
  await expect(page.getByRole("button", { name: "비교 결과 보기" })).toBeDisabled();
  await page.getByRole("button", { name: "비교 기준 알아보기" }).click();
  const method = page.getByRole("dialog", { name: "알짜 비교 기준" });
  await expect(method).toContainText("가격이 없는 품목은 0원으로 계산하지 않아요");
  await method.getByRole("button", { name: "닫기" }).click();
  await page.getByRole("button", { name: /매일우유 오리지널.*바로 담기/ }).click();
  await expect(page.locator(".cart-item")).toHaveCount(1);
  await page.getByRole("button", { name: "비교 결과 보기" }).click();
  await expect(page).toHaveURL(/#plan$/);
  await expect(page.locator(".plan-panel")).toBeVisible();
  await page.goBack();
  await expect(page.locator(".cart-panel")).toBeVisible();
  await expect(page.locator(".cart-item")).toHaveCount(1);
});

test("mobile navigation retains the basket and opens store search", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await addTestBasket(page);
  const nav = page.getByRole("navigation", { name: "장보기 화면 전환" });
  await nav.getByRole("button", { name: "주변 매장" }).click();
  await expect(page.getByLabel("매장명·주소 검색")).toBeVisible();
  await nav.getByRole("button", { name: "장바구니" }).click();
  await expect(page.locator(".cart-item")).toHaveCount(3);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

import { expect, test } from "@playwright/test";

test("old survey prices require opt-in before comparison", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-18T12:00:00+09:00"));
  await page.goto("/");
  const historical = page.getByLabel("지난 조사 가격 포함");
  await expect(historical).not.toBeChecked();
  await page.getByRole("button", { name: /매일우유 오리지널.*바로 담기/ }).click();
  await expect(page.locator(".preview-empty")).toContainText("비교할 가격이 부족해요");
  await historical.check();
  await expect(page.locator(".preview-amount")).toBeVisible();
  await historical.uncheck();
  await expect(page.locator(".preview-amount")).toHaveCount(0);
});

test("the picker explains historical prices and shares its setting with the basket", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-19T12:00:00+09:00"));
  await page.goto("/");
  await page.getByRole("button", { name: "상품 고르기" }).click();
  const picker = page.getByRole("dialog", { name: "상품 고르기" });
  await expect(picker.getByText("지난 조사 자료 있음").first()).toBeVisible();
  await picker.getByLabel("지난 조사 가격 포함").check();
  await expect(picker.getByText(/지난 조사 최저/).first()).toBeVisible();
  await picker.getByRole("button", { name: "매일우유 오리지널(900ml) 장바구니에 담기" }).click();
  await picker.getByRole("button", { name: /선택 완료/ }).click();
  await expect(page.getByLabel("지난 조사 가격 포함")).toBeChecked();
  await expect(page.locator(".cart-item").getByText(/지난 조사 최저/)).toBeVisible();
});

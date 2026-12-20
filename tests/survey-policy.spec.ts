import { expect, test } from "@playwright/test";

test("public survey prices cannot enter live comparisons", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /매일우유 오리지널.*바로 담기/ }).click();
  await expect(page.locator(".preview-empty")).toContainText("비교할 가격이 부족해요");
  await expect(page.getByLabel("지난 조사 가격 포함")).toHaveCount(0);
  await page.getByRole("button", { name: "상품 고르기" }).click();
  await expect(page.getByRole("dialog", { name: "상품 고르기" }).getByLabel("지난 조사 가격 포함")).toHaveCount(0);
});

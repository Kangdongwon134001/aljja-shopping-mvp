import { expect, test } from "@playwright/test";

test("browse photos, add and remove a product, and inspect photo credits", async ({ page }) => {
  await page.goto("/");
  const shelf = page.getByRole("region", { name: "상품 고르기" });
  await expect(shelf.locator(".shelf-card img").first()).toBeVisible();
  await shelf.getByRole("button", { name: "면·간편식" }).click();
  await shelf.getByRole("button", { name: "신라면(5개입) 장바구니에 담기" }).click();
  await expect(page.getByRole("button", { name: /신라면\(5개입\) 수량 늘리기/ })).toBeVisible();
  await shelf.getByRole("button", { name: /진열에서 신라면\(5개입\) 한 개 빼기/ }).click();
  await expect(page.getByRole("button", { name: /신라면\(5개입\) 수량 늘리기/ })).toHaveCount(0);
  await shelf.getByRole("button", { name: "사진 출처와 이용조건" }).click();
  const credits = page.getByRole("dialog", { name: "사진 출처와 이용조건" });
  await expect(credits.getByRole("link", { name: "원본 사진" }).first()).toBeVisible();
  await credits.getByRole("button", { name: "닫기" }).click();
});

test("mobile keeps location settings available beside the photo shelf", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "상품 고르기" })).toBeVisible();
  const toggle = page.getByRole("button", { name: /경로·위치 설정/ });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.click();
  await expect(page.getByRole("button", { name: "위치 변경" })).toBeVisible();
  await toggle.click();
  await expect(page.getByRole("button", { name: "위치 변경" })).not.toBeVisible();
});

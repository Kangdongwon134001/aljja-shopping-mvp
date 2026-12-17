import { expect, test } from "@playwright/test";

test("products stay in a dialog and can be selected, removed and credited", async ({ page }) => {
  await page.goto("/");
  const opener = page.getByRole("button", { name: "상품 고르기" });
  await expect(opener).toBeVisible();
  await expect(page.locator(".shelf-card")).toHaveCount(0);
  await opener.click();
  const picker = page.getByRole("dialog", { name: "상품 고르기" });
  await expect(picker.locator(".shelf-card img").first()).toBeVisible();
  await picker.getByRole("button", { name: "면·간편식" }).click();
  await picker.getByRole("button", { name: "신라면(5개입) 장바구니에 담기" }).click();
  await expect(picker.getByRole("button", { name: /진열에서 신라면\(5개입\) 한 개 더 담기/ })).toBeVisible();
  await picker.getByRole("button", { name: /진열에서 신라면\(5개입\) 한 개 빼기/ }).click();
  await expect(picker.getByRole("button", { name: "신라면(5개입) 장바구니에 담기" })).toBeVisible();
  await picker.getByRole("button", { name: "사진 출처와 이용조건" }).click();
  const credits = page.getByRole("dialog", { name: "사진 출처와 이용조건" });
  await expect(credits.getByRole("link", { name: "원본 사진" }).first()).toBeVisible();
  await credits.getByRole("button", { name: "닫기" }).click();
  await expect(picker).toBeVisible();
  await picker.getByRole("button", { name: /선택 완료/ }).click();
  await expect(picker).toHaveCount(0);
  await expect(opener).toBeFocused();
});

test("mobile picker opens as a sheet and keeps location settings available", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const toggle = page.getByRole("button", { name: /경로·위치 설정/ });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.click();
  await expect(page.getByRole("button", { name: "위치 변경" })).toBeVisible();
  await toggle.click();
  await page.getByRole("button", { name: "상품 고르기" }).click();
  const picker = page.getByRole("dialog", { name: "상품 고르기" });
  await expect(picker).toBeVisible();
  const box = await picker.boundingBox();
  expect(box!.width).toBeLessThanOrEqual(390);
  expect(box!.y + box!.height).toBeGreaterThanOrEqual(843);
  await picker.getByRole("combobox", { name: "상품명 검색" }).fill("너구리");
  await page.keyboard.press("Escape");
  await expect(picker.getByRole("listbox")).toHaveCount(0);
  await expect(picker).toBeVisible();
  await picker.getByRole("button", { name: "닫기" }).click();
  await expect(picker).toHaveCount(0);
});

test("clicking empty dialog space keeps it open and the backdrop closes it", async ({ page }) => {
  await page.goto("/");
  const opener = page.getByRole("button", { name: "상품 고르기" });
  await opener.click();
  const picker = page.getByRole("dialog", { name: "상품 고르기" });
  const box = (await picker.boundingBox())!;
  await page.mouse.click(box.x + 5, box.y + 5);
  await expect(picker).toBeVisible();
  await page.mouse.click(Math.max(1, box.x - 10), box.y + 20);
  await expect(picker).toHaveCount(0);
  await expect(opener).toBeFocused();
});

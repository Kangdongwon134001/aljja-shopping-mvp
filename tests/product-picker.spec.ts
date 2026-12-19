import { expect, test } from "@playwright/test";

test("shows labelled packaging examples alongside original photos", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "상품 고르기" }).click();
  const picker = page.getByRole("dialog", { name: "상품 고르기" });
  await expect(picker.getByText("포장 참고").first()).toBeVisible();
  const generated = picker.locator(".photo-generated img").first();
  await generated.scrollIntoViewIfNeeded();
  await expect.poll(() => generated.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await expect(picker.getByText("AI 포장 예시").first()).toBeVisible();
  await picker.getByRole("button", { name: "사진 출처와 이용조건" }).click();
  await expect(page.getByRole("dialog", { name: "사진 출처와 이용조건" }).getByText(/실제 브랜드의 포장/)).toBeVisible();
});

test("previews categories on hover and opens a specific type", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "상품 고르기" }).click();
  const picker = page.getByRole("dialog", { name: "상품 고르기" });
  const toggle = picker.getByRole("button", { name: "전체 카테고리" });
  await toggle.click();
  const menu = picker.getByRole("region", { name: "전체 카테고리 메뉴" });
  await menu.getByRole("navigation", { name: "상품 분류" }).getByRole("button", { name: "유제품" }).hover();
  await expect(menu.getByRole("heading", { name: "유제품" })).toBeVisible();
  await menu.locator(".category-details").getByRole("button", { name: "두유", exact: true }).click();
  await expect(menu).toHaveCount(0);
  await expect(picker.locator(".type-heading h3")).toContainText("두유");
  await expect(picker.getByRole("button", { name: /매일두유.*장바구니에 담기/ })).toBeVisible();
});

test("selects products one type at a time and retains quantities when navigating", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "상품 고르기" }).click();
  const picker = page.getByRole("dialog", { name: "상품 고르기" });
  await expect(picker.locator(".type-heading h3")).toContainText("우유");
  await expect(picker.getByRole("button", { name: "이전 유형" })).toBeDisabled();
  await picker.getByRole("button", { name: "매일우유 오리지널(900ml) 장바구니에 담기" }).click();
  await picker.getByRole("button", { name: "다음 유형" }).click();
  await expect(picker.locator(".type-heading h3")).toContainText("즉석밥");
  await picker.getByRole("button", { name: "이전 유형" }).click();
  await expect(picker.getByRole("button", { name: "진열에서 매일우유 오리지널(900ml) 한 개 더 담기" })).toBeVisible();
  await picker.getByRole("button", { name: "전체 카테고리" }).click();
  const menu = picker.getByRole("region", { name: "전체 카테고리 메뉴" });
  await menu.locator(".category-details").getByRole("button", { name: "라면", exact: true }).click();
  await expect(picker.locator(".type-heading h3")).toContainText("라면");
  await picker.getByRole("button", { name: "건너뛰기" }).click();
  await expect(picker.locator(".type-heading h3")).toContainText("달걀");
  await picker.getByRole("button", { name: "전체 카테고리" }).click();
  await menu.getByRole("navigation", { name: "상품 분류" }).getByRole("button", { name: "생활용품" }).click();
  await menu.locator(".category-details").getByRole("button", { name: "면도날", exact: true }).click();
  await expect(picker.locator(".type-heading h3")).toContainText("면도날");
  await expect(picker.getByRole("button", { name: /프로쉴드 옐로우 면도날.*장바구니에 담기/ })).toBeVisible();
  await picker.getByRole("button", { name: /선택 완료/ }).click();
  await expect(page.locator(".cart-item")).toContainText("매일우유 오리지널");
});

test("type navigation works with a keyboard on a phone-sized screen", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 760 });
  await page.goto("/");
  await page.getByRole("button", { name: "상품 고르기" }).click();
  const picker = page.getByRole("dialog", { name: "상품 고르기" });
  const toggle = picker.getByRole("button", { name: "전체 카테고리" });
  await toggle.focus();
  await page.keyboard.press("Enter");
  const menu = picker.getByRole("region", { name: "전체 카테고리 메뉴" });
  await expect(menu).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(menu.getByRole("heading", { name: "면·간편식" })).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(menu.getByRole("button", { name: "이 분류 전체 보기" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(toggle).toBeFocused();
  expect(await picker.evaluate(element => element.scrollWidth <= element.clientWidth)).toBeTruthy();
});

test("products stay in a dialog and can be selected, removed and credited", async ({ page }) => {
  await page.goto("/");
  const opener = page.getByRole("button", { name: "상품 고르기" });
  await expect(opener).toBeVisible();
  await expect(page.locator(".shelf-card")).toHaveCount(0);
  await opener.click();
  const picker = page.getByRole("dialog", { name: "상품 고르기" });
  await expect(picker.locator(".shelf-card img").first()).toBeVisible();
  await picker.getByRole("button", { name: "전체 카테고리" }).click();
  const menu = picker.getByRole("region", { name: "전체 카테고리 메뉴" });
  await menu.getByRole("navigation", { name: "상품 분류" }).getByRole("button", { name: "면·간편식" }).click();
  await menu.getByRole("button", { name: "이 분류 전체 보기" }).click();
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
  const toggle = page.getByRole("button", { name: "경로 설정" });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.click();
  await expect(page.getByRole("button", { name: /이동수단/ })).toBeVisible();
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

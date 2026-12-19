import { expect, test } from "@playwright/test";

test("classroom scenarios produce usable comparisons without location permission", async ({ page }) => {
  await page.goto("/?mode=classroom");
  await expect(page.getByText("가상 점포로 비교해 보기")).toBeVisible();
  await expect(page.locator(".cart-item")).toHaveCount(4);
  await page.getByRole("button", { name: "비교 결과 보기" }).click();
  await expect(page.locator(".comparison-note")).toContainText("나눠 사면 더 저렴해요", { timeout: 30000 });
  await expect(page.locator(".visit")).toHaveCount(2);
  await page.getByText("비용 비교 내역", { exact: true }).click();
  await expect(page.locator(".cost-breakdown")).toContainText("총액");
  await page.getByLabel("체험 상황").selectOption("single");
  await expect(page.locator(".cart-item")).toHaveCount(4);
  await page.getByRole("button", { name: "비교 결과 보기" }).click();
  await expect(page.locator(".comparison-note")).toContainText("한 곳 방문을 추천해요", { timeout: 30000 });
  await expect(page.locator(".visit")).toHaveCount(1);
  await page.getByLabel("체험 상황").selectOption("stock");
  await page.getByRole("button", { name: /매일우유 오리지널\(900ml\) A마트 모의 품절 대안 찾기/ }).click();
  await expect(page.getByRole("dialog")).toContainText("가상 B마켓 북점");
  await page.getByRole("button", { name: "닫기" }).click();
  await expect(page.getByText("과제용 가상 가격과 재고예요.", { exact: false })).toBeVisible();
});

test("classroom state stays separate from the regular shopping list", async ({ page }) => {
  await page.goto("/?mode=classroom&scenario=split");
  await expect(page.locator(".cart-item")).toHaveCount(4);
  await page.getByRole("button", { name: "매일우유 오리지널(900ml) 삭제" }).click();
  await page.goto("/?mode=live");
  await expect(page.getByText("담은 상품이 없어요")).toBeVisible();
  await page.goto("/?mode=classroom&scenario=split");
  await expect(page.locator(".cart-item")).toHaveCount(3);
  await page.getByRole("button", { name: "예시 복원" }).click();
  await expect(page.locator(".cart-item")).toHaveCount(4);
});

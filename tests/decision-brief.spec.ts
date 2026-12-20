import { expect, test } from "@playwright/test";

test("explains split savings and opens the shopping check list", async ({ page }) => {
  await page.goto("/?mode=classroom&scenario=split");
  await page.getByRole("button", { name: "비교 결과 보기" }).click();
  await expect(page.getByText("나눠 사기 손익")).toBeVisible({ timeout: 30000 });
  await expect(page.locator(".decision-net")).toContainText("3,885원");
  await page.getByText("출발 전 확인표").click();
  await expect(page.locator(".decision-checks li")).toHaveCount(4);
  await expect(page.locator(".decision-checks summary")).toContainText("모의 재고");
});

test("merchant preview validates and keeps simulated input separate", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/?mode=merchant");
  await expect(page.getByText("가상 점포를 사용하며 실제 자료에 반영되지 않아요.")).toBeVisible();
  await page.getByLabel("조건 없는 단품 판매가 (원)").fill("2970");
  await page.getByLabel("재고 상태").selectOption("available");
  await page.getByLabel("모의 입력값을 확인했어요").check();
  await page.getByRole("button", { name: "모의 등록 확인" }).click();
  await expect(page.getByRole("status")).toContainText("실제 매장 자료에는 반영되지 않아요");
  await expect(page.locator(".merchant-result")).toContainText("2,970원");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

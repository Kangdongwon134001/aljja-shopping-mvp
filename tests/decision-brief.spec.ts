import { expect, test } from "@playwright/test";
import { verifiedFixture, addTestBasket } from "./fixtures/verified";

test("explains the confirmed-price plan and opens the checklist", async ({ page }) => {
  await verifiedFixture(page);
  await page.goto("/");
  await addTestBasket(page);
  await page.getByRole("button", { name: "비교 결과 보기" }).click();
  await expect(page.locator(".decision-checks summary")).toContainText("재고 확인", { timeout: 30000 });
  await page.getByText("출발 전 확인표").click();
  await expect(page.locator(".decision-checks li")).toHaveCount(3);
});

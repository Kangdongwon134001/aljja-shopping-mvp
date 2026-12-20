import { expect, test } from "@playwright/test";

test("store markers remain available when background tiles are disabled", async ({ page }) => {
  await page.route("**/data/map-tiles.json", route => route.fulfill({ json: { schemaVersion: 1, enabled: false } }));
  await page.goto("/#stores");
  await expect(page.getByText("배경 지도를 불러오지 못했어요. 매장 위치는 계속 볼 수 있어요.")).toBeVisible();
  await expect(page.getByLabel("주변 매장 지도")).toBeVisible();
  await expect(page.locator(".store-marker-wrap").first()).toBeVisible();
});

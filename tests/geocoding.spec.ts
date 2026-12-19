import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

test("default address search stays on the device", async ({ page }) => {
  const store = JSON.parse(readFileSync("public/data/catalog.json", "utf8")).stores[0];
  const external: string[] = [];
  page.on("request", request => { if (!request.url().startsWith("http://127.0.0.1:")) external.push(request.url()); });
  await page.goto("/");
  await page.getByRole("button", { name: "위치 변경" }).first().click();
  const dialog = page.getByRole("dialog", { name: "기준 위치 설정" });
  await dialog.getByLabel("주소 검색").fill(store.name);
  await dialog.getByRole("button", { name: "검색", exact: true }).click();
  await expect(dialog.locator(".location-results").getByRole("button", { name: new RegExp(store.name) }).first()).toBeVisible();
  await expect(dialog.getByRole("button", { name: "외부 주소 검색" })).toHaveCount(0);
  expect(external).toEqual([]);
});

test("a configured external provider is used only after explicit submission", async ({ page }) => {
  let requests = 0;
  await page.route("**/data/geocoding.json", route => route.fulfill({ json: { schemaVersion: 1,
    endpoint: "https://geo.example.test/search", provider: "시험 제공자",
    privacyUrl: "https://geo.example.test/privacy", policyUrl: "https://geo.example.test/policy" } }));
  await page.route("https://geo.example.test/search**", route => {
    requests++;
    return route.fulfill({ json: [{ lat: "37.44", lon: "126.81", display_name: "시흥시, 은계중앙로, 대한민국" }] });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "위치 변경" }).first().click();
  const dialog = page.getByRole("dialog", { name: "기준 위치 설정" });
  await expect(dialog.getByText(/시험 제공자에 보냅니다/)).toBeVisible();
  await dialog.getByLabel("주소 검색").fill("시흥 은계중앙로");
  await dialog.getByRole("button", { name: "검색", exact: true }).click();
  expect(requests).toBe(0);
  await dialog.getByRole("button", { name: "외부 주소 검색" }).click();
  await expect(dialog.getByRole("button", { name: /시흥시, 은계중앙로/ })).toBeVisible();
  expect(requests).toBe(1);
});

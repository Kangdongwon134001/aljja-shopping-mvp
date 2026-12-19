import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import type { Catalog, Price, Store } from "../src/types";

function fixture(): Catalog {
  const base = JSON.parse(readFileSync("public/data/catalog.json", "utf8")) as Catalog;
  const date = new Date().toISOString();
  const store = (id: string, name: string, lat: number): Store => ({ ...base.stores[0], id, name, shortName: name,
    sourceName: name, lat, lng: 126.80785 });
  const price = (amount: number, confirmed = false): Price => ({ price: amount, date, sale: "", onePlusOne: "", comparable: true,
    ...(confirmed ? { source: "partner", sourceName: "시험 자료", availability: "available", stockObservedAt: date } as const : {}) });
  return { ...base, observedDate: date.slice(0, 10), stores: [store("a", "시험 A매장", 37.441),
    store("b", "시험 B매장", 37.50), store("c", "시험 C매장", 37.46)], products: [
      { id: "milk", name: "매일우유 오리지널(900ml)", maker: "매일", category: "유제품", prices: { a: price(2000), b: price(2200, true) } },
      { id: "other", name: "서울우유 흰우유(1L)", maker: "서울", category: "유제품", prices: { c: price(1900, true) } },
    ] };
}

test("out-of-stock confirmation expands search and offers an actionable substitute", async ({ page }) => {
  await page.route("**/data/catalog.json", route => route.fulfill({ json: fixture() }));
  await page.route("**/data/places.json", route => route.fulfill({ json: { schemaVersion: 1,
    source: "https://example.com", sourceMonth: "2026-12", places: [] } }));
  await page.goto("/");
  await page.getByRole("button", { name: /매일우유 오리지널.*바로 담기/ }).click();
  await page.getByRole("button", { name: /매일우유 오리지널.*수량 늘리기/ }).click();
  await page.getByRole("navigation", { name: "주요 메뉴" }).getByRole("button", { name: "주변 매장" }).click();
  await page.locator(".store-row").filter({ hasText: "시험 A매장" }).click();
  await page.getByRole("button", { name: "가격·재고 직접 확인" }).click();
  const check = page.getByRole("dialog", { name: "매장 정보 직접 확인" });
  await check.getByLabel("재고 상태").selectOption("out");
  await check.getByRole("button", { name: "확인 정보 저장" }).click();
  const finder = page.getByRole("dialog", { name: "주변 상품 찾기" });
  await expect(finder).toBeVisible();
  await expect(finder.getByText("품절 확인")).toBeVisible();
  await expect(finder.getByText("1 km → 3 km → 5 km → 10 km")).toBeVisible();
  await expect(finder.getByRole("heading", { name: "같은 상품을 찾은 매장" })).toBeVisible();
  await expect(finder.getByText("시험 B매장", { exact: true })).toBeVisible();
  const alternative = finder.locator(".alternative-row").filter({ hasText: "서울우유 흰우유" });
  await expect(alternative.getByText("재고 있음 확인")).toBeVisible();
  await alternative.getByRole("button", { name: "이 상품으로 바꾸기" }).click();
  await expect(page.locator(".cart-item")).toHaveCount(1);
  await expect(page.locator(".cart-item")).toContainText("서울우유 흰우유");
  await expect(page.getByRole("button", { name: /서울우유 흰우유.*수량 늘리기/ })).toBeVisible();
  expect(await page.locator(".cart-item .stepper span").textContent()).toBe("2");
});

test("unverified suggestions remain explicitly unverified", async ({ page }) => {
  const data = fixture();
  data.products = data.products.map(p => ({ ...p, prices: {} }));
  await page.route("**/data/catalog.json", route => route.fulfill({ json: data }));
  await page.goto("/");
  await page.getByRole("button", { name: /매일우유 오리지널.*바로 담기/ }).click();
  await page.getByRole("button", { name: "다른 매장·대체 찾기" }).click();
  const finder = page.getByRole("dialog", { name: "주변 상품 찾기" });
  await expect(finder.getByText(/주변 매장의 가격·재고는 확인되지 않았어요/)).toBeVisible();
  await expect(finder.getByRole("heading", { name: "상품만 비슷한 후보" })).toBeVisible();
  await expect(finder.getByRole("heading", { name: "같은 상품을 찾은 매장" })).toHaveCount(0);
});

test("past surveys provide contact leads without claiming current availability", async ({ page }) => {
  const data = fixture();
  const old = new Date(Date.now() - 40 * 86_400_000).toISOString().slice(0, 10);
  data.products = data.products.map(p => ({ ...p, prices: {} }));
  data.products[1].prices.c = { price: 1900, date: old, sale: "", onePlusOne: "", comparable: true };
  await page.route("**/data/catalog.json", route => route.fulfill({ json: data }));
  await page.route("**/data/places.json", route => route.fulfill({ json: { schemaVersion: 1,
    source: "https://example.com", sourceMonth: "2026-12", places: [] } }));
  await page.goto("/");
  await page.getByRole("button", { name: /매일우유 오리지널.*바로 담기/ }).click();
  await page.getByRole("button", { name: "다른 매장·대체 찾기" }).click();
  const finder = page.getByRole("dialog", { name: "주변 상품 찾기" });
  const leads = finder.locator(".alternative-section").filter({ hasText: "이전에 취급이 조사된 매장" });
  await expect(leads.getByText(/현재 재고 미확인/)).toBeVisible();
  await expect(leads.getByText(/1,900원/)).toHaveCount(0);
  await expect(leads.getByRole("link", { name: "주문처 검색" })).toHaveAttribute("href", /google\.com\/search\?q=/);
});

test("nearby alternatives fit a phone screen and preserve the basket", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 760 });
  await page.route("**/data/catalog.json", route => route.fulfill({ json: fixture() }));
  await page.route("**/data/places.json", route => route.fulfill({ json: { schemaVersion: 1,
    source: "https://example.com", sourceMonth: "2026-12", places: [] } }));
  await page.goto("/");
  await page.getByRole("button", { name: /매일우유 오리지널.*바로 담기/ }).click();
  await page.getByRole("button", { name: "다른 매장·대체 찾기" }).click();
  const finder = page.getByRole("dialog", { name: "주변 상품 찾기" });
  await expect(finder).toBeVisible();
  const bounds = await finder.boundingBox();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(375);
  expect(await finder.evaluate(element => element.scrollWidth <= element.clientWidth)).toBeTruthy();
  await finder.getByRole("button", { name: "닫기" }).click();
  await expect(page.locator(".cart-item")).toContainText("매일우유 오리지널");
});

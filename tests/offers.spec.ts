import { expect, test } from "@playwright/test";

test("leaflet prices stay separate from the basket and link to nearby branches", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-18T12:00:00+09:00"));
  await page.goto("/");
  await page.getByRole("navigation", { name: "주요 메뉴" }).getByRole("button", { name: "전단 행사" }).click();
  await expect(page).toHaveURL(/#offers$/);
  const offers = page.getByRole("region", { name: "공식 전단 행사" });
  await expect(offers.locator(".offer-card")).toHaveCount(5);
  await expect(offers).toContainText("행사 가격은 장바구니 합계에 반영하지 않아요");
  await expect(offers.getByRole("link", { name: "공식 전단 보기" })).toHaveAttribute("href", /emarteveryday/);
  await offers.locator(".offer-branch").first().click();
  await expect(page).toHaveURL(/#stores$/);
  await expect(page.getByLabel("매장명·주소 검색")).not.toHaveValue("");
});

test("expired offers disappear and mobile navigation remains usable", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.clock.setFixedTime(new Date("2026-12-24T00:00:00+09:00"));
  await page.goto("/#offers");
  await expect(page.getByText(/현재 기간에 해당하는 확인된 전단 행사가 없어요/)).toBeVisible();
  await expect(page.locator(".offer-card")).toHaveCount(0);
  const nav = page.getByRole("navigation", { name: "장보기 화면 전환" });
  await nav.getByRole("button", { name: "장바구니" }).click();
  await expect(page.getByRole("heading", { name: "장보기 계획" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

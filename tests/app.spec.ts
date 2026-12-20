import { verifiedFixture, addTestBasket } from "./fixtures/verified";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => { await verifiedFixture(page); });

test("sample basket, road estimate and source attribution", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "장보기 계획", exact: true })).toBeVisible();
  await expect(page.getByText("알고 하는 진짜들의 모임").first()).toBeVisible();
  await addTestBasket(page);
  await expect(page.getByText("담은 상품", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "비교 결과 보기" }).click();
  await expect(page.getByText(/왕복 도로망 추정/)).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "가격·위치 출처", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "가격·위치 출처" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText(/조사일/)).toBeVisible();
  await expect(dialog.getByRole("link", { name: /공개 CSV/ })).toBeVisible();
  await dialog.getByRole("button", { name: "닫기" }).click();
  await expect(dialog).not.toBeVisible();
});

test("search, quantity, save, clear, restore and persistence", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "상품 고르기" }).click();
  const picker = page.getByRole("dialog", { name: "상품 고르기" });
  const search = page.getByRole("combobox", { name: "상품명 검색" });
  await search.fill("너구리");
  await expect(page.getByRole("listbox", { name: "상품 검색 결과" }).getByRole("option").first()).toContainText("너구리");
  await search.press("Enter");
  await picker.getByRole("button", { name: /선택 완료/ }).click();
  const increase = page.getByRole("button", { name: /너구리.*수량 늘리기/ });
  await expect(increase).toBeVisible();
  await increase.click();
  await page.getByRole("button", { name: "목록 저장" }).click();
  const saved = page.getByRole("dialog", { name: "저장 목록" });
  await saved.getByLabel("현재 장바구니 저장").fill("주말 장보기");
  await saved.getByRole("button", { name: "저장", exact: true }).click();
  await expect(saved.getByText("현재 장바구니를 저장했습니다.")).toBeVisible();
  await saved.getByRole("button", { name: "닫기" }).click();
  await page.getByRole("button", { name: "비우기", exact: true }).click();
  await page.getByRole("dialog", { name: "장바구니 비우기" }).getByRole("button", { name: "비우기", exact: true }).click();
  await expect(page.getByText("담은 상품이 없어요")).toBeVisible();
  await page.getByRole("button", { name: "저장 목록", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: /주말 장보기.*불러오기/ }).click();
  await expect(increase).toBeVisible();
  await page.reload();
  await expect(increase).toBeVisible();
});

test("travel settings, radius and denied location", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "geolocation", { value: {
      getCurrentPosition: (() => { let calls = 0; return (ok: (p: unknown) => void, fail: () => void) => { if (++calls === 1) ok({ coords: { latitude: 37.440127, longitude: 126.80785 } }); else fail(); }; })(),
    } });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "위치 변경" }).click();
  const location = page.getByRole("dialog", { name: "기준 위치 설정" });
  await location.getByRole("button", { name: "현재 위치 사용" }).click();
  await expect(location.getByRole("status")).toContainText("위치를 확인하지 못했습니다");
  await location.getByRole("button", { name: "닫기" }).click();
  await page.getByRole("button", { name: "이동 설정" }).click();
  const settings = page.getByRole("dialog", { name: "이동 설정" });
  await settings.getByRole("button", { name: "도보" }).click();
  await settings.getByRole("button", { name: "설정 저장" }).click();
  await page.getByRole("button", { name: "경로 설정" }).click();
  await expect(page.getByRole("button", { name: /이동수단 도보/ })).toBeVisible();
  await page.getByLabel("검색 반경").selectOption("1");
  await page.getByRole("navigation", { name: "주요 메뉴" }).getByRole("button", { name: "주변 매장" }).click();
  await expect(page.getByText("가격 기록 1곳", { exact: true })).toBeVisible();
});

test("mobile navigation exposes map and purchase plan", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await addTestBasket(page);
  const nav = page.getByRole("navigation", { name: "장보기 화면 전환" });
  await nav.getByRole("button", { name: "주변 매장" }).click();
  await expect(page.getByRole("heading", { name: "주변 매장" })).toBeVisible();
  await expect(page.getByLabel("주변 매장 지도")).toBeVisible();
  await nav.getByRole("button", { name: "비교 결과" }).click();
  await expect(page.getByRole("heading", { name: "비교 결과", exact: true }).first()).toBeVisible();
  await expect(page.getByText(/왕복 도로망 추정/)).toBeVisible({ timeout: 20_000 });
  await nav.getByRole("button", { name: "장바구니" }).click();
  await expect(page.getByRole("button", { name: "상품 고르기" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("location-only stores stay separate from priced stores", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("navigation", { name: "주요 메뉴" }).getByRole("button", { name: "주변 매장" }).click();
  await expect(page.getByText(/위치만 확인 [\d,]+곳/)).toBeVisible();
  await page.getByRole("button", { name: "위치만", exact: true }).click();
  await expect(page.getByText("가격 기록 ·", { exact: false })).toHaveCount(0);
  await page.locator(".store-row").first().click();
  await expect(page.getByText("상품 가격·재고 미확인")).toBeVisible();
  const count = await page.locator(".store-row").count();
  await page.getByRole("button", { name: "가까운 매장 더 보기" }).click();
  expect(await page.locator(".store-row").count()).toBeGreaterThan(count);
  await page.getByLabel("편의점 포함").check();
  await page.getByRole("button", { name: "가격 기록", exact: true }).click();
  await expect(page.getByText(/위치만 확인 [\d,]+곳/)).toHaveCount(0);
  await expect(page.locator(".store-index").first()).toBeVisible();
});

test("commute compares a detour and can return to round trip", async ({ page }) => {
  await page.goto("/");
  await addTestBasket(page);
  await page.getByRole("button", { name: "경로 설정" }).click();
  await page.getByRole("button", { name: "출퇴근 경유" }).click();
  const destination = page.getByRole("dialog", { name: "도착지 설정" });
  await expect(destination).toBeVisible();
  await destination.locator(".preset-list button").first().click();
  await expect(page.getByRole("button", { name: "도착지 변경" })).toBeVisible();
  await page.getByRole("button", { name: "비교 결과 보기" }).click();
  await expect(page.getByText(/경유 도로망 추정/)).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(".route-fact")).toContainText(/평소 .*추가/);
  await page.getByRole("button", { name: "왕복 장보기" }).click();
  await expect(page.getByRole("button", { name: "도착지 변경" })).toHaveCount(0);
});

test("locally confirmed price and stock are saved and can be filtered", async ({ page }) => {
  await page.goto("/");
  await addTestBasket(page);
  await page.getByRole("navigation", { name: "주요 메뉴" }).getByRole("button", { name: "주변 매장" }).click();
  await page.getByRole("button", { name: "가격 기록", exact: true }).click();
  await page.locator(".store-row").first().click();
  await page.getByRole("button", { name: "가격·재고 직접 확인" }).click();
  const dialog = page.getByRole("dialog", { name: "매장 정보 직접 확인" });
  await dialog.getByLabel("재고 상태").selectOption("available");
  await dialog.getByLabel("확인한 판매가").fill("1234");
  await dialog.getByLabel("영업시간도 지금 확인했어요").check();
  await dialog.getByLabel("24시간 영업").check();
  await dialog.getByRole("button", { name: "확인 정보 저장" }).click();
  await expect(dialog.getByRole("status")).toContainText("저장했습니다");
  await dialog.getByRole("button", { name: "닫기" }).click();
  await page.getByRole("navigation", { name: "주요 메뉴" }).getByRole("button", { name: "비교 결과" }).click();
  await page.getByLabel("최근 확인된 재고만 비교").check();
  await expect(page.getByText(/최근 15분 안에 확인된 재고만/)).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("aljja-local-checks-v1") || "[]"));
  expect(Object.values(saved[0].items)[0]).toMatchObject({ price: 1234, availability: "available" });
  await page.reload();
  await page.getByRole("navigation", { name: "주요 메뉴" }).getByRole("button", { name: "주변 매장" }).click();
  await page.getByRole("button", { name: "가격 기록", exact: true }).click();
  await page.locator(".store-row").first().click();
  await page.getByRole("button", { name: "가격·재고 직접 확인" }).click();
  const reopened = page.getByRole("dialog", { name: "매장 정보 직접 확인" });
  await expect(reopened.getByText(/이전 기록.*1,234원/)).toBeVisible();
  await expect(reopened.getByLabel("확인한 판매가")).toHaveValue("");
  await expect(reopened.getByLabel("재고 상태")).toHaveValue("unknown");
  await reopened.getByLabel("확인한 판매가").fill("1300");
  await reopened.getByRole("button", { name: "확인 정보 저장" }).click();
  const updated = await page.evaluate(() => JSON.parse(localStorage.getItem("aljja-local-checks-v1") || "[]"));
  expect(Object.values(updated[0].items)[0]).toMatchObject({ price: 1300, availability: "unknown" });
});


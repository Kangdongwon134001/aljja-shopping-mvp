import { expect, test } from "@playwright/test";

test("an uncovered GPS location explains the area and can return to the example", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "geolocation", { configurable: true, value: {
      getCurrentPosition: (success: PositionCallback) =>
        success({ coords: { latitude: 35.1, longitude: 129 } } as GeolocationPosition),
    } });
  });
  await page.goto("/");
  await expect(page.getByRole("status").filter({ hasText: /가격을 연결한 매장이 없어요/ })).toBeVisible();
  await page.getByRole("button", { name: "예시 위치로 보기" }).click();
  await expect(page.locator(".coverage-note")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /경로·위치 설정/ })).toContainText("예시 위치");
});

test("mobile requests a device fix once and uses it as the origin", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    const state = window as unknown as { gpsCalls: number; gpsAccuracy?: boolean };
    state.gpsCalls = 0;
    Object.defineProperty(navigator, "geolocation", { configurable: true, value: {
      getCurrentPosition: (success: PositionCallback, _error: PositionErrorCallback, options: PositionOptions) => {
        state.gpsCalls++;
        state.gpsAccuracy = options.enableHighAccuracy;
        success({ coords: { latitude: 37.441234, longitude: 126.812345 } } as GeolocationPosition);
      },
    } });
  });
  await page.goto("/");
  await expect(page.getByRole("status").filter({ hasText: "기기 위치를 기준으로 주변 매장을 찾아요." })).toBeVisible();
  await expect(page.getByRole("button", { name: /경로·위치 설정/ })).toContainText("현재 위치");
  expect(await page.evaluate(() => (window as unknown as { gpsCalls: number }).gpsCalls)).toBe(1);
  expect(await page.evaluate(() => (window as unknown as { gpsAccuracy: boolean }).gpsAccuracy)).toBe(true);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain("37.441234");
});

test("denied GPS offers an address and can be retried", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    let calls = 0;
    Object.defineProperty(navigator, "geolocation", { configurable: true, value: {
      getCurrentPosition: (success: PositionCallback, fail: PositionErrorCallback) => {
        if (++calls === 1) fail({ code: 1 } as GeolocationPositionError);
        else success({ coords: { latitude: 37.44, longitude: 126.81 } } as GeolocationPosition);
      },
    } });
  });
  await page.goto("/");
  await expect(page.getByRole("status").filter({ hasText: /위치 권한이 꺼져 있어요/ })).toBeVisible();
  await page.getByRole("button", { name: "주소 선택" }).click();
  await expect(page.getByRole("dialog", { name: "기준 위치 설정" })).toBeVisible();
  await page.getByRole("button", { name: "닫기" }).click();
  await page.getByRole("button", { name: "GPS 다시 시도" }).click();
  await expect(page.getByRole("status").filter({ hasText: "기기 위치를 기준으로 주변 매장을 찾아요." })).toBeVisible();
});

test("a late GPS response does not replace a manually selected origin", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    const state = window as unknown as { finishGps: () => void };
    Object.defineProperty(navigator, "geolocation", { configurable: true, value: {
      getCurrentPosition: (success: PositionCallback) => {
        state.finishGps = () => success({ coords: { latitude: 35.1, longitude: 129 } } as GeolocationPosition);
      },
    } });
  });
  await page.goto("/");
  await expect(page.getByRole("status").filter({ hasText: /기기 위치를 찾고 있어요/ })).toBeVisible();
  await page.getByRole("button", { name: /경로·위치 설정/ }).click();
  await page.getByRole("button", { name: "위치 변경" }).click();
  const dialog = page.getByRole("dialog", { name: "기준 위치 설정" });
  const preset = dialog.locator(".preset-list button").first();
  const chosen = await preset.locator("small").innerText();
  await preset.click();
  await page.evaluate(() => (window as unknown as { finishGps: () => void }).finishGps());
  await expect(page.getByRole("status").filter({ hasText: "직접 선택한 위치를 사용 중이에요." })).toBeVisible();
  await expect(page.locator(".location-value strong").first()).toContainText(chosen.replace(" 매장 위치", ""));
});

test("desktop does not request location until the user asks", async ({ page }) => {
  await page.addInitScript(() => {
    const state = window as unknown as { gpsCalls: number };
    state.gpsCalls = 0;
    Object.defineProperty(navigator, "geolocation", { configurable: true, value: {
      getCurrentPosition: (success: PositionCallback) => {
        state.gpsCalls++;
        success({ coords: { latitude: 37.44, longitude: 126.81 } } as GeolocationPosition);
      },
    } });
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "알짜", exact: true })).toBeVisible();
  await expect(page.locator(".page-brand").getByText("알고 하는 진짜들의 모임")).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { gpsCalls: number }).gpsCalls)).toBe(0);
  await page.getByRole("button", { name: "위치 변경" }).click();
  await page.getByRole("button", { name: "현재 위치 사용" }).click();
  await expect(page.getByRole("status").filter({ hasText: "기기 위치를 기준으로 주변 매장을 찾아요." })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { gpsCalls: number }).gpsCalls)).toBe(1);
});

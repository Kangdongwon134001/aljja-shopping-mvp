import { expect, test } from "@playwright/test";

test("desktop location settings remain visible after GPS is granted", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const change = page.getByRole("button", { name: "위치 변경" });
  await expect(change).toBeVisible();
  await change.click();
  await expect(page.getByRole("dialog", { name: "기준 위치 설정" })).toBeVisible();
});

test("denied GPS offers manual location selection", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "geolocation", { configurable: true, value: {
      getCurrentPosition: (_ok: PositionCallback, fail: PositionErrorCallback) => fail({ code: 1 } as GeolocationPositionError),
    } });
  });
  await page.goto("/");
  await expect(page.getByRole("status")).toContainText("위치 권한이 꺼져 있어요");
  await page.getByRole("button", { name: "주소·지도에서 선택" }).click();
  const dialog = page.getByRole("dialog", { name: "기준 위치 설정" });
  await dialog.locator(".preset-list button").first().click();
  await expect(page.getByRole("heading", { name: "장보기 계획", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "위치 변경" }).click();
  await expect(page.getByRole("dialog", { name: "기준 위치 설정" })).toBeVisible();
});

test("mobile obtains GPS and never stores precise coordinates", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    const state = window as unknown as { calls: number };
    state.calls = 0;
    Object.defineProperty(navigator, "geolocation", { configurable: true, value: {
      getCurrentPosition: (ok: PositionCallback) => {
        state.calls++;
        ok({ coords: { latitude: 35.123456, longitude: 129.123456 } } as GeolocationPosition);
      },
    } });
  });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "위치 변경" })).toContainText("현재 위치");
  await expect(page.locator(".coverage-note")).toContainText("최근 확인 가격이 없어요");
  expect(await page.evaluate(() => (window as unknown as { calls: number }).calls)).toBe(1);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain("35.123456");
});

test("a late GPS response cannot replace a manually selected location", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    const state = window as unknown as { finishGps: () => void };
    Object.defineProperty(navigator, "geolocation", { configurable: true, value: {
      getCurrentPosition: (ok: PositionCallback) => {
        state.finishGps = () => ok({ coords: { latitude: 35.1, longitude: 129 } } as GeolocationPosition);
      },
    } });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "주소·지도에서 선택" }).click();
  await page.getByRole("dialog").locator(".preset-list button").first().click();
  await expect(page.getByRole("heading", { name: "장보기 계획", exact: true })).toBeVisible();
  await page.evaluate(() => (window as unknown as { finishGps: () => void }).finishGps());
  await expect(page.getByRole("button", { name: "위치 변경" })).not.toContainText("현재 위치");
});

test("desktop waits for a location choice when permission has not been granted", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "permissions", { configurable: true, value: {
      query: () => Promise.resolve({ state: "prompt" }),
    } });
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "장보기 위치를 설정해 주세요" })).toBeVisible();
  await page.getByRole("button", { name: "현재 위치 사용" }).click();
  await expect(page.getByRole("heading", { name: "장보기 계획", exact: true })).toBeVisible();
});

test("a map selection sets the actual chosen location", async ({ page }) => {
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aX8AAAAASUVORK5CYII=", "base64");
  await page.route("https://tile.openstreetmap.org/**", route => route.fulfill({ contentType: "image/png", body: png }));
  await page.goto("/");
  await page.getByRole("button", { name: "위치 변경" }).click();
  const dialog = page.getByRole("dialog", { name: "기준 위치 설정" });
  await dialog.getByRole("button", { name: "지도에서 위치 선택" }).click();
  await expect(dialog.getByRole("button", { name: "이 위치로 설정" })).toBeEnabled();
  await dialog.getByRole("button", { name: "이 위치로 설정" }).click();
  await expect(page.getByRole("button", { name: "위치 변경" })).toContainText("지도에서 선택한 위치");
});

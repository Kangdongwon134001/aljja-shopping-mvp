import { expect, test } from "@playwright/test";

test("downloads optional data only on request and works offline", async ({ page, context }) => {
  await page.goto("/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise<void>(resolve => navigator.serviceWorker.addEventListener("controllerchange", () => resolve(), { once: true }));
    }
  });
  const hasRoads = () => page.evaluate(async () => {
    const keys = await caches.keys();
    const cache = await caches.open(keys.find(key => key.startsWith("aljja-"))!);
    return Boolean(await cache.match(new URL("./data/roads.json", location.href).href));
  });
  expect(await hasRoads()).toBe(false);
  const hasPlaces = () => page.evaluate(async () => {
    const key = (await caches.keys()).find(name => name.startsWith("aljja-"))!;
    return Boolean(await (await caches.open(key)).match(new URL("./data/places.json", location.href).href));
  });
  expect(await hasPlaces()).toBe(false);
  await page.getByRole("button", { name: "이동 설정" }).first().click();
  await page.getByRole("button", { name: "오프라인 자료 저장" }).click();
  await expect(page.getByRole("status").getByText("오프라인 자료 저장을 마쳤어요.")).toBeVisible({ timeout: 100_000 });
  expect(await hasRoads()).toBe(true);
  expect(await hasPlaces()).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText("알고 하는 진짜들의 모임").first()).toBeVisible();
  await expect(page.locator(".overview-streets path").first()).toBeAttached();
  const response = await page.evaluate(async () => {
    const result = await fetch("./data/roads.json");
    return { ok: result.ok, length: (await result.text()).length };
  });
  expect(response.ok).toBe(true);
  expect(response.length).toBeGreaterThan(1_000_000);
});

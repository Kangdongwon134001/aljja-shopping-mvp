import { describe, expect, it } from "vitest";
import { effectiveCatalog, fresh, hoursStatus, stockFresh, upsertCheck, type StoreCheck } from "./local-checks";
import { usablePrice } from "./domain";
import type { Catalog, Place } from "./types";

const now = Date.parse("2026-12-17T22:00:00+09:00");
const store = { id: "survey", name: "조사점", shortName: "조사점", sourceName: "조사점", address: "주소",
  lat: 37.4, lng: 126.8, locationSource: "https://example.com", locationSourceName: "자료", locationAsOf: "2026-01" };
const catalog: Catalog = { schemaVersion: 1, source: { name: "조사", url: "https://example.com", sha256: "" },
  observedDate: "2026-11-20", generatedAt: "2026-12-17", stores: [store], products: [{ id: "milk", name: "우유",
    maker: "제조사", category: "", prices: { survey: { price: 1000, comparable: true, date: "2026-11-20", sale: "", onePlusOne: "" } } }] };
const place: Place = { id: "local", name: "동네마트", address: "주소2", lat: 37.41, lng: 126.8, category: "슈퍼마켓" };
const check: StoreCheck = { storeId: "local", items: { milk: { price: 900, availability: "available", checkedAt: now } }, hours: null };

describe("local checks", () => {
  it("adds a location-only store with a fresh, explicitly sourced price", () => {
    const result = effectiveCatalog(catalog, [place], "https://example.com", "2026-09", [check], now, false);
    expect(result.stores.map(s => s.id)).toEqual(["survey", "local"]);
    expect(usablePrice(result.products[0], "local")).toBe(900);
    expect(result.products[0].prices.local).toMatchObject({ source: "local", availability: "available" });
    expect(catalog.products[0].prices.local).toBeUndefined();
  });
  it("excludes out-of-stock and closed stores from comparison", () => {
    const out: StoreCheck = { ...check, storeId: "survey", items: { milk: { price: null, availability: "out", checkedAt: now } } };
    const result = effectiveCatalog(catalog, [], "", "", [out], now, false);
    expect(usablePrice(result.products[0], "survey")).toBeNull();
    const closed = { ...out, items: {}, hours: { opens: "09:00", closes: "18:00", allDay: false, checkedAt: now } };
    expect(usablePrice(effectiveCatalog(catalog, [], "", "", [closed], now, false).products[0], "survey")).toBeNull();
  });
  it("expires local records and requires confirmed stock when requested", () => {
    const later = now + 24 * 60 * 60 * 1000;
    expect(fresh(now, later)).toBe(false);
    const expired = effectiveCatalog(catalog, [place], "", "", [check], later, false);
    expect(expired.stores).toHaveLength(1);
    expect(usablePrice(expired.products[0], "survey")).toBe(1000);
    const strict = effectiveCatalog(catalog, [place], "", "", [check], now, true);
    expect(usablePrice(strict.products[0], "survey")).toBeNull();
    expect(usablePrice(strict.products[0], "local")).toBe(900);
  });

  it("expires stock confirmation before the locally checked price", () => {
    const later = now + 15 * 60 * 1000;
    expect(stockFresh(now, later)).toBe(false);
    const normal = effectiveCatalog(catalog, [place], "", "", [check], later, false);
    expect(normal.products[0].prices.local).toMatchObject({ price: 900, availability: "unknown" });
    const strict = effectiveCatalog(catalog, [place], "", "", [check], later, true);
    expect(usablePrice(strict.products[0], "local")).toBeNull();
  });
  it("handles overnight hours and treats old hours as unknown", () => {
    const hours = { opens: "20:00", closes: "02:00", allDay: false, checkedAt: now };
    expect(hoursStatus(hours, now)).toBe("open");
    expect(hoursStatus(hours, now + 3 * 60 * 60 * 1000)).toBe("open");
    expect(hoursStatus(hours, now + 5 * 60 * 60 * 1000)).toBe("unknown");
    expect(hoursStatus(hours, now + 24 * 60 * 60 * 1000)).toBe("unknown");
  });
  it("uses Korean store hours even when the device timezone differs", () => {
    const hours = { opens: "09:00", closes: "18:00", allDay: false,
      checkedAt: Date.parse("2026-12-20T00:30:00Z") };
    expect(hoursStatus(hours, Date.parse("2026-12-20T00:30:00Z"))).toBe("open");
    expect(hoursStatus(hours, Date.parse("2026-12-20T09:00:00Z"))).toBe("closed");
  });
  it("updates an existing store without discarding other products", () => {
    const result = upsertCheck([check], "local", "rice", { price: 2000, availability: "unknown", checkedAt: now }, null);
    expect(result[0].items).toHaveProperty("milk");
    expect(result[0].items).toHaveProperty("rice");
  });
});

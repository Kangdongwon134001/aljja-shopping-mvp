import { describe, expect, it } from "vitest";
import { usablePrice } from "./domain";
import { effectiveCatalog } from "./local-checks";
import { applyPartnerFeed, parsePartnerSnapshot, PARTNER_PRICE_TTL, PARTNER_STOCK_TTL,
  type PartnerRecord, type PartnerSnapshot } from "./partner-feed";
import type { Catalog, Place } from "./types";

const now = Date.parse("2026-12-18T12:00:00Z");
const stamp = new Date(now).toISOString();
const store = { id: "s1", name: "매장", shortName: "매장", sourceName: "매장", address: "주소",
  lat: 37.4, lng: 126.8, locationSource: "https://example.com", locationSourceName: "자료", locationAsOf: "2026-01" };
const catalog: Catalog = { schemaVersion: 1, source: { name: "조사", url: "https://example.com", sha256: "" },
  observedDate: "2026-11-20", generatedAt: "2026-12-18", stores: [store], products: [{ id: "p1", name: "우유",
    maker: "제조사", category: "유제품", prices: { s1: { price: 1000, date: "2026-11-20", sale: "", onePlusOne: "", comparable: true } } }] };
const place: Place = { id: "s2", name: "동네마트", address: "주소2", lat: 37.41, lng: 126.8, category: "슈퍼마켓" };
const record: PartnerRecord = { storeId: "s1", productId: "p1", sourceName: "시험 매장", priceKRW: 900,
  priceObservedAt: stamp, stockStatus: "available", stockObservedAt: stamp };
const feed = (...records: PartnerRecord[]): PartnerSnapshot => ({ schemaVersion: 1, generatedAt: stamp, records });
const apply = (records: PartnerRecord[], at = now) => applyPartnerFeed(catalog, [place], "https://example.com", "2026-09", feed(...records), at);

describe("partner feed", () => {
  it("validates shape, unique pairs, timestamps and amounts", () => {
    expect(parsePartnerSnapshot(feed(record)).records).toHaveLength(1);
    for (const invalid of [feed(record, record), feed({ ...record, priceKRW: -1 }),
      feed({ ...record, stockObservedAt: "2026-12-18" }), feed({ ...record, priceObservedAt: null })]) {
      expect(() => parsePartnerSnapshot(invalid)).toThrow();
    }
  });
  it("uses fresh partner prices and stock in strict comparisons", () => {
    const result = apply([record]);
    expect(result.products[0].prices.s1).toMatchObject({ price: 900, source: "partner", availability: "available" });
    const strict = effectiveCatalog(result, [], "", "", [], now, true);
    expect(usablePrice(strict.products[0], "s1")).toBe(900);
    expect(catalog.products[0].prices.s1.price).toBe(1000);
  });
  it("expires price and stock independently at the boundary", () => {
    const later = now + PARTNER_STOCK_TTL;
    const result = apply([record], later);
    expect(result.products[0].prices.s1).toMatchObject({ price: 900, availability: "unknown" });
    expect(usablePrice(effectiveCatalog(result, [], "", "", [], later, true).products[0], "s1")).toBeNull();
    expect(apply([record], now + PARTNER_PRICE_TTL).products[0].prices.s1.source).toBeUndefined();
  });
  it("excludes out-of-stock or retracted prices even when historical prices are opted into", () => {
    const out = apply([{ ...record, priceKRW: null, priceObservedAt: null, stockStatus: "out" }]);
    const retract = apply([{ ...record, priceKRW: null, stockStatus: "unknown", stockObservedAt: null }]);
    expect(usablePrice(out.products[0], "s1")).toBeNull();
    expect(usablePrice(retract.products[0], "s1")).toBeNull();
    const localUnknown = [{ storeId: "s1", items: { p1: { price: 800, availability: "unknown" as const, checkedAt: now } }, hours: null }];
    expect(usablePrice(effectiveCatalog(out, [], "", "", localUnknown, now, false).products[0], "s1")).toBeNull();
  });
  it("adds location-only stores only for fresh mapped prices", () => {
    const added = apply([{ ...record, storeId: "s2" }]);
    expect(added.stores.map(s => s.id)).toEqual(["s1", "s2"]);
    expect(usablePrice(added.products[0], "s2")).toBe(900);
    expect(apply([{ ...record, storeId: "s2", priceKRW: null, priceObservedAt: null }]).stores).toHaveLength(1);
    expect(apply([{ ...record, storeId: "missing" }, { ...record, productId: "missing" }]).stores).toHaveLength(1);
  });
  it("rejects future observations and respects a fresh direct confirmation", () => {
    expect(apply([{ ...record, priceObservedAt: new Date(now + 1000).toISOString(), stockObservedAt: null }]).products[0].prices.s1.price).toBe(1000);
    const local = [{ storeId: "s1", items: { p1: { price: 800, availability: "available" as const, checkedAt: now } }, hours: null }];
    expect(effectiveCatalog(apply([record]), [], "", "", local, now, true).products[0].prices.s1)
      .toMatchObject({ price: 800, source: "local" });
  });
});

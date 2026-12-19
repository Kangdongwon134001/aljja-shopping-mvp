import { describe, expect, it } from "vitest";
import { productFamily, searchNearbyOptions, storeEvidence } from "./nearby-alternatives";
import { applySurveyPolicy } from "./survey-policy";
import type { StoreCheck } from "./local-checks";
import type { Catalog, Product, Store } from "./types";

const now = Date.parse("2026-12-19T12:00:00Z"), stamp = new Date(now).toISOString();
const origin = { lat: 37.44, lng: 126.8 };
const store = (id: string, lat: number): Store => ({ id, name: id, shortName: id, sourceName: id, address: id,
  lat, lng: origin.lng, locationSource: "https://example.com", locationSourceName: "시험", locationAsOf: "2026-12" });
const stores = [store("chosen", 37.44), store("near", 37.455), store("far", 37.495), store("outside", 37.8)];
const price = (amount: number, availability: "available" | "unknown" | "out" = "unknown") => ({
  price: amount, date: stamp, sale: "", onePlusOne: "", comparable: availability !== "out", source: "partner" as const,
  availability, stockObservedAt: stamp, sourceName: "시험 자료" });
const milk: Product = { id: "milk", name: "매일우유 오리지널(900ml)", maker: "매일", category: "유제품",
  prices: { chosen: price(2000), far: price(2200, "available"), outside: price(1000, "available") } };
const alt: Product = { id: "alt", name: "서울우유 흰우유(1L)", maker: "서울", category: "유제품", prices: { near: price(1900, "available") } };
const catalog: Catalog = { schemaVersion: 1, source: { name: "시험", url: "https://example.com", sha256: "" },
  observedDate: "2026-12-19", generatedAt: stamp, stores, products: [milk, alt] };
const out: StoreCheck[] = [{ storeId: "chosen", items: { milk: { price: null, availability: "out", checkedAt: now } }, hours: null }];

describe("nearby alternatives", () => {
  it("matches recognized product types without treating broad categories as equivalent", () => {
    expect(productFamily(milk)).toBe("우유");
    expect(productFamily({ name: "서울우유 무염버터(450g)" })).toBe("버터");
    expect(productFamily({ name: "우유식빵(330g)" })).toBe("식빵");
    expect(productFamily({ name: "버터롤(6개)" })).toBeNull();
    expect(productFamily({ name: "두유(190ml)" })).toBe("두유");
    expect(productFamily({ name: "정체불명 상품" })).toBeNull();
  });
  it("expands until a recently confirmed exact item is found and ranks a nearby substitute separately", () => {
    const result = searchNearbyOptions(milk, catalog, origin, out, now, "chosen");
    expect(result.current?.stock).toBe("out");
    expect(result.searchedRadii).toEqual([1, 3, 5, 10]);
    expect(result.exact.map(x => x.store.id)).toEqual(["far"]);
    expect(result.substitutes[0]).toMatchObject({ product: { id: "alt" }, store: { id: "near" }, radius: 3 });
    expect(result.exact[0].distance).toBeGreaterThan(5);
  });
  it("stops when the selected store has fresh confirmed stock", () => {
    const result = searchNearbyOptions(milk, catalog, origin, [], now, "far");
    expect(result.current?.stock).toBe("available");
    expect(result.searchedRadii).toEqual([]);
  });
  it("does not claim stock for price-only or expired checks", () => {
    const old = [{ ...out[0], items: { milk: { price: 2000, availability: "available" as const, checkedAt: now - 16 * 60_000 } } }];
    expect(storeEvidence(milk, "chosen", old, now).stock).toBe("unknown");
    expect(storeEvidence(milk, "near", [], now)).toMatchObject({ stock: "unknown", price: null });
  });
  it("excludes closed, out-of-range and historical prices unless explicitly opted in", () => {
    const old: Product = { ...milk, prices: { near: { price: 1900, date: "2026-11-20", sale: "", onePlusOne: "", comparable: true } } };
    const oldCatalog = { ...catalog, products: [old] };
    const filtered = applySurveyPolicy(oldCatalog, now, false);
    expect(searchNearbyOptions(old, filtered, origin, [], now).exact).toHaveLength(0);
    const allowed = applySurveyPolicy(oldCatalog, now, true);
    expect(searchNearbyOptions(old, allowed, origin, [], now).exact[0].evidence.kind).toBe("historical");
    const closed: StoreCheck[] = [{ storeId: "near", items: {}, hours: { opens: "09:00", closes: "10:00", allDay: false, checkedAt: now } }];
    expect(searchNearbyOptions(old, allowed, origin, closed, now).exact).toHaveLength(0);
  });
  it("offers clearly unlocated product suggestions when no price is available", () => {
    const empty = { ...catalog, products: [{ ...milk, prices: {} }, { ...alt, prices: {} }] };
    const result = searchNearbyOptions(empty.products[0], empty, origin, [], now);
    expect(result.searchedRadii).toEqual([1, 3, 5, 10, 20, 30]);
    expect(result.substitutes).toHaveLength(0);
    expect(result.suggestedProducts.map(p => p.id)).toEqual(["alt"]);
  });
  it("separates old survey leads from current prices and excludes known out-of-stock stores", () => {
    const old: Product = { ...milk, prices: { near: { price: 1900, date: "2026-11-20", sale: "", onePlusOne: "", comparable: true } } };
    const raw = { ...catalog, products: [old] };
    const current = applySurveyPolicy(raw, now, false);
    const result = searchNearbyOptions(current.products[0], current, origin, [], now, "chosen", raw);
    expect(result.exact).toHaveLength(0);
    expect(result.historicalLeads[0]).toMatchObject({ store: { id: "near" }, exact: true, observedAt: "2026-11-20" });
    const checkedOut: StoreCheck[] = [{ storeId: "near", items: { milk: { price: null, availability: "out", checkedAt: now } }, hours: null }];
    expect(searchNearbyOptions(current.products[0], current, origin, checkedOut, now, "chosen", raw).historicalLeads).toHaveLength(0);
    expect(searchNearbyOptions(current.products[0], current, origin, [], now, "chosen").historicalLeads).toHaveLength(0);
  });
});

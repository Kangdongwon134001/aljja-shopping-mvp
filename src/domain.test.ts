import { describe, expect, it } from "vitest";
import { calculatePlans, comparePurchasePlans, corridorDistanceKm, missingProducts, nearbyPlaces, nearbyStores, usablePrice, validateItems, withRoutePath } from "./domain";
import type { Catalog, Plan, Product, RouteMatrix, Store, TravelSettings } from "./types";

const stores = [{ id: "a", lat: 37.4, lng: 126.8 }, { id: "b", lat: 37.41, lng: 126.8 }] as Store[];
const record = (price: number, comparable = true) => ({ price, comparable, date: "2026-01-01", sale: "", onePlusOne: "" });
const products: Product[] = [
  { id: "milk", name: "우유", maker: "A", category: "", prices: { a: record(100), b: record(500) } },
  { id: "rice", name: "쌀", maker: "B", category: "", prices: { a: record(500), b: record(100) } },
];
const catalog = { products, stores } as Catalog;
const items = [{ productId: "milk", quantity: 1 }, { productId: "rice", quantity: 1 }];
const segment = (meters: number) => ({ meters, path: [[37.4, 126.8], [37.41, 126.8]] as [number, number][], snapMeters: 0 });
const routes: RouteMatrix = {
  "origin|a": segment(1000), "a|origin": segment(1000),
  "origin|b": segment(2000), "b|origin": segment(2000),
  "a|b": segment(1000), "b|a": segment(1000),
};
const car: TravelSettings = { mode: "car", fuelPrice: 1000, efficiency: 10, fuelSource: "custom" };
const option = (ids: string[], totalCost: number | null): Plan => ({
  id: ids.join("+"), storeIds: ids, visitOrder: ids, assignments: [], goodsCost: totalCost ?? 100,
  routeMeters: null, travelCost: null, stopCost: 0, totalCost, routePath: [], snapMeters: 0,
  tripEnd: "origin", baselineMeters: 0, extraMeters: null,
});

describe("purchase planning", () => {
  it("recommends splitting only when the full cost is lower", () => {
    const single = option(["a"], 1000);
    expect(comparePurchasePlans([option(["a", "b"], 900), single])).toMatchObject({
      reason: "cheaper", splitSavings: 100, allowSplit: true, recommended: { id: "a+b" },
    });
    expect(comparePurchasePlans([option(["a", "b"], 1000), single])).toMatchObject({
      reason: "equal", splitSavings: 0, allowSplit: false, recommended: { id: "a" },
    });
    expect(comparePurchasePlans([option(["a", "b"], 1100), single])).toMatchObject({
      reason: "costlier", splitSavings: -100, allowSplit: false, recommended: { id: "a" },
    });
  });
  it("does not recommend splitting when travel cost is unknown", () => {
    expect(comparePurchasePlans([option(["a"], 1000), option(["a", "b"], null)])).toMatchObject({
      reason: "unknown", splitSavings: null, allowSplit: false, recommended: { id: "a" },
    });
  });
  it("allows multiple stores when no single store covers the basket", () => {
    expect(comparePurchasePlans([option(["a", "b"], 900)])).toMatchObject({
      reason: "no-single", allowSplit: true, recommended: null,
    });
    expect(comparePurchasePlans([])).toMatchObject({ reason: "empty", recommended: null, allowSplit: false });
  });
  it("compares single and split purchases with the round-trip fuel cost", () => {
    const plans = calculatePlans(items, catalog, stores, routes, car);
    expect(plans[0]).toMatchObject({ goodsCost: 200, travelCost: 400, totalCost: 600 });
    expect(plans.find(p => p.id === "a")).toMatchObject({ goodsCost: 600, travelCost: 200, totalCost: 800 });
    expect(plans[0].assignments).toHaveLength(2);
  });
  it("can prefer one store when fuel is expensive", () => {
    const plans = calculatePlans(items, catalog, stores, routes, { ...car, fuelPrice: 5000 });
    expect(plans[0].id).toBe("a");
  });
  it("includes optional extra stop time and changes the recommendation", () => {
    const plans = calculatePlans(items, catalog, stores, routes, { ...car, stopMinutes: 5, hourlyTimeValue: 10000 });
    expect(plans[0].id).toBe("a");
    expect(plans.find(p => p.id === "a+b")).toMatchObject({ goodsCost: 200, travelCost: 400, stopCost: 833, totalCost: 1433 });
    expect(comparePurchasePlans(plans).reason).toBe("costlier");
  });
  it("applies quantities and excludes travel cost for walking", () => {
    const plans = calculatePlans([{ productId: "milk", quantity: 3 }], catalog, stores, routes, { ...car, mode: "foot" });
    expect(plans[0]).toMatchObject({ goodsCost: 300, travelCost: 0, totalCost: 300 });
  });
  it("does not treat missing routes as free", () => {
    const plans = calculatePlans(items, catalog, stores, null, car);
    expect(plans.every(p => p.travelCost === null && p.totalCost === null)).toBe(true);
  });
  it("excludes sale prices and detects incomplete baskets", () => {
    const unavailable = { ...products[0], prices: { a: record(10, false) } };
    const incomplete = { ...catalog, products: [unavailable, products[1]] };
    expect(usablePrice(unavailable, "a")).toBeNull();
    expect(calculatePlans(items, incomplete, stores, routes, car)).toEqual([]);
    expect(missingProducts(items, incomplete, stores).map(p => p.id)).toEqual(["milk"]);
  });
  it("rejects invalid quantities and duplicate persisted items", () => {
    expect(calculatePlans([{ productId: "milk", quantity: -1 }], catalog, stores, routes, car)).toEqual([]);
    expect(validateItems([{ productId: "milk", quantity: 2 }, { productId: "milk", quantity: 1 }, { productId: "x", quantity: 1 }], catalog))
      .toEqual([{ productId: "milk", quantity: 2 }]);
  });
  it("filters stores by the requested radius", () => {
    expect(nearbyStores(stores, stores[0], 1).map(s => s.id)).toEqual(["a"]);
    expect(nearbyStores(stores, stores[0], 2)).toHaveLength(2);
  });
  it("plans with more than eight candidate stores", () => {
    const extra = Array.from({ length: 10 }, (_, i) => ({ ...stores[0], id: "extra-" + i }));
    expect(calculatePlans(items, catalog, [...stores, ...extra], routes, car)[0].totalCost).toBe(600);
  });
  it("builds only the selected route path", () => {
    const plan = calculatePlans(items, catalog, stores, routes, car)[0];
    expect(plan.routePath).toEqual([]);
    expect(withRoutePath(plan, routes)?.routePath.length).toBeGreaterThan(0);
  });
  it("sorts location-only places within the requested radius", () => {
    const places = stores.map(s => ({ ...s, name: s.id, address: "", category: "슈퍼마켓" }));
    expect(nearbyPlaces(places, stores[0], 2).map(p => p.id)).toEqual(["a", "b"]);
    expect(nearbyPlaces(places, stores[0], 1).map(p => p.id)).toEqual(["a"]);
  });
  it("charges only the detour beyond the direct commute", () => {
    const commute: RouteMatrix = { ...routes,
      "origin|destination": segment(5000), "a|destination": segment(4500), "b|destination": segment(4000) };
    const plans = calculatePlans(items, catalog, stores, commute, car, "destination");
    const one = plans.find(p => p.id === "a")!;
    expect(one).toMatchObject({ routeMeters: 5500, baselineMeters: 5000, extraMeters: 500, travelCost: 50, totalCost: 650 });
    expect(withRoutePath(one, commute)?.routePath.length).toBeGreaterThan(0);
  });
  it("does not invent a commute detour when the direct route is unavailable", () => {
    const commute: RouteMatrix = { ...routes, "a|destination": segment(4500) };
    expect(calculatePlans([items[0]], catalog, [stores[0]], commute, car, "destination")[0])
      .toMatchObject({ routeMeters: 5500, baselineMeters: null, extraMeters: null, travelCost: null, totalCost: null });
  });
  it("selects candidates near the straight commute corridor", () => {
    const start = { lat: 37.4, lng: 126.8 }, end = { lat: 37.5, lng: 126.8 };
    expect(corridorDistanceKm({ lat: 37.45, lng: 126.8 }, start, end)).toBeLessThan(0.01);
    expect(nearbyStores(stores, start, 0.1, end)).toHaveLength(2);
    expect(corridorDistanceKm({ lat: 37.6, lng: 126.8 }, start, end)).toBeGreaterThan(10);
  });
});


import { describe, expect, it } from "vitest";
import { costDecision, purchaseChecks, travelBudgetDistance } from "./decision-brief";
import { comparePurchasePlans } from "./domain";
import type { Catalog, Plan, TravelSettings } from "./types";

const car: TravelSettings = { mode: "car", fuelPrice: 1600, efficiency: 10, fuelSource: "custom" };
function plan(ids: string[], goods: number, travel: number | null, stopCost = 0, meters: number | null = null): Plan {
  return { id: ids.join("+"), storeIds: ids, visitOrder: ids, assignments: [], goodsCost: goods,
    routeMeters: meters, travelCost: travel, stopCost, totalCost: travel === null ? null : goods + travel + stopCost,
    routePath: [], snapMeters: 0, tripEnd: "origin", baselineMeters: 0, extraMeters: meters };
}

describe("purchase decision explanation", () => {
  it("reconciles goods, travel, stop time and the final difference", () => {
    const comparison = comparePurchasePlans([plan(["a"], 20000, 1000, 0, 5000), plan(["a", "b"], 17000, 1800, 500, 11250)]);
    expect(costDecision(comparison)).toEqual({ goodsSaving: 3000, extraTravelCost: 800, extraStopCost: 500,
      netSaving: 1700, travelBudget: 2500, extraDistanceKm: 6.25 });
    expect(travelBudgetDistance(costDecision(comparison)!, car)).toBe(15.625);
  });
  it("keeps negative differences when a split costs more", () => {
    const result = costDecision(comparePurchasePlans([plan(["a"], 1000, 100), plan(["a", "b"], 900, 400)]));
    expect(result).toMatchObject({ goodsSaving: 100, extraTravelCost: 300, netSaving: -200, travelBudget: 100 });
  });
  it("does not invent a comparison when a route or a complete single plan is missing", () => {
    expect(costDecision(comparePurchasePlans([plan(["a"], 100, null), plan(["a", "b"], 80, 10)]))).toBeNull();
    expect(costDecision(comparePurchasePlans([plan(["a", "b"], 80, 10)]))).toBeNull();
    expect(costDecision(comparePurchasePlans([]))).toBeNull();
  });
  it("only calculates a fuel distance budget for valid driving settings", () => {
    const result = costDecision(comparePurchasePlans([plan(["a"], 1000, 100), plan(["a", "b"], 900, 100)]))!;
    expect(travelBudgetDistance(result, { ...car, mode: "foot" })).toBeNull();
    expect(travelBudgetDistance(result, { ...car, efficiency: 0 })).toBeNull();
    expect(travelBudgetDistance(result, { ...car, fuelPrice: NaN })).toBeNull();
    expect(travelBudgetDistance({ ...result, travelBudget: 0 }, car)).toBeNull();
  });
});

describe("purchase evidence", () => {
  const now = Date.parse("2026-12-06T12:00:00+09:00");
  const catalog: Catalog = {
    schemaVersion: 1, source: { name: "시험", url: "https://example.com", sha256: "test" },
    observedDate: "2026-12-06", generatedAt: "2026-12-06T00:00:00Z",
    stores: [{ id: "a", name: "A마트", shortName: "A마트", address: "시험", lat: 37.4, lng: 126.8,
      locationSource: "https://example.com", locationSourceName: "시험", locationAsOf: "2026-12-06", sourceName: "시험" }],
    products: [
      { id: "old", name: "쌀", maker: "", category: "", prices: { a: { price: 100, date: "2026-11-01", comparable: true, sale: "", onePlusOne: "" } } },
      { id: "local", name: "우유", maker: "", category: "", prices: { a: { price: 200, date: "2026-12-06T01:00:00Z", source: "local", comparable: true, sale: "", onePlusOne: "" } } },
      { id: "mock", name: "달걀", maker: "", category: "", prices: { a: { price: 300, date: "2026-12-06", source: "simulation", comparable: true, sale: "", onePlusOne: "" } } },
    ],
  };
  const selected = { ...plan(["a"], 600, 0), assignments: [
    { productId: "old", storeId: "a", quantity: 1, unitPrice: 100 },
    { productId: "local", storeId: "a", quantity: 2, unitPrice: 200, availability: "available" as const },
    { productId: "mock", storeId: "a", quantity: 1, unitPrice: 300, availability: "available" as const },
  ] };
  it("separates old survey prices, confirmed stock and simulated stock", () => {
    expect(purchaseChecks(selected, catalog, now)).toMatchObject([
      { productName: "쌀", storeName: "A마트", historical: true, stock: "unknown" },
      { productName: "우유", quantity: 2, historical: false, stock: "confirmed" },
      { productName: "달걀", historical: false, stock: "simulation" },
    ]);
  });
  it("leaves missing evidence unknown", () => {
    const result = purchaseChecks({ ...selected, assignments: [
      { productId: "missing", storeId: "b", quantity: 1, unitPrice: 100 },
    ] }, catalog, now);
    expect(result[0]).toMatchObject({ productName: "missing", storeName: "b", priceDate: null, stock: "unknown" });
  });
});

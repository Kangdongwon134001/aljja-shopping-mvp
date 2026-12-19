import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { classroomCatalog, CLASSROOM_ITEMS, parseClassroomScenario } from "./classroom-scenario";
import { calculatePlans, comparePurchasePlans, usablePrice } from "./domain";
import { applySurveyPolicy } from "./survey-policy";
import type { Catalog, RouteMatrix } from "./types";

const base = JSON.parse(readFileSync("public/data/catalog.json", "utf8")) as Catalog;
const items = CLASSROOM_ITEMS.map(productId => ({ productId, quantity: 1 }));
const ids = ["origin", "class-a", "class-b", "class-c"];
const matrix: RouteMatrix = {};
for (const a of ids) for (const b of ids) if (a !== b) {
  matrix[`${a}|${b}`] = { meters: 1000, snapMeters: 0, path: [] };
}
const settings = { mode: "car" as const, fuelPrice: 1600, efficiency: 12, fuelSource: "custom" as const };

describe("classroom scenarios", () => {
  it("defaults safely and preserves the source catalog", () => {
    const original = JSON.stringify(base);
    expect(parseClassroomScenario("invalid")).toBe("split");
    const demo = classroomCatalog(base, "split");
    expect(demo.stores.map(s => s.id)).toEqual(ids.slice(1));
    expect(demo.products).toHaveLength(base.products.length);
    expect(JSON.stringify(base)).toBe(original);
    expect(demo.products.find(p => p.id === CLASSROOM_ITEMS[0])?.prices["class-a"])
      .toMatchObject({ price: 2700, source: "simulation", availability: "available" });
  });
  it("keeps featured examples when the public survey removes them", () => {
    const changed = { ...base, products: base.products.filter(p => !CLASSROOM_ITEMS.includes(p.id)) };
    const demo = classroomCatalog(changed, "split");
    expect(CLASSROOM_ITEMS.every(id => demo.products.some(p => p.id === id))).toBe(true);
    expect(demo.products.find(p => p.id === CLASSROOM_ITEMS[0])?.prices["class-a"].price).toBe(2700);
  });
  it("recommends a split when the total is lower", () => {
    const demo = classroomCatalog(base, "split");
    const result = comparePurchasePlans(calculatePlans(items, demo, demo.stores, matrix, settings));
    expect(result.reason).toBe("cheaper");
    expect(result.split?.goodsCost).toBe(16600);
    expect(result.recommended?.storeIds).toEqual(["class-a", "class-b"]);
  });
  it("keeps the single store when splitting has no benefit", () => {
    const demo = classroomCatalog(base, "single");
    const result = comparePurchasePlans(calculatePlans(items, demo, demo.stores, matrix, settings));
    expect(result.recommended?.storeIds).toEqual(["class-a"]);
    expect(result.recommended?.goodsCost).toBe(16700);
  });
  it("excludes out-of-stock entries even if marked comparable", () => {
    const demo = classroomCatalog(base, "stock");
    const milk = demo.products.find(p => p.id === CLASSROOM_ITEMS[0])!;
    milk.prices["class-a"].comparable = true;
    expect(usablePrice(milk, "class-a")).toBeNull();
    expect(usablePrice(milk, "class-b")).toBe(3200);
  });
  it("keeps simulation separate from the age policy for surveys", () => {
    const demo = classroomCatalog(base, "split");
    const filtered = applySurveyPolicy(demo, Date.parse("2030-01-01T00:00:00Z"), false);
    expect(usablePrice(filtered.products.find(p => p.id === CLASSROOM_ITEMS[0])!, "class-a")).toBe(2700);
  });
});

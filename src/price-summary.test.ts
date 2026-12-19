import { describe, expect, it } from "vitest";
import { browsePrices, summarizeProductPrice } from "./price-summary";
import type { Product } from "./types";

const now = Date.parse("2026-12-19T12:00:00+09:00");
const product: Product = { id: "p", name: "우유", maker: "", category: "유제품", prices: {
  old: { price: 2000, date: "2026-11-20", comparable: true, sale: "", onePlusOne: "" },
  recent: { price: 2500, date: "2026-12-18", comparable: true, sale: "", onePlusOne: "" },
  excluded: { price: 100, date: "2026-12-18", comparable: false, sale: "", onePlusOne: "" },
  invalid: { price: 10, date: "2026-12-25", comparable: true, sale: "", onePlusOne: "" },
} };

describe("price summary", () => {
  it("shows historical evidence after current records and excludes invalid records", () => {
    expect(browsePrices(product, ["old", "recent", "excluded", "invalid", "missing"], now)).toEqual([
      { storeId: "recent", price: 2500, date: "2026-12-18", historical: false, source: "survey", stock: "unknown" },
      { storeId: "old", price: 2000, date: "2026-11-20", historical: true, source: "survey", stock: "unknown" },
    ]);
  });
  it("distinguishes excluded historical prices from missing data", () => {
    expect(summarizeProductPrice(product, ["old", "excluded", "invalid"], now, false))
      .toEqual({ price: null, historical: false, hasHistorical: true });
    expect(summarizeProductPrice(product, ["missing"], now, false))
      .toEqual({ price: null, historical: false, hasHistorical: false });
  });
  it("uses the same opt-in and marks the selected historical price", () => {
    expect(summarizeProductPrice(product, ["old", "recent"], now, false))
      .toEqual({ price: 2500, historical: false, hasHistorical: true });
    expect(summarizeProductPrice(product, ["old", "recent"], now, true))
      .toEqual({ price: 2000, historical: true, hasHistorical: true });
  });
});

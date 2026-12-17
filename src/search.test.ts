import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createProductSearch, normalizeSearch } from "./search";
import type { Product } from "./types";

// Frozen survey snapshot keeps regression tests stable when the live catalog changes.
const products = JSON.parse(readFileSync(new URL("../tests/fixtures/search-products.json", import.meta.url), "utf8")) as Product[];
const cases = JSON.parse(readFileSync(new URL("../tests/search-cases.json", import.meta.url), "utf8")) as [string, string][];
const search = createProductSearch(products);

describe("catalog search", () => {
  it("has at least 50 labeled queries", () => expect(cases.length).toBeGreaterThanOrEqual(50));
  it.each(cases)("%s finds the expected product in the first three", (query, expected) => {
    expect(search(query).slice(0, 3).some(p => normalizeSearch(p.name).includes(normalizeSearch(expected)))).toBe(true);
  });
  it("returns no results for empty input", () => expect(search("   ")).toEqual([]));
});


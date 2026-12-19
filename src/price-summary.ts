import { surveyAge } from "./survey-policy";
import type { Product } from "./types";

export type BrowsePrice = { storeId: string; price: number; date: string; historical: boolean;
  source: "survey" | "local" | "partner"; stock: "available" | "out" | "unknown" };

// Historical records can be inspected in discovery, with their date and
// provenance. The planner still requires its separate opt-in.
export function browsePrices(product: Product | undefined, storeIds: string[], now: number): BrowsePrice[] {
  if (!product) return [];
  return storeIds.flatMap<BrowsePrice>(storeId => {
    const record = product.prices[storeId];
    if (!record?.comparable || !Number.isFinite(record.price) || record.price <= 0) return [];
    const source = record.source ?? "survey";
    const age = source === "survey" ? surveyAge(record.date, now) : "current";
    if (age === "invalid") return [];
    return [{ storeId, price: record.price, date: record.date, historical: age === "historical", source,
      stock: source === "survey" ? "unknown" : record.availability ?? "unknown" }];
  }).sort((a, b) => Number(a.historical) - Number(b.historical) || a.price - b.price);
}

export type PriceSummary = {
  price: number | null;
  historical: boolean;
  hasHistorical: boolean;
};

// Summarize the same comparable records used by the planner. Older surveys
// remain visible as evidence until the user explicitly includes them.
export function summarizeProductPrice(product: Product | undefined, storeIds: string[], now: number,
  includeHistorical: boolean): PriceSummary {
  const result: PriceSummary = { price: null, historical: false, hasHistorical: false };
  if (!product) return result;
  for (const id of storeIds) {
    const record = product.prices[id];
    if (!record?.comparable || !Number.isFinite(record.price) || record.price <= 0) continue;
    const age = record.source === "local" || record.source === "partner" ? "current" : surveyAge(record.date, now);
    if (age === "invalid") continue;
    const historical = age === "historical";
    if (historical) result.hasHistorical = true;
    if (historical && !includeHistorical) continue;
    if (result.price === null || record.price < result.price ||
      (record.price === result.price && result.historical && !historical)) {
      result.price = record.price;
      result.historical = historical;
    }
  }
  return result;
}

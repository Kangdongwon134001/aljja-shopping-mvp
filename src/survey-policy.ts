import type { Catalog } from "./types";

const DAY = 86_400_000;
export const SURVEY_MAX_AGE_DAYS = 14;

function dateNumber(date: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const value = Date.parse(date + "T00:00:00Z");
  return Number.isFinite(value) && new Date(value).toISOString().slice(0, 10) === date ? value / DAY : null;
}

export function surveyAge(date: string, now: number): "current" | "historical" | "invalid" {
  const observed = dateNumber(date);
  const today = dateNumber(new Date(now + 9 * 60 * 60 * 1000).toISOString().slice(0, 10));
  if (observed === null || today === null || observed > today) return "invalid";
  return today - observed > SURVEY_MAX_AGE_DAYS ? "historical" : "current";
}

export function applySurveyPolicy(catalog: Catalog, now: number, includeHistorical: boolean): Catalog {
  return { ...catalog, products: catalog.products.map(product => ({ ...product,
    prices: Object.fromEntries(Object.entries(product.prices).map(([storeId, price]) => {
      const age = price.source ? "current" : surveyAge(price.date, now);
      return [storeId, age === "invalid" || (age === "historical" && !includeHistorical)
        ? { ...price, comparable: false } : price];
    })),
  })) };
}

// The public survey is useful for identifying products and stores. Only
// recently observed local or authorized partner prices enter live plans.
export function applyOperationalPolicy(catalog: Catalog, now: number): Catalog {
  return { ...catalog, products: catalog.products.map(product => ({ ...product,
    prices: Object.fromEntries(Object.entries(product.prices).map(([storeId, price]) => {
      const age = now - Date.parse(price.date);
      const verified = (price.source === "local" || price.source === "partner") &&
        Number.isFinite(age) && age >= 0 && age < 24 * 60 * 60 * 1000;
      return [storeId, { ...price, comparable: price.comparable && verified }];
    })),
  })) };
}

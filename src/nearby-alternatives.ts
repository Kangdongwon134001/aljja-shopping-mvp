import { distanceKm, usablePrice } from "./domain";
import { fresh, hoursStatus, stockFresh, type StoreCheck } from "./local-checks";
import { surveyAge } from "./survey-policy";
import { productType } from "./product-types";
import type { Catalog, Point, Product, Store } from "./types";

// Only recognized types are eligible for substitution. Adult care and other
// specification-sensitive products are deliberately excluded.
const substitutableTypes = new Set(["우유", "두유", "달걀", "두부", "김치", "라면", "냉면", "우동", "국수", "당면",
  "만두", "카레", "짜장", "국·탕", "즉석밥", "쌀", "볶음밥", "식빵", "버터", "치즈", "요구르트", "생수", "콜라",
  "사이다", "탄산수", "커피믹스", "설탕", "소금", "간장", "고추장", "된장", "식초", "참기름", "식용유",
  "치약", "칫솔", "샴푸", "섬유유연제", "세탁세제", "화장지", "물티슈", "젤리"]);

export function productFamily(product: Pick<Product, "name">): string | null {
  const type = productType({ name: product.name, category: "" });
  return substitutableTypes.has(type.id) ? type.label : null;
}

export const SEARCH_RADII = [1, 3, 5, 10, 20, 30] as const;
export type StoreEvidence = { stock: "available" | "out" | "unknown"; closed: boolean; price: number | null;
  kind: "local" | "partner" | "survey" | "historical" | null; observedAt: string | null; stockObservedAt: string | null };
export type NearbyOption = { product: Product; store: Store; distance: number; radius: number; evidence: StoreEvidence };
export type HistoricalLead = { product: Product; store: Store; distance: number; observedAt: string; exact: boolean };
export type NearbySearch = { current: StoreEvidence | null; exact: NearbyOption[]; substitutes: NearbyOption[];
  historicalLeads: HistoricalLead[]; suggestedProducts: Product[]; searchedRadii: number[]; family: string | null };

export function storeEvidence(product: Product, storeId: string, checks: StoreCheck[], now: number): StoreEvidence {
  const check = checks.find(c => c.storeId === storeId), item = check?.items[product.id];
  const localStock = item && fresh(item.checkedAt, now) && stockFresh(item.checkedAt, now) ? item.availability : "unknown";
  const record = product.prices[storeId], price = usablePrice(product, storeId);
  const stock = localStock !== "unknown" ? localStock : record?.availability === "available" || record?.availability === "out"
    ? record.availability : "unknown";
  const kind = price === null ? null : record.source === "local" || record.source === "partner" ? record.source
    : surveyAge(record.date, now) === "historical" ? "historical" : "survey";
  return { stock, closed: hoursStatus(check?.hours, now) === "closed", price, kind,
    observedAt: price === null ? null : record.date,
    stockObservedAt: stock === "unknown" ? null : localStock !== "unknown" && item ? new Date(item.checkedAt).toISOString()
      : record?.stockObservedAt ?? (record?.source === "local" ? record.date : null) };
}

export function searchNearbyOptions(product: Product, catalog: Catalog, center: Point, checks: StoreCheck[], now: number,
  selectedStoreId?: string, historicalCatalog?: Catalog): NearbySearch {
  const family = productFamily(product);
  const current = selectedStoreId ? storeEvidence(product, selectedStoreId, checks, now) : null;
  if (current?.stock === "available" && current.price !== null && !current.closed) {
    return { current, exact: [], substitutes: [], historicalLeads: [], suggestedProducts: [], searchedRadii: [], family };
  }
  const candidates: { product: Product; store: Store; distance: number; radius: number; evidence: StoreEvidence; exact: boolean }[] = [];
  const related = catalog.products.filter(p => p.id === product.id || (family !== null && productFamily(p) === family));
  for (const store of catalog.stores) {
    if (store.id === selectedStoreId) continue;
    const distance = distanceKm(center, store), radius = SEARCH_RADII.find(r => distance <= r);
    if (!radius) continue;
    for (const p of related) {
      const evidence = storeEvidence(p, store.id, checks, now);
      if (evidence.price === null || evidence.stock === "out" || evidence.closed) continue;
      candidates.push({ product: p, store, distance, radius, evidence, exact: p.id === product.id });
    }
  }
  // Expand until an exact, recently confirmed option is found, or the data limit is reached.
  const confirmedExact = candidates.filter(c => c.exact && c.evidence.stock === "available");
  const limit = confirmedExact.length ? Math.min(...confirmedExact.map(c => c.radius)) : SEARCH_RADII[SEARCH_RADII.length - 1];
  const rank = (a: typeof candidates[number], b: typeof candidates[number]) =>
    Number(b.evidence.stock === "available") - Number(a.evidence.stock === "available") ||
    Number(a.evidence.kind === "historical") - Number(b.evidence.kind === "historical") ||
    a.distance - b.distance || (a.evidence.price ?? Infinity) - (b.evidence.price ?? Infinity) || a.product.name.localeCompare(b.product.name, "ko");
  const found = candidates.filter(c => c.radius <= limit).sort(rank);
  const clean = ({ exact: _exact, ...option }: typeof candidates[number]): NearbyOption => option;
  const substitutes = found.filter(c => !c.exact).slice(0, 4).map(clean);
  const shown = new Set(substitutes.map(c => c.product.id));
  // Old surveys can identify places to ask, but never establish current price or stock.
  const displayed = new Set(found.map(c => `${c.store.id}:${c.product.id}`));
  const historicalProducts = new Map(historicalCatalog?.products.map(p => [p.id, p]) ?? []);
  const historicalLeads: HistoricalLead[] = [];
  if (historicalCatalog && !confirmedExact.length) for (const store of catalog.stores) {
    const distance = distanceKm(center, store);
    if (store.id === selectedStoreId || distance > SEARCH_RADII[SEARCH_RADII.length - 1]) continue;
    for (const p of related) {
      const historical = historicalProducts.get(p.id);
      const record = historical?.prices[store.id];
      if (!historical || !record || record.source || !usablePrice(historical, store.id) ||
        surveyAge(record.date, now) !== "historical" || displayed.has(`${store.id}:${p.id}`)) continue;
      const evidence = storeEvidence(p, store.id, checks, now);
      if (evidence.stock === "out" || evidence.closed) continue;
      historicalLeads.push({ product: p, store, distance, observedAt: record.date, exact: p.id === product.id });
    }
  }
  historicalLeads.sort((a, b) => Number(b.exact) - Number(a.exact) || a.distance - b.distance || b.observedAt.localeCompare(a.observedAt));
  for (const lead of historicalLeads.slice(0, 4)) shown.add(lead.product.id);
  const suggestedProducts = related.filter(p => p.id !== product.id && !shown.has(p.id))
    .sort((a, b) => Number(b.maker === product.maker) - Number(a.maker === product.maker)
      || a.name.localeCompare(b.name, "ko")).slice(0, Math.max(0, 3 - substitutes.length));
  return { current, family, searchedRadii: SEARCH_RADII.filter(r => r <= limit),
    exact: found.filter(c => c.exact).slice(0, 4).map(clean),
    substitutes, historicalLeads: historicalLeads.slice(0, 4), suggestedProducts };
}

import type { Catalog, Place, Store } from "./types";

export const PARTNER_PRICE_TTL = 24 * 60 * 60 * 1000;
export const PARTNER_STOCK_TTL = 15 * 60 * 1000;
export type PartnerRecord = { storeId: string; productId: string; sourceName: string; priceKRW: number | null;
  priceObservedAt: string | null; stockStatus: "available" | "out" | "unknown"; stockObservedAt: string | null };
export type PartnerSnapshot = { schemaVersion: 1; generatedAt: string; records: PartnerRecord[] };

function timestamp(value: unknown): number | null {
  if (typeof value !== "string" || !/(?:Z|[+-]\d\d:\d\d)$/.test(value)) return null;
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : null;
}
function recent(value: string | null, now: number, ttl: number) {
  const time = timestamp(value);
  return time !== null && time <= now && now - time < ttl;
}

export function parsePartnerSnapshot(value: unknown): PartnerSnapshot {
  if (!value || typeof value !== "object") throw new Error("invalid feed");
  const data = value as Partial<PartnerSnapshot>;
  if (data.schemaVersion !== 1 || !timestamp(data.generatedAt) || !Array.isArray(data.records) || data.records.length > 10000) throw new Error("invalid feed");
  const pairs = new Set<string>();
  for (const r of data.records) {
    if (!r || typeof r.storeId !== "string" || typeof r.productId !== "string" || typeof r.sourceName !== "string" ||
      !r.storeId || !r.productId || !r.sourceName.trim() || r.sourceName.length > 80 ||
      !(r.priceKRW === null || (Number.isSafeInteger(r.priceKRW) && r.priceKRW > 0 && r.priceKRW <= 100000000)) ||
      !(r.priceObservedAt === null || timestamp(r.priceObservedAt) !== null) ||
      (r.priceKRW !== null && !r.priceObservedAt) || !["available", "out", "unknown"].includes(r.stockStatus) ||
      !(r.stockObservedAt === null || timestamp(r.stockObservedAt) !== null) ||
      (r.stockStatus !== "unknown" && !r.stockObservedAt)) throw new Error("invalid feed record");
    const key = JSON.stringify([r.storeId, r.productId]);
    if (pairs.has(key)) throw new Error("duplicate feed record");
    pairs.add(key);
  }
  return data as PartnerSnapshot;
}

export function applyPartnerFeed(catalog: Catalog, places: Place[], placeSource: string, placeMonth: string,
  snapshot: PartnerSnapshot | null, now: number): Catalog {
  if (!snapshot?.records.length) return catalog;
  const stores: Store[] = [...catalog.stores];
  const storeIds = new Set(stores.map(s => s.id));
  const placeMap = new Map(places.map(p => [p.id, p]));
  const productIds = new Set(catalog.products.map(p => p.id));
  const updates = new Map<string, PartnerRecord[]>();
  for (const record of snapshot.records) {
    const priceFresh = record.priceKRW !== null && recent(record.priceObservedAt, now, PARTNER_PRICE_TTL);
    const priceRetracted = record.priceKRW === null && recent(record.priceObservedAt, now, PARTNER_PRICE_TTL);
    const stockCurrent = recent(record.stockObservedAt, now, PARTNER_STOCK_TTL);
    if (!productIds.has(record.productId) || (!priceFresh && !priceRetracted && !stockCurrent)) continue;
    if (!storeIds.has(record.storeId)) {
      if (!priceFresh) continue;
      const place = placeMap.get(record.storeId);
      if (!place || !placeSource || !placeMonth) continue;
      stores.push({ ...place, sourceName: place.name, shortName: place.name, locationSource: placeSource,
        locationSourceName: "상가정보", locationAsOf: placeMonth });
      storeIds.add(place.id);
    }
    updates.set(record.productId, [...(updates.get(record.productId) ?? []), record]);
  }
  if (!updates.size) return catalog;
  const products = catalog.products.map(product => {
    const changes = updates.get(product.id);
    if (!changes) return product;
    const prices = { ...product.prices };
    for (const record of changes) {
      const stock = recent(record.stockObservedAt, now, PARTNER_STOCK_TTL) ? record.stockStatus : "unknown";
      if (record.priceKRW !== null && record.priceObservedAt && recent(record.priceObservedAt, now, PARTNER_PRICE_TTL)) {
        prices[record.storeId] = { price: record.priceKRW, date: record.priceObservedAt, sale: "", onePlusOne: "",
          source: "partner", sourceName: record.sourceName, availability: stock,
          ...(recent(record.stockObservedAt, now, PARTNER_STOCK_TTL) && record.stockObservedAt ? { stockObservedAt: record.stockObservedAt } : {}),
          comparable: stock !== "out" };
      } else if (prices[record.storeId] && (stock === "out" ||
        (record.priceKRW === null && recent(record.priceObservedAt, now, PARTNER_PRICE_TTL)))) {
        prices[record.storeId] = { ...prices[record.storeId], comparable: false,
          ...(stock === "out" ? { availability: "out" as const } : {}) };
      }
    }
    return { ...product, prices };
  });
  return { ...catalog, stores, products };
}

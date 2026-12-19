import type { Catalog, Place, Store } from "./types";

export type Availability = "available" | "out" | "unknown";
export type ItemCheck = { price: number | null; availability: Availability; checkedAt: number };
export type HoursCheck = { opens: string; closes: string; allDay: boolean; checkedAt: number };
export type StoreCheck = { storeId: string; items: Record<string, ItemCheck>; hours: HoursCheck | null };
const KEY = "aljja-local-checks-v1";
const DAY = 24 * 60 * 60 * 1000;
export const STOCK_WINDOW_MS = 15 * 60 * 1000;
const validTime = (time: string) => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time);
export const fresh = (at: number, now: number) => Number.isFinite(at) && at <= now && now - at < DAY;
export const stockFresh = (at: number, now: number) => Number.isFinite(at) && at <= now && now - at < STOCK_WINDOW_MS;

export function hoursStatus(hours: HoursCheck | null | undefined, now: number): "open" | "closed" | "unknown" {
  if (!hours || !fresh(hours.checkedAt, now)) return "unknown";
  const seoulDay = (time: number) => Math.floor((time + 9 * 60 * 60 * 1000) / DAY);
  const dayOffset = seoulDay(now) - seoulDay(hours.checkedAt);
  if (hours.allDay) return dayOffset === 0 ? "open" : "unknown";
  if (!validTime(hours.opens) || !validTime(hours.closes) || hours.opens === hours.closes) return "unknown";
  // Store hours in this catalog are Korean local times, regardless of the
  // viewer's device timezone.
  const date = new Date(now + 9 * 60 * 60 * 1000);
  const time = date.getUTCHours() * 60 + date.getUTCMinutes();
  const minutes = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
  const start = minutes(hours.opens), end = minutes(hours.closes);
  // A previous day's confirmation only covers the overnight interval it
  // explicitly crosses. Holiday and next-day opening hours may differ.
  if (dayOffset !== 0 && !(dayOffset === 1 && start > end && time < end)) return "unknown";
  return (start < end ? time >= start && time < end : time >= start || time < end) ? "open" : "closed";
}

export function readChecks(catalog: Catalog): StoreCheck[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    const ids = new Set(catalog.products.map(p => p.id));
    return raw.slice(0, 20).flatMap((value: StoreCheck) => {
      if (!value || typeof value.storeId !== "string" || !value.items || typeof value.items !== "object") return [];
      const items: Record<string, ItemCheck> = {};
      for (const [id, item] of Object.entries(value.items)) {
        if (!ids.has(id) || !item || !Number.isFinite(item.checkedAt) ||
          !["available", "out", "unknown"].includes(item.availability) ||
          !(item.price === null || (Number.isFinite(item.price) && item.price > 0 && item.price <= 100000000))) continue;
        items[id] = item;
      }
      const h = value.hours;
      const hours = h && Number.isFinite(h.checkedAt) && typeof h.allDay === "boolean" &&
        (h.allDay || (validTime(h.opens) && validTime(h.closes) && h.opens !== h.closes)) ? h : null;
      return Object.keys(items).length ? [{ storeId: value.storeId, items, hours }] : [];
    });
  } catch { return []; }
}
export function writeChecks(checks: StoreCheck[]) {
  try { localStorage.setItem(KEY, JSON.stringify(checks)); } catch { /* Storage may be unavailable. */ }
}

export function upsertCheck(checks: StoreCheck[], storeId: string, productId: string, item: ItemCheck,
  hours: HoursCheck | null): StoreCheck[] {
  const existing = checks.find(c => c.storeId === storeId);
  if (!existing && checks.length >= 20) return checks;
  const next = { storeId, items: { ...existing?.items, [productId]: item }, hours };
  return [...checks.filter(c => c.storeId !== storeId), next];
}

export function effectiveCatalog(catalog: Catalog, places: Place[], placeSource: string, placeMonth: string,
  checks: StoreCheck[], now: number, onlyConfirmed: boolean): Catalog {
  if (!checks.length && !onlyConfirmed) return catalog;
  const byStore = new Map(checks.map(c => [c.storeId, c]));
  const stores: Store[] = [...catalog.stores];
  const existingIds = new Set(stores.map(s => s.id));
  const placeMap = new Map(places.map(p => [p.id, p]));
  for (const check of checks) {
    const place = placeMap.get(check.storeId);
    if (!place || existingIds.has(place.id) || !Object.values(check.items).some(i =>
      fresh(i.checkedAt, now) && i.availability !== "out" && i.price !== null && i.price > 0)) continue;
    stores.push({ ...place, sourceName: place.name, shortName: place.name, locationSource: placeSource,
      locationSourceName: "상가정보", locationAsOf: placeMonth });
    existingIds.add(place.id);
  }
  const products = catalog.products.map(product => {
    const prices = { ...product.prices };
    for (const store of stores) {
      const check = byStore.get(store.id), item = check?.items[product.id];
      const current = item && fresh(item.checkedAt, now) ? item : null;
      const availability = current && stockFresh(current.checkedAt, now) ? current.availability : "unknown";
      const closed = hoursStatus(check?.hours, now) === "closed";
      const partnerAvailable = (prices[store.id]?.source === "partner" || prices[store.id]?.source === "simulation") && prices[store.id]?.availability === "available";
      const partnerOut = prices[store.id]?.availability === "out";
      if (availability === "out" || closed || (partnerOut && availability !== "available") ||
        (onlyConfirmed && availability !== "available" && !partnerAvailable)) {
        if (prices[store.id]) prices[store.id] = { ...prices[store.id], comparable: false };
        continue;
      }
      if (current?.price !== null && current?.price !== undefined && current.price > 0 &&
        (!onlyConfirmed || availability === "available")) {
        prices[store.id] = { price: current.price, date: new Date(current.checkedAt).toISOString(), sale: "", onePlusOne: "",
          comparable: true, source: "local", availability: availability === "available" ? "available" : "unknown" };
      } else if (onlyConfirmed && !partnerAvailable && prices[store.id]) {
        prices[store.id] = { ...prices[store.id], comparable: false };
      }
    }
    return { ...product, prices };
  });
  return { ...catalog, stores, products };
}

import distance from "@turf/distance";
import type { CartItem, Catalog, Place, Plan, Point, Product, RouteMatrix, Store, TravelSettings } from "./types";
import { extraStopCost } from "./stop-cost";

export const money = (amount: number) => new Intl.NumberFormat("ko-KR").format(Math.round(amount)) + "원";
export const km = (meters: number) => (meters / 1000).toFixed(1) + " km";
export const segmentKey = (from: string, to: string) => from + "|" + to;
export function distanceKm(a: Point, b: Point) {
  return distance([a.lng, a.lat], [b.lng, b.lat], { units: "kilometers" });
}
// Straight-line distance to the segment, used only to select candidate stores.
// Actual travel costs always use the road graph.
export function corridorDistanceKm(point: Point, start: Point, end: Point): number {
  const scale = Math.cos((start.lat + end.lat) * Math.PI / 360);
  const x = (end.lng - start.lng) * scale, y = end.lat - start.lat;
  const px = (point.lng - start.lng) * scale, py = point.lat - start.lat;
  const t = x * x + y * y ? Math.max(0, Math.min(1, (px * x + py * y) / (x * x + y * y))) : 0;
  return distanceKm(point, { lat: start.lat + t * y, lng: start.lng + (end.lng - start.lng) * t });
}
export function nearbyStores(stores: Store[], origin: Point, radius: number, destination?: Point | null) {
  return stores.filter(store => (destination ? corridorDistanceKm(store, origin, destination) : distanceKm(origin, store)) <= radius);
}
export function nearbyPlaces(places: Place[], origin: Point, radius: number, destination?: Point | null) {
  return places.map(place => ({ ...place, distance: distanceKm(origin, place) }))
    .filter(place => (destination ? corridorDistanceKm(place, origin, destination) : place.distance) <= radius)
    .sort((a, b) => a.distance - b.distance);
}
export function usablePrice(product: Product, storeId: string): number | null {
  const record = product.prices[storeId];
  return record?.comparable && record.availability !== "out" && Number.isFinite(record.price) && record.price > 0 ? record.price : null;
}
function permutations(items: string[]): string[][] {
  if (items.length < 2) return [items];
  return items.flatMap((item, index) =>
    permutations(items.filter((_, i) => i !== index)).map(rest => [item, ...rest]));
}
function subsets(items: string[], max: number): string[][] {
  const result: string[][] = [];
  function visit(start: number, chosen: string[]) {
    if (chosen.length) result.push(chosen);
    if (chosen.length === max) return;
    for (let i = start; i < items.length; i++) visit(i + 1, [...chosen, items[i]]);
  }
  visit(0, []);
  return result;
}
function bestRoute(ids: string[], matrix: RouteMatrix | null, end: "origin" | "destination") {
  if (!matrix) return null;
  let best: { order: string[]; meters: number; snap: number } | null = null;
  for (const order of permutations(ids)) {
    const stops = ["origin", ...order, end];
    let meters = 0, snap = 0, valid = true;
    for (let i = 0; i < stops.length - 1; i++) {
      const segment = matrix[segmentKey(stops[i], stops[i + 1])];
      if (!segment) { valid = false; break; }
      meters += segment.meters;
      snap = Math.max(snap, segment.snapMeters);
    }
    if (valid && (!best || meters < best.meters)) best = { order, meters, snap };
  }
  return best;
}
function comparePlanCost(a: Plan, b: Plan) {
  if (a.totalCost === null && b.totalCost !== null) return 1;
  if (b.totalCost === null && a.totalCost !== null) return -1;
  return (a.totalCost ?? a.goodsCost) - (b.totalCost ?? b.goodsCost) || a.storeIds.length - b.storeIds.length;
}

export type PurchaseComparison = {
  single: Plan | null;
  split: Plan | null;
  recommended: Plan | null;
  reason: "cheaper" | "equal" | "costlier" | "unknown" | "no-split" | "no-single" | "empty";
  splitSavings: number | null;
  allowSplit: boolean;
};

// Recommend additional stops only when both complete totals can be compared.
// An unverified single-store price does not establish that a split is needed.
export function comparePurchasePlans(plans: Plan[]): PurchaseComparison {
  const ranked = [...plans].sort(comparePlanCost);
  const single = ranked.find(p => p.storeIds.length === 1) ?? null;
  const split = ranked.find(p => p.storeIds.length > 1) ?? null;
  if (!single && !split) return { single, split, recommended: null, reason: "empty", splitSavings: null, allowSplit: false };
  if (!single) return { single, split, recommended: null, reason: "no-single", splitSavings: null, allowSplit: true };
  if (!split) return { single, split, recommended: single, reason: "no-split", splitSavings: null, allowSplit: false };
  if (single.totalCost === null || split.totalCost === null) {
    return { single, split, recommended: single, reason: "unknown", splitSavings: null, allowSplit: false };
  }
  const splitSavings = single.totalCost - split.totalCost;
  const reason = splitSavings > 0 ? "cheaper" : splitSavings === 0 ? "equal" : "costlier";
  return { single, split, recommended: splitSavings > 0 ? split : single, reason, splitSavings, allowSplit: splitSavings > 0 };
}
export function withRoutePath(plan: Plan | null, matrix: RouteMatrix | null): Plan | null {
  if (!plan || !matrix || plan.routeMeters === null) return plan;
  const stops = ["origin", ...plan.visitOrder, plan.tripEnd];
  const path: [number, number][] = [];
  for (let i = 0; i < stops.length - 1; i++) {
    const segment = matrix[segmentKey(stops[i], stops[i + 1])];
    if (!segment) return plan;
    path.push(...(path.length ? segment.path.slice(1) : segment.path));
  }
  return { ...plan, routePath: path };
}
export function calculatePlans(
  items: CartItem[], catalog: Catalog, stores: Store[], matrix: RouteMatrix | null, settings: TravelSettings,
  tripEnd: "origin" | "destination" = "origin",
): Plan[] {
  if (!items.length || !stores.length) return [];
  const products = new Map(catalog.products.map(p => [p.id, p]));
  if (items.some(item => !products.has(item.productId) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99)) return [];
  const plans = new Map<string, Plan>();
  for (const subset of subsets(stores.map(s => s.id), Math.min(3, stores.length))) {
    const assignments: Plan["assignments"] = [];
    let goodsCost = 0, complete = true;
    for (const item of items) {
      const product = products.get(item.productId)!;
      let chosen: string | null = null, price: number | null = null;
      for (const storeId of subset) {
        const candidate = usablePrice(product, storeId);
        if (candidate !== null && (price === null || candidate < price)) { chosen = storeId; price = candidate; }
      }
      if (chosen === null || price === null) { complete = false; break; }
      const record = product.prices[chosen];
      assignments.push({ productId: item.productId, storeId: chosen, quantity: item.quantity, unitPrice: price,
        ...(record.source ? { source: record.source, availability: record.availability === "available" ? "available" : "unknown",
          sourceName: record.sourceName, stockObservedAt: record.stockObservedAt } : {}) });
      goodsCost += price * item.quantity;
    }
    if (!complete) continue;
    const ids = [...new Set(assignments.map(a => a.storeId))].sort();
    const id = ids.join("+");
    if (plans.has(id)) continue;
    const route = bestRoute(ids, matrix, tripEnd);
    const baseline = tripEnd === "origin" ? 0 : matrix?.[segmentKey("origin", "destination")]?.meters ?? null;
    const extraMeters = route && baseline !== null ? Math.max(0, route.meters - baseline) : null;
    const fuelValid = settings.fuelPrice > 0 && settings.efficiency > 0 &&
      Number.isFinite(settings.fuelPrice) && Number.isFinite(settings.efficiency);
    const travelCost = extraMeters !== null ? (settings.mode === "foot" ? 0 :
      fuelValid ? Math.round(extraMeters / 1000 / settings.efficiency * settings.fuelPrice) : null) : null;
    const stopCost = extraStopCost(ids.length, settings);
    plans.set(id, { id, storeIds: ids, visitOrder: route?.order ?? ids, assignments, goodsCost, stopCost,
      routeMeters: route?.meters ?? null, travelCost, totalCost: travelCost === null ? null : goodsCost + travelCost + stopCost,
      routePath: [], snapMeters: route?.snap ?? 0, tripEnd, baselineMeters: baseline, extraMeters });
  }
  return [...plans.values()].sort(comparePlanCost);
}
export function missingProducts(items: CartItem[], catalog: Catalog, stores: Store[]) {
  const products = new Map(catalog.products.map(p => [p.id, p]));
  return items.map(i => products.get(i.productId)).filter((p): p is Product =>
    !!p && !stores.some(s => usablePrice(p, s.id) !== null));
}
export function validateItems(value: unknown, catalog: Catalog): CartItem[] {
  if (!Array.isArray(value)) return [];
  const ids = new Set(catalog.products.map(p => p.id));
  const seen = new Set<string>();
  return value.filter((x): x is CartItem => {
    if (!x || typeof x.productId !== "string" || !ids.has(x.productId) || seen.has(x.productId) ||
        !Number.isInteger(x.quantity) || x.quantity < 1 || x.quantity > 99) return false;
    seen.add(x.productId);
    return true;
  }).slice(0, 50);
}

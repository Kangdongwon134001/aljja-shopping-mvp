import distance from "@turf/distance";
import type { CartItem, Catalog, Place, Plan, Point, Product, RouteMatrix, Store, TravelSettings } from "./types";

export const money = (amount: number) => new Intl.NumberFormat("ko-KR").format(Math.round(amount)) + "원";
export const km = (meters: number) => (meters / 1000).toFixed(1) + " km";
export const segmentKey = (from: string, to: string) => from + "|" + to;
export function distanceKm(a: Point, b: Point) {
  return distance([a.lng, a.lat], [b.lng, b.lat], { units: "kilometers" });
}
export function nearbyStores(stores: Store[], origin: Point, radius: number) {
  return stores.filter(store => distanceKm(origin, store) <= radius);
}
export function nearbyPlaces(places: Place[], origin: Point, radius: number) {
  return places.map(place => ({ ...place, distance: distanceKm(origin, place) }))
    .filter(place => place.distance <= radius).sort((a, b) => a.distance - b.distance);
}
export function usablePrice(product: Product, storeId: string): number | null {
  const record = product.prices[storeId];
  return record?.comparable && Number.isFinite(record.price) && record.price > 0 ? record.price : null;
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
function bestRoute(ids: string[], matrix: RouteMatrix | null) {
  if (!matrix) return null;
  let best: { order: string[]; meters: number; snap: number } | null = null;
  for (const order of permutations(ids)) {
    const stops = ["origin", ...order, "origin"];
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
export function withRoutePath(plan: Plan | null, matrix: RouteMatrix | null): Plan | null {
  if (!plan || !matrix || plan.routeMeters === null) return plan;
  const stops = ["origin", ...plan.visitOrder, "origin"];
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
      assignments.push({ productId: item.productId, storeId: chosen, quantity: item.quantity, unitPrice: price });
      goodsCost += price * item.quantity;
    }
    if (!complete) continue;
    const ids = [...new Set(assignments.map(a => a.storeId))].sort();
    const id = ids.join("+");
    if (plans.has(id)) continue;
    const route = bestRoute(ids, matrix);
    const fuelValid = settings.fuelPrice > 0 && settings.efficiency > 0 &&
      Number.isFinite(settings.fuelPrice) && Number.isFinite(settings.efficiency);
    const travelCost = route ? (settings.mode === "foot" ? 0 :
      fuelValid ? Math.round(route.meters / 1000 / settings.efficiency * settings.fuelPrice) : null) : null;
    plans.set(id, { id, storeIds: ids, visitOrder: route?.order ?? ids, assignments, goodsCost,
      routeMeters: route?.meters ?? null, travelCost, totalCost: travelCost === null ? null : goodsCost + travelCost,
      routePath: [], snapMeters: route?.snap ?? 0 });
  }
  return [...plans.values()].sort((a, b) =>
    (a.totalCost ?? a.goodsCost) - (b.totalCost ?? b.goodsCost) || a.storeIds.length - b.storeIds.length);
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

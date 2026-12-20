import type { Point, Product, Store } from "./types";

const KEY = "aljja-local-catalog-v1";
export const LOCAL_CATEGORIES = ["유제품", "쌀·즉석밥", "면·간편식", "신선식품", "음료", "간식", "조미료", "생활용품", "기타"];
type LocalCatalog = { stores: Store[]; products: Product[] };
export function validPoint(point: Point) {
  return Number.isFinite(point.lat) && Number.isFinite(point.lng) && Math.abs(point.lat) <= 90 && Math.abs(point.lng) <= 180;
}
export function readLocalCatalog(): LocalCatalog {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<LocalCatalog>;
    const stores = Array.isArray(data.stores) ? data.stores.filter(s => s && /^local-store-[\w-]+$/.test(s.id) &&
      typeof s.name === "string" && typeof s.address === "string" && validPoint(s)).slice(0, 50) : [];
    const products = Array.isArray(data.products) ? data.products.filter(p => p && /^local-product-[\w-]+$/.test(p.id) &&
      typeof p.name === "string" && typeof p.maker === "string" && LOCAL_CATEGORIES.includes(p.category))
      .slice(0, 100).map(p => ({ ...p, prices: {} })) : [];
    return { stores, products };
  } catch { return { stores: [], products: [] }; }
}
export function writeLocalCatalog(data: LocalCatalog) {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* Storage can be unavailable. */ }
}
export function makeLocalStore(name: string, address: string, point: Point): Store {
  if (!name.trim() || name.trim().length > 80 || !address.trim() || address.trim().length > 160 || !validPoint(point))
    throw new Error("매장명, 주소, 위치를 확인해 주세요.");
  return { id: "local-store-" + crypto.randomUUID(), name: name.trim(), shortName: name.trim(), sourceName: name.trim(),
    address: address.trim(), lat: point.lat, lng: point.lng, locationSource: "", locationSourceName: "직접 등록",
    locationAsOf: new Date().toISOString().slice(0, 10), locationNote: "이 기기에서 직접 등록한 위치예요." };
}
export function makeLocalProduct(name: string, maker: string, category: string): Product {
  if (!name.trim() || name.trim().length > 100 || maker.trim().length > 80 || !LOCAL_CATEGORIES.includes(category))
    throw new Error("상품명과 분류를 확인해 주세요.");
  return { id: "local-product-" + crypto.randomUUID(), name: name.trim(), maker: maker.trim(), category, prices: {} };
}

import { groupProductTypes, preferredTypes } from "./product-types";
import { createProductSearch } from "./search";
import type { ShelfGroup } from "./product-visuals";
import type { Product } from "./types";

export function discoveryProducts(products: Product[], category: ShelfGroup, query: string,
  favorites: ReadonlySet<string> | null, nearbyIds: ReadonlySet<string>, featured: string[] = [],
  search: ReturnType<typeof createProductSearch> = createProductSearch(products)): Product[] {
  const pool = products.filter(product => !favorites || favorites.has(product.id));
  if (query.trim()) return search(query, products.length).filter(product => !favorites || favorites.has(product.id));
  const groups = groupProductTypes(pool, category, featured);
  const rank = new Map(preferredTypes.map((type, index) => [type, index]));
  groups.sort((a, b) => (rank.get(a.id) ?? 1000) - (rank.get(b.id) ?? 1000));
  // Alternate types so a single brand or package size does not fill the feed.
  const result: Product[] = [];
  // Keep the catalog usable in areas without price records. Cards explicitly
  // identify these products as having no nearby price evidence.
  const useNearby = category === "추천" && nearbyIds.size > 0;
  for (let index = 0; groups.some(group => index < group.products.length); index++) {
    for (const group of groups) {
      const product = group.products[index];
      if (product && (!useNearby || nearbyIds.has(product.id) || featured.includes(product.name) || favorites?.has(product.id))) result.push(product);
    }
  }
  return result;
}

const FAVORITES_KEY = "aljja-favorite-products-v1";
export function readFavorites(validIds: ReadonlySet<string>): Set<string> {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(FAVORITES_KEY) ?? "[]");
    return new Set(Array.isArray(raw) ? raw.filter((id): id is string => typeof id === "string" && validIds.has(id)) : []);
  } catch { return new Set(); }
}
export function writeFavorites(ids: ReadonlySet<string>) {
  try { localStorage.setItem(FAVORITES_KEY, JSON.stringify([...ids])); } catch { /* Storage can be unavailable. */ }
}

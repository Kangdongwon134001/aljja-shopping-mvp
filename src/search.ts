import Fuse from "fuse.js";
import type { Product } from "./types";

export function normalizeSearch(value: string) {
  return value.normalize("NFKC").toLowerCase()
    .replace(/달걀/g, "계란").replace(/돈까스|돈카츠/g, "돈카츠")
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

export function createProductSearch(products: Product[]) {
  const entries = products.map(product => ({
    product, name: normalizeSearch(product.name), maker: normalizeSearch(product.maker),
  }));
  const fuse = new Fuse(entries, { keys: ["name", "maker"], threshold: .3, ignoreLocation: true });
  return (query: string, limit = 12): Product[] => {
    const q = normalizeSearch(query);
    if (!q) return [];
    const tokens = query.trim().split(/\s+/).map(normalizeSearch).filter(Boolean);
    const exact = entries.filter(entry => tokens.every(token => (entry.name + entry.maker).includes(token)))
      .sort((a, b) => Number(b.name.startsWith(q)) - Number(a.name.startsWith(q))
        || Number((b.name + b.maker).includes(q)) - Number((a.name + a.maker).includes(q)));
    const fuzzy = fuse.search(q, { limit: Math.max(20, limit) }).map(result => result.item);
    return [...new Map([...exact, ...fuzzy].map(entry => [entry.product.id, entry.product])).values()].slice(0, limit);
  };
}


import type { Place, Store } from "./types";

export type LocalAddress = Pick<Place, "id" | "name" | "address" | "lat" | "lng">;
const normalize = (value: string) => value.normalize("NFKC").toLocaleLowerCase("ko-KR").replace(/[^\p{L}\p{N}]/gu, "");

export function searchLocalAddresses(query: string, stores: (Store | Place)[]): LocalAddress[] {
  const words = query.trim().split(/\s+/).map(normalize).filter(Boolean);
  if (!words.length || normalize(query).length < 2) return [];
  const seen = new Set<string>();
  return stores.filter(store => {
    const text = normalize(store.name + " " + store.address);
    if (seen.has(store.id) || !words.every(word => text.includes(word))) return false;
    seen.add(store.id); return true;
  }).slice(0, 8);
}

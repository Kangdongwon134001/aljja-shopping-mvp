import { validateItems } from "./domain";
import type { Catalog, CartItem, SavedList, TravelSettings } from "./types";
import { DEFAULT_STOP_MINUTES, MAX_HOURLY_VALUE, MAX_STOP_MINUTES } from "./stop-cost";
const KEY = "aljja-shopping-v1";
export type Stored = { items: CartItem[]; lists: SavedList[]; settings: TravelSettings; initialized: boolean; example: boolean };
export function readState(catalog: Catalog, namespace = KEY): Stored | null {
  try {
    const raw = localStorage.getItem(namespace);
    if (!raw) return null;
    const state = JSON.parse(raw);
    if (!state || state.initialized !== true) return null;
    const lists: SavedList[] = Array.isArray(state.lists) ? state.lists.slice(0, 20)
      .filter((l: SavedList) => l && typeof l.id === "string" && typeof l.name === "string")
      .map((l: SavedList) => ({ ...l, name: l.name.slice(0, 40), items: validateItems(l.items, catalog) })) : [];
    return { initialized: true, example: state.example === true, items: validateItems(state.items, catalog), lists,
      settings: { mode: state.settings?.mode === "foot" ? "foot" : "car",
        fuelSource: state.settings?.fuelSource === "regional" ? "regional" : "custom",
        fuelPrice: Number.isFinite(state.settings?.fuelPrice) && state.settings.fuelPrice > 0 && state.settings.fuelPrice <= 10000 ? state.settings.fuelPrice : 0,
        efficiency: Number.isFinite(state.settings?.efficiency) && state.settings.efficiency >= 0.1 && state.settings.efficiency <= 100 ? state.settings.efficiency : 12,
        stopMinutes: Number.isFinite(state.settings?.stopMinutes) && state.settings.stopMinutes >= 0 && state.settings.stopMinutes <= MAX_STOP_MINUTES
          ? state.settings.stopMinutes : DEFAULT_STOP_MINUTES,
        hourlyTimeValue: Number.isFinite(state.settings?.hourlyTimeValue) && state.settings.hourlyTimeValue >= 0 && state.settings.hourlyTimeValue <= MAX_HOURLY_VALUE
          ? state.settings.hourlyTimeValue : 0 } };
  } catch { return null; }
}
export function writeState(state: Stored, namespace = KEY) {
  try { localStorage.setItem(namespace, JSON.stringify(state)); } catch { /* Storage can be unavailable. */ }
}
export function starterItems(catalog: Catalog): CartItem[] {
  return ["매일우유 오리지널(900ml)", "햇반(3개입)", "진라면 순한맛(5개입)"]
    .map(name => catalog.products.find(p => p.name === name))
    .filter(p => !!p)
    .map(p => ({ productId: p!.id, quantity: 1 }));
}

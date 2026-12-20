import { validateItems } from "./domain";
import type { Catalog, CartItem, SavedList, TravelSettings } from "./types";
import { MAX_HOURLY_VALUE, MAX_STOP_MINUTES } from "./stop-cost";
const KEY = "aljja-shopping-v1";
export type Stored = { items: CartItem[]; lists: SavedList[]; settings: TravelSettings; initialized: boolean; version?: number };
export function readState(catalog: Catalog, namespace = KEY): Stored | null {
  try {
    const raw = localStorage.getItem(namespace);
    if (!raw) return null;
    const state = JSON.parse(raw);
    if (!state || state.initialized !== true) return null;
    const lists: SavedList[] = Array.isArray(state.lists) ? state.lists.slice(0, 20)
      .filter((l: SavedList) => l && typeof l.id === "string" && typeof l.name === "string")
      .map((l: SavedList) => ({ ...l, name: l.name.slice(0, 40), items: validateItems(l.items, catalog) })) : [];
    return { initialized: true, version: 2, items: state.example === true ? [] : validateItems(state.items, catalog), lists,
      settings: { mode: state.settings?.mode === "foot" ? "foot" : "car",
        fuelSource: state.settings?.fuelSource === "regional" ? "regional" : "custom",
        fuelPrice: Number.isFinite(state.settings?.fuelPrice) && state.settings.fuelPrice > 0 && state.settings.fuelPrice <= 10000 ? state.settings.fuelPrice : 0,
        efficiency: state.version === 2 && Number.isFinite(state.settings?.efficiency) && state.settings.efficiency >= 0.1 && state.settings.efficiency <= 100 ? state.settings.efficiency : 0,
        stopMinutes: state.version === 2 && Number.isFinite(state.settings?.stopMinutes) && state.settings.stopMinutes >= 0 && state.settings.stopMinutes <= MAX_STOP_MINUTES
          ? state.settings.stopMinutes : 0,
        hourlyTimeValue: state.version === 2 && Number.isFinite(state.settings?.hourlyTimeValue) && state.settings.hourlyTimeValue >= 0 && state.settings.hourlyTimeValue <= MAX_HOURLY_VALUE
          ? state.settings.hourlyTimeValue : 0 } };
  } catch { return null; }
}
export function writeState(state: Stored, namespace = KEY) {
  try { localStorage.setItem(namespace, JSON.stringify({ ...state, version: 2 })); } catch { /* Storage can be unavailable. */ }
}

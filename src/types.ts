export type Point = { lat: number; lng: number };
export type Store = Point & {
  id: string; sourceName: string; name: string; shortName: string; address: string;
  locationSource: string; locationSourceName: string; locationAsOf: string;
  locationNote?: string; businessId?: string;
};
export type Place = Point & { id: string; name: string; address: string; category: string };
export type PlaceCatalog = {
  schemaVersion: number; source: string; sourceMonth: string; places: Place[];
};
export type Price = { price: number; date: string; sale: string; onePlusOne: string; comparable: boolean;
  source?: "local" | "partner" | "simulation"; sourceName?: string; availability?: "available" | "out" | "unknown"; stockObservedAt?: string };
export type Product = { id: string; name: string; maker: string; category: string; prices: Record<string, Price> };
export type Catalog = {
  schemaVersion: number; source: { name: string; url: string; sha256: string };
  observedDate: string; generatedAt: string; stores: Store[]; products: Product[];
  unavailableStoreIds?: string[];
};
export type CartItem = { productId: string; quantity: number };
export type TravelMode = "car" | "foot";
export type Segment = { meters: number; path: [number, number][]; snapMeters: number };
export type RouteMatrix = Record<string, Segment>;
export type Assignment = { productId: string; storeId: string; quantity: number; unitPrice: number;
  source?: "local" | "partner" | "simulation"; sourceName?: string; stockObservedAt?: string; availability?: "available" | "unknown" };
export type Plan = {
  id: string; storeIds: string[]; visitOrder: string[]; assignments: Assignment[];
  goodsCost: number; routeMeters: number | null; travelCost: number | null; stopCost: number; totalCost: number | null;
  routePath: [number, number][]; snapMeters: number; tripEnd: "origin" | "destination";
  baselineMeters: number | null; extraMeters: number | null;
};
export type TravelSettings = { mode: TravelMode; fuelPrice: number; efficiency: number; fuelSource: "regional" | "custom";
  stopMinutes?: number; hourlyTimeValue?: number };
export type SavedList = { id: string; name: string; items: CartItem[]; savedAt: string };

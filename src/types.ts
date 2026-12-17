export type Point = { lat: number; lng: number };
export type Store = Point & {
  id: string; sourceName: string; name: string; shortName: string; address: string;
  locationSource: string; locationSourceName: string; locationAsOf: string;
};
export type Price = { price: number; date: string; sale: string; onePlusOne: string; comparable: boolean };
export type Product = { id: string; name: string; maker: string; category: string; prices: Record<string, Price> };
export type Catalog = {
  schemaVersion: number; source: { name: string; url: string; sha256: string };
  observedDate: string; generatedAt: string; stores: Store[]; products: Product[];
};
export type CartItem = { productId: string; quantity: number };
export type TravelMode = "car" | "foot";
export type Segment = { meters: number; path: [number, number][]; snapMeters: number };
export type RouteMatrix = Record<string, Segment>;
export type Assignment = { productId: string; storeId: string; quantity: number; unitPrice: number };
export type Plan = {
  id: string; storeIds: string[]; visitOrder: string[]; assignments: Assignment[];
  goodsCost: number; routeMeters: number | null; travelCost: number | null; totalCost: number | null;
  routePath: [number, number][]; snapMeters: number;
};
export type TravelSettings = { mode: TravelMode; fuelPrice: number; efficiency: number; fuelSource: "regional" | "custom" };
export type SavedList = { id: string; name: string; items: CartItem[]; savedAt: string };

import type { Catalog, Plan, TravelSettings } from "./types";
import type { PurchaseComparison } from "./domain";
import { surveyAge } from "./survey-policy";

export type CostDecision = {
  goodsSaving: number;
  extraTravelCost: number;
  extraStopCost: number;
  netSaving: number;
  travelBudget: number;
  extraDistanceKm: number | null;
};

// All differences are relative to the best complete single-store plan.
export function costDecision(comparison: PurchaseComparison): CostDecision | null {
  const { single, split } = comparison;
  if (!single || !split || single.totalCost === null || split.totalCost === null ||
    single.travelCost === null || split.travelCost === null) return null;
  const goodsSaving = single.goodsCost - split.goodsCost;
  const extraTravelCost = split.travelCost - single.travelCost;
  const extraStopCost = split.stopCost - single.stopCost;
  return { goodsSaving, extraTravelCost, extraStopCost,
    netSaving: single.totalCost - split.totalCost, travelBudget: goodsSaving - extraStopCost,
    extraDistanceKm: single.extraMeters === null || split.extraMeters === null ? null :
      (split.extraMeters - single.extraMeters) / 1000 };
}

export type PurchaseCheck = {
  productId: string; storeId: string; productName: string; storeName: string; quantity: number;
  priceDate: string | null; historical: boolean; stock: "confirmed" | "unknown" | "simulation";
};

// Assess the same records used by the selected plan. A price observation alone
// does not establish availability; simulated stock is kept separate from checks.
export function purchaseChecks(plan: Plan, catalog: Catalog, now: number): PurchaseCheck[] {
  const products = new Map(catalog.products.map(p => [p.id, p]));
  const stores = new Map(catalog.stores.map(s => [s.id, s]));
  return plan.assignments.map(a => {
    const product = products.get(a.productId);
    const record = product?.prices[a.storeId];
    return { productId: a.productId, storeId: a.storeId, quantity: a.quantity,
      productName: product?.name ?? a.productId, storeName: stores.get(a.storeId)?.name ?? a.storeId,
      priceDate: record?.date ?? null,
      historical: !!record && !record.source && surveyAge(record.date, now) === "historical",
      stock: record?.source === "simulation" ? "simulation" :
        a.availability === "available" ? "confirmed" : "unknown" };
  });
}

export function travelBudgetDistance(decision: CostDecision, settings: TravelSettings): number | null {
  if (settings.mode !== "car" || decision.travelBudget <= 0 || !Number.isFinite(settings.fuelPrice) ||
    !Number.isFinite(settings.efficiency) || settings.fuelPrice <= 0 || settings.efficiency <= 0) return null;
  return decision.travelBudget * settings.efficiency / settings.fuelPrice;
}

import type { TravelSettings } from "./types";

export const MAX_STOP_MINUTES = 120;
export const MAX_HOURLY_VALUE = 1000000;

// Only the extra stop time relative to a one-store plan is valued.
// This is a comparison value, not a payment or measured travel time.
export function extraStopCost(storeCount: number, settings: TravelSettings): number {
  const minutes = settings.stopMinutes ?? 0;
  const hourly = settings.hourlyTimeValue ?? 0;
  if (!Number.isFinite(minutes) || minutes < 0 || minutes > MAX_STOP_MINUTES ||
      !Number.isFinite(hourly) || hourly < 0 || hourly > MAX_HOURLY_VALUE) return 0;
  return Math.round(Math.max(0, storeCount - 1) * minutes * hourly / 60);
}

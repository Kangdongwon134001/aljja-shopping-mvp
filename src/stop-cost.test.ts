import { describe, expect, it } from "vitest";
import { extraStopCost } from "./stop-cost";
import type { TravelSettings } from "./types";

const base: TravelSettings = { mode: "foot", fuelPrice: 0, efficiency: 12, fuelSource: "custom" };

describe("extra stop time", () => {
  it("is optional and charges only visits beyond the first", () => {
    expect(extraStopCost(3, base)).toBe(0);
    const valued = { ...base, stopMinutes: 5, hourlyTimeValue: 10000 };
    expect(extraStopCost(1, valued)).toBe(0);
    expect(extraStopCost(2, valued)).toBe(833);
    expect(extraStopCost(3, valued)).toBe(1667);
  });
  it("rejects invalid or excessive settings", () => {
    for (const values of [{ stopMinutes: -1 }, { stopMinutes: 121 }, { hourlyTimeValue: Infinity },
      { hourlyTimeValue: -1 }, { hourlyTimeValue: 1000001 }]) {
      expect(extraStopCost(2, { ...base, stopMinutes: 5, hourlyTimeValue: 10000, ...values })).toBe(0);
    }
  });
});

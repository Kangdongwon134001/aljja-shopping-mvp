import { describe, expect, it } from "vitest";
import { applyOperationalPolicy, applySurveyPolicy, surveyAge } from "./survey-policy";
import type { Catalog } from "./types";

const now = Date.parse("2026-12-18T12:00:00+09:00");
const price = (date: string) => ({ date, price: 1000, comparable: true, sale: "", onePlusOne: "" });
const catalog = { observedDate: "2026-11-20", products: [{ id: "milk", prices: {
  old: price("2026-11-20"), recent: price("2026-12-18"), future: price("2026-12-19"),
  local: { ...price("2026-12-18T01:00:00Z"), source: "local" },
} }] } as unknown as Catalog;

describe("survey age policy", () => {
  it("requires a fresh direct or partner observation for operational comparisons", () => {
    const result = applyOperationalPolicy(catalog, now).products[0].prices;
    expect(result.old.comparable).toBe(false);
    expect(result.recent.comparable).toBe(false);
    expect(result.local.comparable).toBe(true);
    const withPartner = { ...catalog, products: [{ ...catalog.products[0], prices: {
      expired: { ...price("2026-12-16T00:00:00Z"), source: "partner" as const },
      future: { ...price("2026-12-19T00:00:00Z"), source: "partner" as const },
      simulation: { ...price("2026-12-18T01:00:00Z"), source: "simulation" as const },
    } }] };
    const prices = applyOperationalPolicy(withPartner, now).products[0].prices;
    expect(prices.expired.comparable).toBe(false);
    expect(prices.future.comparable).toBe(false);
    expect(prices.simulation.comparable).toBe(false);
  });
  it("uses Korean dates and excludes invalid or future dates", () => {
    expect(surveyAge("2026-12-04", now)).toBe("current");
    expect(surveyAge("2026-12-03", now)).toBe("historical");
    expect(surveyAge("2026-12-19", now)).toBe("invalid");
    expect(surveyAge("2026-02-30", now)).toBe("invalid");
  });

  it("requires opt-in for old surveys and preserves locally checked prices", () => {
    const normal = applySurveyPolicy(catalog, now, false).products[0].prices;
    const historical = applySurveyPolicy(catalog, now, true).products[0].prices;
    expect(normal.old.comparable).toBe(false);
    expect(normal.recent.comparable).toBe(true);
    expect(normal.local.comparable).toBe(true);
    expect(historical.old.comparable).toBe(true);
    expect(historical.future.comparable).toBe(false);
    expect(catalog.products[0].prices.old.comparable).toBe(true);
  });
});

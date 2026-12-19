import { describe, expect, it } from "vitest";
import { activeOffers, koreanDate, offers, offerSource } from "./offers";

describe("official leaflet offers", () => {
  it("uses Korean calendar dates at the validity boundaries", () => {
    expect(koreanDate(Date.parse("2026-12-16T15:00:00Z"))).toBe("2026-12-17");
    expect(activeOffers(Date.parse("2026-12-16T14:59:59Z"))).toHaveLength(0);
    expect(activeOffers(Date.parse("2026-12-17T00:00:00+09:00"))).toHaveLength(5);
    expect(activeOffers(Date.parse("2026-12-20T23:59:59+09:00"))).toHaveLength(5);
    expect(activeOffers(Date.parse("2026-12-21T00:00:00+09:00"))).toHaveLength(2);
    expect(activeOffers(Date.parse("2026-12-24T00:00:00+09:00"))).toHaveLength(0);
  });

  it("records a source and valid dates and prices for every offer", () => {
    expect(new URL(offerSource.url).protocol).toBe("https:");
    expect(new Set(offers.map(o => o.id)).size).toBe(offers.length);
    for (const offer of offers) {
      expect(offer.from <= offer.through).toBe(true);
      expect(offer.price).toBeGreaterThan(0);
      expect(offer.condition.length).toBeGreaterThan(0);
    }
  });
});

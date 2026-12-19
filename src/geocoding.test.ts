import { afterEach, describe, expect, it, vi } from "vitest";
import { parseGeocodingConfig, searchAddress } from "./geocoding";

const config = { schemaVersion: 1 as const, endpoint: "https://example.com/search", provider: "시험 제공자",
  privacyUrl: "https://example.com/privacy", policyUrl: "https://example.com/policy" };
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("address search", () => {
  it("requires HTTPS and explicit provider information", () => {
    expect(parseGeocodingConfig(config)).toEqual(config);
    expect(parseGeocodingConfig({ schemaVersion: 1, endpoint: null })).toBeNull();
    expect(() => parseGeocodingConfig({ ...config, endpoint: "https://nominatim.openstreetmap.org/search" })).toThrow();
    expect(() => parseGeocodingConfig({ ...config, endpoint: "http://example.com" })).toThrow();
    expect(() => parseGeocodingConfig({ ...config, provider: "" })).toThrow();
  });
  it("caches repeated searches, throttles new ones and rejects invalid coordinates", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-20T00:00:00Z"));
    const fetcher = vi.fn().mockResolvedValue({ ok: true, json: async () => [
      { lat: "37.44", lon: "126.8", display_name: "시흥" },
      { lat: "999", lon: "126.8", display_name: "잘못된 위치" },
    ] });
    vi.stubGlobal("fetch", fetcher);
    const first = await searchAddress(config, "시흥 은계");
    expect(first).toHaveLength(1);
    expect(await searchAddress(config, "시흥  은계")).toEqual(first);
    await expect(searchAddress(config, "시흥 장현")).rejects.toThrow("rate");
    vi.advanceTimersByTime(1100);
    await searchAddress(config, "시흥 장현");
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});

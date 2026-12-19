import { describe, expect, it } from "vitest";
import { parseMapTiles } from "./map-tiles";

const config = { schemaVersion: 1, enabled: true, urlTemplate: "https://tiles.example/{z}/{x}/{y}.png",
  attributionName: "지도 제공자", attributionUrl: "https://example.com/license", maxZoom: 19 };

describe("map tile configuration", () => {
  it("accepts switchable HTTPS providers and permits disabling tiles", () => {
    expect(parseMapTiles(config)).toEqual(config);
    expect(parseMapTiles({ schemaVersion: 1, enabled: false })).toBeNull();
  });
  it("rejects unsafe or incomplete settings", () => {
    expect(() => parseMapTiles({ ...config, urlTemplate: "http://tiles.example/{z}/{x}/{y}" })).toThrow();
    expect(() => parseMapTiles({ ...config, attributionUrl: "javascript:alert(1)" })).toThrow();
    expect(() => parseMapTiles({ ...config, urlTemplate: "https://tiles.example/{z}" })).toThrow();
    expect(() => parseMapTiles({ ...config, maxZoom: 50 })).toThrow();
  });
});

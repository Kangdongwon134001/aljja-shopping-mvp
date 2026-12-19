import { describe, expect, it } from "vitest";
import { overviewFrame, parseOverviewIndex, visibleOverviewShards } from "./overview-map";

const index = { version: 2 as const, bounds: [37, 126, 38, 127] as [number, number, number, number], xScale: .8,
  shardSize: 3, shards: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }] };

describe("overview regions", () => {
  it("validates the index and rejects unsafe shard coordinates", () => {
    expect(parseOverviewIndex(index)).toEqual(index);
    expect(() => parseOverviewIndex({ ...index, shards: [{ x: -1, y: 0 }] })).toThrow();
    expect(() => parseOverviewIndex({ ...index, xScale: 0 })).toThrow();
  });
  it("loads only shards intersecting the view and rejects points outside the bounds", () => {
    const frame = overviewFrame(index, { lat: 37.98, lng: 126.02 }, [], { width: 480, height: 160 })!;
    expect(visibleOverviewShards(index, frame)).toEqual(["0-0"]);
    expect(overviewFrame(index, { lat: 36, lng: 126 }, [], { width: 480, height: 160 })).toBeNull();
  });
});

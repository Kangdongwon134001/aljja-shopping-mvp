import { describe, expect, it } from "vitest";
import { searchLocalAddresses } from "./local-address";
import type { Place } from "./types";

const places: Place[] = [
  { id: "a", name: "은계 마트", address: "시흥시 은계중앙로 10", lat: 37.4, lng: 126.8, category: "마트" },
  { id: "b", name: "다른 마트", address: "부천시 중앙로 20", lat: 37.5, lng: 126.7, category: "마트" },
];

describe("local address search", () => {
  it("matches all terms in name and address and deduplicates IDs", () => {
    expect(searchLocalAddresses("시흥시 은계중앙로", [...places, places[0]]).map(p => p.id)).toEqual(["a"]);
    expect(searchLocalAddresses("시흥시 부천시", places)).toEqual([]);
    expect(searchLocalAddresses(" ", places)).toEqual([]);
  });
});

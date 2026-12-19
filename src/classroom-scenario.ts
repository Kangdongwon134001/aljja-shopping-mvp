import type { Catalog, Price, Store } from "./types";

export const CLASSROOM_SCENARIOS = ["split", "single", "stock"] as const;
export type ClassroomScenario = typeof CLASSROOM_SCENARIOS[number];
export const SCENARIO_LABELS: Record<ClassroomScenario, string> = {
  split: "나눠 사기 유리", single: "한 곳 구매 유리", stock: "품절 대안 찾기",
};
export const CLASSROOM_STORAGE = "aljja-classroom-v1-";
export const CLASSROOM_FUEL = 1600;
export const CLASSROOM_ITEMS = ["c45caa54d0e24ad1fcab", "5cf571e18fb53b1863f2", "fb31baa40a527cd6e76d", "9c0eec79454f3efe8124"];

// Coordinates are road-network nodes. The stores at these points are fictional.
const stores: Store[] = [
  { id: "class-a", name: "가상 A마트 은계점", shortName: "A마트", lat: 37.441604, lng: 126.804544 },
  { id: "class-b", name: "가상 B마켓 북점", shortName: "B마켓", lat: 37.447000, lng: 126.813084 },
  { id: "class-c", name: "가상 C슈퍼 남점", shortName: "C슈퍼", lat: 37.432070, lng: 126.812169 },
].map(store => ({ ...store, sourceName: "과제용 가상 점포", address: "시흥 은계 모의 지역",
  locationSource: "https://www.openstreetmap.org/copyright", locationSourceName: "도로망 좌표 참고",
  locationAsOf: "모의 설정", locationNote: "점포의 이름과 영업 정보는 가상입니다." }));

// The four featured products have explicit prices, in A/B/C order.
const featuredPrices: Record<ClassroomScenario, number[][]> = {
  split: [[2700, 5100, 5200, 11200], [4300, 7500, 2700, 6100], [3300, 6300, 3900, 8900]],
  single: [[2600, 4700, 2900, 6500], [3000, 5300, 3400, 7200], [3200, 5500, 3800, 7900]],
  stock: [[2700, 5100, 5200, 11200], [3200, 7500, 2700, 6100], [3300, 6300, 3900, 8900]],
};

export function parseClassroomScenario(value: string | null): ClassroomScenario {
  return CLASSROOM_SCENARIOS.find(s => s === value) ?? "split";
}

export function classroomCatalog(base: Catalog, scenario: ClassroomScenario): Catalog {
  const products = base.products.map(product => {
    const reference = Object.values(product.prices).filter(p => p.comparable && Number.isFinite(p.price) && p.price > 0)
      .map(p => p.price).sort((a, b) => a - b);
    if (!reference.length) return { ...product, prices: {} };
    const median = reference[Math.floor((reference.length - 1) / 2)];
    const featured = CLASSROOM_ITEMS.indexOf(product.id);
    const hash = [...product.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 0);
    const prices: Record<string, Price> = {};
    stores.forEach((store, index) => {
      const factor = [0.92, 1.04, 0.98][(index + hash % 3) % 3];
      const price = featured >= 0 ? featuredPrices[scenario][index][featured] : Math.max(10, Math.round(median * factor / 10) * 10);
      const out = scenario === "stock" && store.id === "class-a" && product.id === CLASSROOM_ITEMS[0];
      prices[store.id] = { price, date: "2026-12-06", sale: "", onePlusOne: "", comparable: !out,
        source: "simulation", sourceName: "과제용 모의 조건", availability: out ? "out" : "available" };
    });
    return { ...product, prices };
  });
  return { ...base, stores: stores.map(s => ({ ...s })), products, unavailableStoreIds: [],
    source: { name: "과제용 모의 데이터", url: base.source.url, sha256: base.source.sha256 },
    observedDate: "2026-12-06", generatedAt: "2026-12-06" };
}

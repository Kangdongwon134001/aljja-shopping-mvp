import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { groupProductTypes, productType } from "./product-types";
import type { Catalog } from "./types";

const catalog = JSON.parse(readFileSync("public/data/catalog.json", "utf8")) as Catalog;
const type = (name: string) => productType({ name, category: "기타" });

describe("product types", () => {
  it("groups brands and sizes while separating similarly named products", () => {
    expect(type("매일우유 오리지널(900ml)").id).toBe(type("서울우유 흰우유(1L)").id);
    expect(type("진라면 순한맛(5개입)").id).toBe(type("신라면(5개입)").id);
    expect(type("우유식빵(330g)").label).toBe("식빵");
    expect(type("서울우유 버터(450g)").label).toBe("버터");
    expect(type("스타벅스 네스프레소 하우스 블렌드(57g)").label).toBe("네스프레소 캡슐");
    expect(type("스프라이트(1.5L)").label).toBe("사이다");
    expect(type("카누 돌체구스토 하우스 블렌드(112g)").id).not.toBe(type("스타벅스 네스프레소(57g)").id);
  });
  it("keeps every catalog product in exactly one type and honors category filters", () => {
    const groups = groupProductTypes(catalog.products, "추천");
    const ids = groups.flatMap(g => g.products.map(p => p.id));
    expect(ids).toHaveLength(catalog.products.length);
    expect(new Set(ids).size).toBe(catalog.products.length);
    expect(groups.slice(0, 4).map(g => g.label)).toEqual(["우유", "즉석밥", "라면", "달걀"]);
    const dairy = groupProductTypes(catalog.products, "유제품");
    expect(dairy.every(g => g.category === "유제품")).toBe(true);
    expect(dairy.some(g => g.label === "버터롤")).toBe(false);
  });
  it("retains distinct names for unknown products instead of combining unrelated items", () => {
    expect(type("새상품 A(1개)").id).toBe(type("새상품 A(2개)").id);
    expect(type("새상품 A(1개)").id).not.toBe(type("새상품 B(1개)").id);
  });
});

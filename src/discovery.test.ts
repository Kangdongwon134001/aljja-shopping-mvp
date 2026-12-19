import { describe, expect, it } from "vitest";
import { discoveryProducts } from "./discovery";
import type { Product } from "./types";

const make = (id: string, name: string, category: string): Product => ({ id, name, category, maker: "", prices: {} });
const products = [make("m1", "매일우유 오리지널(900ml)", "유제품"), make("m2", "서울우유(1L)", "유제품"),
  make("r", "햇반(3개입)", "쌀·밥"), make("n", "진라면 순한맛(5개입)", "면·간편식"), make("e", "계란(15개)", "신선식품")];

describe("local discovery", () => {
  it("shows nearby records in a varied order and excludes unrecorded products from recommendations", () => {
    const result = discoveryProducts(products, "추천", "", null, new Set(["m1", "m2", "r", "n"]), [products[0].name]);
    expect(result.map(product => product.id)).toEqual(["m1", "r", "n", "m2"]);
  });
  it("searches the full catalog and respects saved products", () => {
    expect(discoveryProducts(products, "전체", "진라면", null, new Set()).map(product => product.id)).toContain("n");
    expect(discoveryProducts(products, "전체", "진라면", new Set(["e"]), new Set())).toEqual([]);
    expect(discoveryProducts(products, "전체", "", new Set(["e"]), new Set()).map(product => product.id)).toEqual(["e"]);
    expect(discoveryProducts(products, "유제품", "", null, new Set()).map(product => product.id)).toEqual(["m1", "m2"]);
  });
});

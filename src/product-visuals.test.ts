import { describe, expect, it } from "vitest";
import { productGroup, productVisual } from "./product-visuals";

const product = (name: string, category = "기타") => ({ name, category });
describe("product photos and shelf groups", () => {
  it("uses a package photo only for its matching product and flavour", () => {
    expect(productVisual(product("매일우유 오리지널(900ml)"))).toEqual({ key: "maeil-milk", kind: "package" });
    expect(productVisual(product("햇반(3개입)"))).toEqual({ key: "hetbahn", kind: "package" });
    expect(productVisual(product("진라면 순한맛(5개입)"))).toEqual({ key: "jin-mild", kind: "package" });
    expect(productVisual(product("오리온 초코파이(18개입)"))).toEqual({ key: "chocopie", kind: "package" });
    expect(productVisual(product("매일우유 저지방 1%(900ml)"))).toBeNull();
    expect(productVisual(product("농심 신라면 큰사발면(114g)"))).toBeNull();
    expect(productVisual(product("행복한콩 부침두부(300g)"))).toBeNull();
  });
  it("groups products and leaves unknown photos empty", () => {
    expect(productGroup(product("진라면 순한맛(5개입)"))).toBe("면·간편식");
    expect(productGroup(product("행복한콩 부침두부(300g)"))).toBe("신선식품");
    expect(productGroup(product("메디안 치석 치약 오리지널(3개)"))).toBe("생활용품");
    expect(productVisual(product("듀라셀 울트라 알카라인 건전지 AA(4개입)"))).toEqual({ key: "battery", kind: "representative" });
    expect(productVisual(product("미정당 쌀 국물떡볶이(401g)"))).toBeNull();
    expect(productVisual(product("분류되지 않은 상품"))).toBeNull();
  });
});

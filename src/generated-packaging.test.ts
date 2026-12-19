import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import files from "./data/generated-packaging.json";
import { generatedPackagingFile } from "./generated-packaging";
import type { Catalog } from "./types";

const catalog = JSON.parse(readFileSync("public/data/catalog.json", "utf8")) as Catalog;
const example = (name: string) => generatedPackagingFile({ name, category: "기타" });

describe("generated packaging examples", () => {
  it("has a packaged image for every catalog product", () => {
    const missing = catalog.products.filter(product => !generatedPackagingFile(product));
    expect(missing.map(product => product.name)).toEqual([]);
  });

  it("ships every mapped WebP image exactly once", () => {
    const paths = Object.values(files);
    expect(new Set(paths).size).toBe(paths.length);
    for (const file of paths) {
      expect(file).toMatch(/^sheet-\d{2}-\d{2}\.webp$/);
      expect(existsSync("public/generated-packaging/" + file), file).toBe(true);
    }
  });

  it("selects variants from the product name and leaves unknown products unillustrated", () => {
    expect(example("저지방 우유(900ml)")).toBe(files["우유:저지방"]);
    expect(example("매일우유 저지방 1%(900ml)")).toBe(files["우유:저지방1"]);
    expect(example("덴마크 산양우유(750ml)")).toBe(files["우유:산양"]);
    expect(example("매일 소화가 잘되는 우유(930ml)")).toBe(files["우유:소화"]);
    expect(example("오뚜기 참깨라면 컵(110g)")).toBe(files["라면:참깨"]);
    expect(example("삼양라면 큰사발면(114g)")).toBe(files["라면:컵"]);
    expect(example("백설 갈색설탕(1kg)")).toBe(files["설탕:갈색"]);
    expect(example("삼다수(2L*6개)")).toBe(files["생수:묶음"]);
    expect(example("고춧가루(500g)")).toBe(files["고춧가루"]);
    expect(example("처음 보는 새상품(1개)")).toBeNull();
  });
});

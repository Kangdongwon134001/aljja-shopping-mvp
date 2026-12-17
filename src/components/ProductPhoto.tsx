import { useState } from "react";
import { photoUrl, productVisual } from "../product-visuals";
import type { Product } from "../types";
import { PackagePlaceholder } from "./PackagePlaceholder";

const cutouts = new Set(["maeil-milk", "hetbahn", "jin-mild", "jin-spicy", "shin", "ansung", "eggs", "chocopie"]);

export function ProductPhoto({ product, size = "card" }: { product: Pick<Product, "name" | "category">; size?: "card" | "thumb" }) {
  const visual = productVisual(product);
  const [failed, setFailed] = useState(false);
  const key = visual?.key;
  return <span className={"product-photo photo-" + size + (visual?.kind === "package" ? " photo-package" : "") +
    (key && cutouts.has(key) ? " photo-cutout" : "")}>
    {key && !failed ? <>
      <img src={photoUrl(key)} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)}/>
      {size === "card" && <span className="photo-label">{visual?.kind === "package" ? "포장 참고" : "대표 사진"}</span>}
    </> : <span className="photo-empty"><PackagePlaceholder product={product}/>{size === "card" && <small>포장 사진 없음</small>}</span>}
  </span>;
}

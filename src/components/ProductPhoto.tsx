import { useState } from "react";
import { generatedPackagingFile, generatedPackagingUrl } from "../generated-packaging";
import { photoUrl, productVisual } from "../product-visuals";
import type { Product } from "../types";
import { PackagePlaceholder } from "./PackagePlaceholder";

const cutouts = new Set(["maeil-milk", "hetbahn", "jin-mild", "jin-spicy", "shin", "ansung", "eggs", "chocopie"]);

export function ProductPhoto({ product, size = "card" }: { product: Pick<Product, "name" | "category">; size?: "card" | "thumb" }) {
  const visual = productVisual(product);
  const [failedUrls, setFailedUrls] = useState<Set<string>>(() => new Set());
  const originalUrl = visual ? photoUrl(visual.key) : null;
  const generatedFile = generatedPackagingFile(product);
  const generatedUrl = generatedFile ? generatedPackagingUrl(generatedFile) : null;
  const source = originalUrl && !failedUrls.has(originalUrl) ? originalUrl
    : generatedUrl && !failedUrls.has(generatedUrl) ? generatedUrl : null;
  const isGenerated = !!source && source === generatedUrl;
  const isOriginal = !!source && source === originalUrl;
  const label = isGenerated ? "AI 포장 예시" : visual?.kind === "package" ? "포장 참고" : "대표 사진";
  return <span className={"product-photo photo-" + size +
    (isGenerated ? " photo-generated" : "") +
    (isOriginal && visual?.kind === "package" ? " photo-package" : "") +
    (isOriginal && visual && cutouts.has(visual.key) ? " photo-cutout" : "")} title={source ? label : undefined}>
    {source ? <>
      <img key={source} src={source} alt="" loading="lazy" decoding="async"
        onError={() => setFailedUrls(previous => new Set(previous).add(source))}/>
      {size === "card" && <span className="photo-label">{label}</span>}
      {size === "thumb" && isGenerated && <span className="photo-label photo-ai-thumb">AI</span>}
    </> : <span className="photo-empty"><PackagePlaceholder product={product}/>{size === "card" && <small>포장 사진 없음</small>}</span>}
  </span>;
}

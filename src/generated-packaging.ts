import files from "./data/generated-packaging.json";
import { productType } from "./product-types";
import type { Product } from "./types";

// These are illustrative packages for a product type, never brand photographs.
const packagingFiles: Record<string, string> = files;

export function generatedPackagingFile(product: Pick<Product, "name" | "category">): string | null {
  const id = productType(product).id;
  const name = product.name;
  let variant = "";
  if (id === "우유") {
    if (/무항생제/.test(name)) variant = "무항생제";
    else if (/산양/.test(name)) variant = "산양";
    else if (/소화가 잘되는|락토프리/.test(name)) variant = "소화";
    else if (/저지방\s*1\s*%/.test(name)) variant = "저지방1";
    else if (/저지방|무지방/.test(name)) variant = "저지방";
    else if (/맛있는우유/.test(name)) variant = "맛있는";
    else if (/흰우유/.test(name)) variant = "흰우유";
    else if (/후레쉬/.test(name)) variant = "후레쉬";
  }
  if (id === "두유") variant = /달콤|베지밀 비|삼육두유 B/.test(name) ? "달콤" : "일반";
  if (id === "라면") {
    if (/참깨라면/.test(name)) variant = "참깨";
    else if (/사발|컵|왕뚜껑/.test(name)) variant = /매운|신라면|열라면/.test(name) ? "컵매운맛" : "컵";
    else if (/순한맛|안성탕면/.test(name)) variant = "순한맛";
    else if (/너구리/.test(name)) variant = "해물";
    else if (/매운맛|열라면|틈새라면|신라면/.test(name)) variant = "봉지매운";
  }
  if (id === "달걀" && /유정란|동물복지|목초란/.test(name)) variant = "유정란";
  if (id === "커피믹스" && /화이트골드/.test(name)) variant = "화이트";
  if (id === "쌀" && /현미/.test(name)) variant = "현미";
  if (id === "설탕") {
    variant = /흑설탕|흑당/.test(name) ? "흑색" : /갈색|브라운/.test(name) ? "갈색" : "백색";
  }
  if (id === "식용유") variant = /올리브/.test(name) ? "올리브" : "일반";
  if (id === "과자") {
    if (/에너지바/.test(name)) variant = "에너지바";
    else if (/꿀호떡/.test(name)) variant = "꿀호떡";
    else if (/생크림케이크/.test(name)) variant = "크림케이크";
    else if (/약과/.test(name)) variant = "약과";
    else if (/새우깡/.test(name)) variant = "새우";
    else if (/포카칩|포테토칩/.test(name)) variant = "감자칩";
    else if (/비스킷/.test(name)) variant = "비스킷";
  }
  if (id === "즉석밥") variant = /\d+\s*개입|\d+\s*개\)/.test(name) ? "묶음" : "낱개";
  if (id === "생수") variant = /\*\s*\d+\s*개|\d+\s*개입/.test(name) ? "묶음" : "낱개";
  if (id === "아이스크림") {
    if (/돼지바|메로나|바밤바/.test(name)) variant = "바";
    else if (/투게더/.test(name)) variant = "통";
  }
  return (variant && packagingFiles[id + ":" + variant]) || packagingFiles[id] || null;
}

export function generatedPackagingUrl(file: string) {
  return import.meta.env.BASE_URL + "generated-packaging/" + file;
}

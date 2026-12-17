import credits from "./data/photo-credits.json";
import type { Product } from "./types";

export const shelfGroups = ["추천", "전체", "유제품", "쌀·밥", "면·간편식", "신선식품", "음료", "간식", "조미료", "생활용품", "기타"] as const;
export type ShelfGroup = typeof shelfGroups[number];
export type ProductVisual = { key: keyof typeof credits; kind: "package" | "representative" };
export const photoCredits = credits;

// Use a food package only when the brand and product match. Household
// essentials and eggs may use a clearly labelled representative photo.
export function productVisual(product: Pick<Product, "name" | "category">): ProductVisual | null {
  const n = product.name;
  if (/^매일우유 오리지널\(900ml\)$/.test(n)) return { key: "maeil-milk", kind: "package" };
  if (/^햇반\((210g|3개입|6개입)\)$/.test(n)) return { key: "hetbahn", kind: "package" };
  if (/^진라면\s*순한맛/.test(n)) return { key: "jin-mild", kind: "package" };
  if (/^진라면\s*매운맛/.test(n)) return { key: "jin-spicy", kind: "package" };
  if (/^신라면\(/.test(n)) return { key: "shin", kind: "package" };
  if (/^안성탕면\(/.test(n)) return { key: "ansung", kind: "package" };
  if (/^오리온 초코파이\(/.test(n)) return { key: "chocopie", kind: "package" };
  const key: keyof typeof credits | null =
    /물티슈|손소독티슈/.test(n) ? "wipes" :
    /칫솔|미세모/.test(n) ? "toothbrush" :
    /치약|파워쉴드 블루더블민트/.test(n) ? "toothpaste" :
    /리스테린|가그린|구강청결/.test(n) ? "mouthwash" :
    /건전지|알카라인/.test(n) ? "battery" :
    /호일/.test(n) && !/종이호일/.test(n) ? "foil" :
    /크린랩\(|쿠킹랩|비닐랩/.test(n) ? "wrap" :
    /생리대|바디피트|쏘피/.test(n) ? "sanitary-pad" :
    /기저귀/.test(n) ? "diaper" :
    /계란|달걀|유정란/.test(n) ? "eggs" : null;
  return key ? { key, kind: "representative" } : null;
}

export function productGroup(product: Pick<Product, "name" | "category">): ShelfGroup {
  const n = product.name;
  if (/세탁|섬유유연제|치약|칫솔|미세모|샴푸|화장지|물티슈|청소포|건전지|호일|린스|바디워시|로션|밴드|가그린|리스테린|물걸레|크린랩|생리대|기저귀|고무장갑|파워쉴드|손소독/.test(n) || product.category === "생활용품") return "생활용품";
  if (/햇반|볶음밥|쌀\(|쌀 특|쌀\s|진쌀|금물쌀/.test(n) && !/떡볶이/.test(n) || product.category === "쌀·즉석밥") return "쌀·밥";
  if ((/우유|두유|치즈|요거트|요구르트|불가리스|버터/.test(n) && !/롤|아몬드|쿠키/.test(n)) || product.category === "유제품") return "유제품";
  if (/라면|라멘|냉면|우동|국수|만두|카레|짜장|파스타|너구리|죽/.test(n) || product.category === "면·간편식") return "면·간편식";
  if (/계란|달걀|유정란|두부|김치|삼겹살|돼지고기|훈제오리|콩나물|소시지|베이컨|어묵|햄/.test(n)) return "신선식품";
  if (/커피|맥심|카누|주스|콜라|사이다|탄산수|녹차|현미차|음료|삼다수|아이시스|생수|드링크/.test(n) || product.category === "음료") return "음료";
  if (/간장|설탕|식용유|참기름|고추장|된장|식초|소금|카놀라유|마요네즈|밀가루|벌꿀/.test(n) || product.category === "조미료") return "조미료";
  if (/과자|새우깡|초코|비스킷|쿠키|파이|캔디|젤리|빵|모닝롤|감자칩|아이스크림|월드콘|메로나|돼지바|호떡|버터롤/.test(n) || product.category === "간식") return "간식";
  return "기타";
}

export function photoUrl(key: ProductVisual["key"]) {
  return import.meta.env.BASE_URL + "photos/" + key + ".webp";
}

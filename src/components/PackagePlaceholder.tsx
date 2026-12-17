import type { Product } from "../types";

type Shape = "bottle" | "carton" | "bag" | "can" | "tray" | "jar" | "roll" | "box";

function shapeFor(product: Pick<Product, "name" | "category">): Shape {
  const n = product.name;
  if (/화장지|두루마리|키친타월/.test(n)) return "roll";
  if (/참치|통조림|캔/.test(n)) return "can";
  if (/두부|계란|달걀|치즈|햄|삼겹살|김치|고기/.test(n)) return "tray";
  if (/된장|고추장|마요네즈|잼|꿀|버터/.test(n) && !/롤|쿠키|아몬드/.test(n)) return "jar";
  if (/우유|두유|주스|우유팩/.test(n)) return "carton";
  if (/생수|삼다수|아이시스|음료|콜라|사이다|기름|참기름|간장|식초|샴푸|세제|워시|로션/.test(n)) return "bottle";
  if (/라면|라멘|너구리|만두|과자|깡|파이|쌀|가루|커피|젤리|김|봉/.test(n)) return "bag";
  return "box";
}

// A neutral illustration identifies the package shape without inventing a brand.
export function PackagePlaceholder({ product }: { product: Pick<Product, "name" | "category"> }) {
  const shape = shapeFor(product);
  return <svg className="package-placeholder" viewBox="0 0 100 100" aria-hidden="true">
    <ellipse cx="50" cy="88" rx="28" ry="5" fill="#405c4830"/>
    <g stroke="#566e5e" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
      {shape === "bottle" && <>
        <path d="M42 13h16v11c0 5 10 10 10 19v36c0 6-4 9-9 9H41c-5 0-9-3-9-9V43c0-9 10-14 10-19z" fill="#d6e4d2"/>
        <rect x="40" y="11" width="20" height="10" rx="3" fill="#78977d"/>
        <path d="M33 46h34v24H33z" fill="#f8f3e2"/>
      </>}
      {shape === "carton" && <>
        <path d="M34 27l9-13h18l8 13v54l-12 7H34z" fill="#dbe7dd"/>
        <path d="M34 27h23l12 0-8-13H43z" fill="#b8d0bc"/>
        <path d="M57 27v61l12-7V27z" fill="#a9c4ae"/>
        <path d="M34 46h23v24H34z" fill="#f8f3e2"/>
      </>}
      {shape === "bag" && <>
        <path d="M28 17l7 3 7-3 8 3 8-3 8 3 12-3-3 14 2 46 3 9-11-2-10 3-10-3-11 3-11-2 3-10-1-44z" fill="#d5e3d2"/>
        <path d="M29 31h46l1 32H29z" fill="#f2dfb3"/>
        <path d="M28 23h48M28 79h49" fill="none"/>
      </>}
      {shape === "can" && <>
        <path d="M29 29v48c0 8 42 8 42 0V29z" fill="#c8dbc9"/>
        <ellipse cx="50" cy="29" rx="21" ry="7" fill="#edf1e8"/>
        <path d="M30 44h40v22H30z" fill="#f8f3e2"/>
      </>}
      {shape === "tray" && <>
        <rect x="17" y="31" width="66" height="46" rx="8" fill="#d8e5d5"/>
        <rect x="23" y="37" width="54" height="34" rx="5" fill="#f4e6c8"/>
        <path d="M22 60l53-19" stroke="#b5c9b4"/>
      </>}
      {shape === "jar" && <>
        <path d="M32 32h36l4 13v33c0 8-44 8-44 0V45z" fill="#d8e5d5"/>
        <rect x="30" y="23" width="40" height="11" rx="3" fill="#8fa995"/>
        <path d="M29 47h42v22H29z" fill="#f4e6c8"/>
      </>}
      {shape === "roll" && <>
        <path d="M31 32h35c18 0 19 47 0 47H31z" fill="#e5ede2"/>
        <ellipse cx="31" cy="55" rx="13" ry="23" fill="#f7f5e9"/>
        <ellipse cx="31" cy="55" rx="5" ry="9" fill="#b9cbb7"/>
      </>}
      {shape === "box" && <>
        <path d="M29 24h34l10 8v48H29z" fill="#d5e3d2"/>
        <path d="M63 24l10 8v48l-10-5z" fill="#a9c4ae"/>
        <path d="M29 43h34v23H29z" fill="#f8f3e2"/>
      </>}
    </g>
  </svg>;
}

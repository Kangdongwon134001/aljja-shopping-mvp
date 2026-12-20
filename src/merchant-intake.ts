export type MerchantPair = { storeId: string; productId: string };
export type MerchantEvent = {
  event_id: string; store_id: string; product_id: string; price_krw: string; price_basis: string; conditions: string;
  price_observed_at: string; stock_status: string; stock_observed_at: string;
};
export type MerchantInput = MerchantPair & {
  price: string; stock: "" | "available" | "out" | "unknown"; observedAt: string;
};
export const MERCHANT_FIELDS = ["event_id", "store_id", "product_id", "price_krw", "price_basis", "conditions",
  "price_observed_at", "stock_status", "stock_observed_at"] as const;

export function merchantFeedBase(value: string | undefined, pageUrl: string): string | null {
  if (!value) return null;
  try {
    const page = new URL(pageUrl), url = new URL(value, page);
    if ((url.origin !== page.origin && url.protocol !== "https:") || url.username || url.password ||
      !["http:", "https:"].includes(url.protocol) || !url.pathname.endsWith("/snapshot") || url.search || url.hash) return null;
    return url.href.slice(0, -"/snapshot".length);
  } catch { return null; }
}

export function makeMerchantEvent(input: MerchantInput, pairs: MerchantPair[], eventId: string, now: number): MerchantEvent {
  if (!pairs.some(p => p.storeId === input.storeId && p.productId === input.productId)) throw new Error("허용된 매장과 상품을 선택해 주세요.");
  if (!/^[A-Za-z0-9_.:-]{1,120}$/.test(eventId)) throw new Error("이벤트 ID가 올바르지 않아요.");
  const price = input.price.trim();
  if (price && (!/^\d+$/.test(price) || !Number.isSafeInteger(Number(price)) || Number(price) < 1 || Number(price) > 100000000))
    throw new Error("판매가는 1원 이상 원 단위 정수로 입력해 주세요.");
  if (!(["", "available", "out", "unknown"] as string[]).includes(input.stock) || (!price && !input.stock))
    throw new Error("판매가나 재고 상태를 하나 이상 입력해 주세요.");
  const stamp = Date.parse(input.observedAt);
  if (!Number.isFinite(stamp) || stamp <= 0 || stamp > now) throw new Error("확인한 시각을 현재 또는 과거로 입력해 주세요.");
  const time = new Date(stamp).toISOString();
  return { event_id: eventId, store_id: input.storeId, product_id: input.productId, price_krw: price,
    price_basis: price ? "unconditional_unit" : "", conditions: "", price_observed_at: price ? time : "",
    stock_status: input.stock, stock_observed_at: input.stock ? time : "" };
}

function csvRows(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], cell = "", quoted = false, closed = false;
  const field = () => { row.push(cell); cell = ""; closed = false; };
  const line = () => { field(); rows.push(row); row = []; };
  const source = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (quoted) {
      if (c === '"' && source[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') { quoted = false; closed = true; }
      else cell += c;
    } else if (c === '"' && !cell && !closed) quoted = true;
    else if (c === ",") field();
    else if (c === "\n" || c === "\r") { if (c === "\r" && source[i + 1] === "\n") i++; line(); }
    else if (closed || c === '"') throw new Error("CSV 따옴표 형식을 확인해 주세요.");
    else cell += c;
  }
  if (quoted) throw new Error("CSV 따옴표가 닫히지 않았어요.");
  if (cell || row.length || closed) line();
  return rows;
}

export function parseMerchantCsv(text: string, pairs: MerchantPair[], now: number): MerchantEvent[] {
  const rows = csvRows(text);
  if (rows.shift()?.join(",") !== MERCHANT_FIELDS.join(",") || !rows.length || rows.length > 1000)
    throw new Error("양식의 열 순서와 데이터 1~1,000행을 확인해 주세요.");
  const ids = new Set<string>();
  const permitted = new Set(pairs.map(p => p.storeId + "|" + p.productId));
  const timestamp = (s: string) => /(?:Z|[+-]\d\d:\d\d)$/.test(s) && Number.isFinite(Date.parse(s)) && Date.parse(s) > 0 && Date.parse(s) <= now;
  return rows.map((row, index) => {
    const fail = (message: string): never => { throw new Error(`${index + 2}행 · ${message}`); };
    if (row.length !== MERCHANT_FIELDS.length) fail("열 수를 확인해 주세요.");
    const event = Object.fromEntries(MERCHANT_FIELDS.map((field, i) => [field, row[i].trim()])) as MerchantEvent;
    if (Object.values(event).some(v => v.length > 200) || !/^[A-Za-z0-9_.:-]{1,120}$/.test(event.event_id) || ids.has(event.event_id))
      fail("이벤트 ID가 잘못됐거나 중복됐어요.");
    ids.add(event.event_id);
    if (!permitted.has(event.store_id + "|" + event.product_id)) fail("허용되지 않은 매장·상품이에요.");
    if (event.price_krw) {
      if (!/^\d+$/.test(event.price_krw) || Number(event.price_krw) < 1 || Number(event.price_krw) > 100000000 ||
        event.price_basis !== "unconditional_unit" || event.conditions || !timestamp(event.price_observed_at)) fail("판매가·조건·확인 시각을 점검해 주세요.");
    } else if (event.price_basis || event.conditions || (event.price_observed_at && !timestamp(event.price_observed_at))) fail("가격 철회 정보를 확인해 주세요.");
    if (!!event.stock_status !== !!event.stock_observed_at || (event.stock_status &&
      (!["available", "out", "unknown"].includes(event.stock_status) || !timestamp(event.stock_observed_at)))) fail("재고 상태와 확인 시각을 점검해 주세요.");
    if (!event.price_observed_at && !event.stock_observed_at) fail("가격 또는 재고 변경 시각이 필요해요.");
    return event;
  });
}

export function merchantCsvTemplate(pairs: MerchantPair[], makeId: () => string): string {
  return [MERCHANT_FIELDS.join(","), ...pairs.slice(0, 1000).map(p =>
    [makeId(), p.storeId, p.productId, "", "", "", "", "", ""].join(","))].join("\r\n") + "\r\n";
}

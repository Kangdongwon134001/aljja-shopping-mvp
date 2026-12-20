import { useMemo, useRef, useState, type FormEvent } from "react";
import { CLASSROOM_ITEMS } from "../classroom-scenario";
import { makeMerchantEvent, merchantCsvTemplate, merchantFeedBase, parseMerchantCsv, type MerchantEvent, type MerchantInput, type MerchantPair } from "../merchant-intake";
import type { Catalog, PlaceCatalog } from "../types";
import { BrandMark } from "./Icons";

const feedBase = merchantFeedBase(import.meta.env.VITE_PARTNER_FEED_URL, window.location.href);
function localMinute() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
const demoStores = [{ id: "demo-a", name: "가상 A마트" }, { id: "demo-b", name: "가상 B마켓" }];
type MerchantHistory = { allowedPairs: number; currentPrices: number; currentStockChecks: number;
  recent: { eventId: string; storeId: string; productId: string; priceKRW: number | null; stockStatus: string | null;
    priceObservedAt: string | null; stockObservedAt: string | null }[] };
const displayTime = (value: string | null) => value && Number.isFinite(Date.parse(value))
  ? new Date(value).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" }) : "미기록";

export function MerchantDesk({ catalog }: { catalog: Catalog }) {
  const demoPairs = useMemo(() => demoStores.flatMap(s => CLASSROOM_ITEMS.filter(id => catalog.products.some(p => p.id === id))
    .map(productId => ({ storeId: s.id, productId }))), [catalog]);
  const [demo, setDemo] = useState(!feedBase);
  const [token, setToken] = useState("");
  const [access, setAccess] = useState<{ name: string; pairs: MerchantPair[] } | null>(null);
  const [placeNames, setPlaceNames] = useState<Map<string, string>>(new Map());
  const [storeId, setStoreId] = useState(demoPairs[0]?.storeId ?? "");
  const [productId, setProductId] = useState(demoPairs[0]?.productId ?? "");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState<MerchantInput["stock"]>("");
  const [observedAt, setObservedAt] = useState(localMinute);
  const [verified, setVerified] = useState(false);
  const [message, setMessage] = useState("");
  const [last, setLast] = useState<MerchantEvent | null>(null);
  const [history, setHistory] = useState<MerchantHistory | null>(null);
  const [historyError, setHistoryError] = useState(false);
  const [batch, setBatch] = useState<MerchantEvent[]>([]);
  const [batchVerified, setBatchVerified] = useState(false);
  const [batchMessage, setBatchMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef<{ fingerprint: string; id: string } | null>(null);
  const pairs = demo ? demoPairs : access?.pairs ?? [];
  const stores = [...new Set(pairs.map(p => p.storeId))].map(id => ({ id,
    name: demo ? demoStores.find(s => s.id === id)?.name ?? id :
      catalog.stores.find(s => s.id === id)?.name ?? placeNames.get(id) ?? id }));
  const products = catalog.products.filter(p => pairs.some(pair => pair.storeId === storeId && pair.productId === p.id));

  async function refreshHistory() {
    if (!feedBase) return;
    try {
      const response = await fetch(feedBase + "/history", { headers: { Authorization: "Bearer " + token.trim() },
        cache: "no-store", credentials: "same-origin", redirect: "error" });
      if (!response.ok) throw new Error();
      const data = await response.json() as MerchantHistory;
      if (!Array.isArray(data.recent) || !Number.isFinite(data.allowedPairs)) throw new Error();
      setHistory(data); setHistoryError(false);
    } catch { setHistoryError(true); }
  }

  async function send(events: MerchantEvent[]) {
    if (!feedBase || !access) throw new Error("자료 서버에 먼저 연결해 주세요.");
    const response = await fetch(feedBase + "/events", { method: "POST", cache: "no-store", credentials: "same-origin", redirect: "error",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token.trim() }, body: JSON.stringify({ events }) });
    if (!response.ok) {
      const data = await response.json().catch(() => null) as { error?: string } | null;
      throw new Error(data?.error ?? "자료를 저장하지 못했어요.");
    }
    const result = await response.json() as { inserted: number; duplicates: number };
    void refreshHistory();
    return result;
  }
  function downloadTemplate() {
    const csv = merchantCsvTemplate(pairs, () => crypto.randomUUID());
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "aljja-merchant-template.csv"; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function readBatch(file: File | undefined) {
    setBatch([]); setBatchVerified(false); setBatchMessage("");
    if (!file) return;
    try {
      if (file.size > 524288) throw new Error("CSV는 512KB 이내로 선택해 주세요.");
      const events = parseMerchantCsv(await file.text(), pairs, Date.now());
      const old = events.filter(e => (e.price_observed_at && Date.now() - Date.parse(e.price_observed_at) >= 86400000) ||
        (e.stock_observed_at && Date.now() - Date.parse(e.stock_observed_at) >= 900000)).length;
      setBatch(events); setBatchMessage(`${events.length}행을 확인했어요. 등록 전 출처와 시각을 점검해 주세요.` +
        (old ? ` 유효기간을 지난 값이 있는 행은 ${old}개예요.` : ""));
    } catch (error) { setBatchMessage(error instanceof Error ? error.message : "CSV를 읽지 못했어요."); }
  }
  async function submitBatch() {
    if (!batch.length || !batchVerified) return;
    setBusy(true); setBatchMessage("");
    try {
      const result = demo ? null : await send(batch);
      setBatchMessage(demo ? `모의 ${batch.length}행을 확인했어요. 실제 자료에 반영되지 않아요.`
        : `등록 ${result!.inserted}건 · 기존 기록 ${result!.duplicates}건`);
      setBatch([]); setBatchVerified(false);
    } catch (error) { setBatchMessage(error instanceof Error ? error.message : "자료를 저장하지 못했어요."); }
    finally { setBusy(false); }
  }

  async function connect(event: FormEvent) {
    event.preventDefault();
    if (!feedBase || !token.trim()) return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch(feedBase + "/access", { headers: { Authorization: "Bearer " + token.trim() },
        cache: "no-store", credentials: "same-origin", redirect: "error" });
      if (!response.ok) throw new Error("등록 권한을 확인하거나 로컬 자료 서버를 실행해 주세요.");
      const data = await response.json() as { name: string; pairs: MerchantPair[] };
      if (!data.name || !Array.isArray(data.pairs) || !data.pairs.length) throw new Error("허용된 상품이 없습니다.");
      setAccess(data); setStoreId(data.pairs[0].storeId); setProductId(data.pairs[0].productId);
      void refreshHistory();
      const url = new URL("data/places.json", new URL(import.meta.env.BASE_URL, window.location.href));
      void fetch(url).then(r => r.ok ? r.json() : null).then((places: PlaceCatalog | null) => {
        if (places?.places) setPlaceNames(new Map(places.places.map(p => [p.id, p.name])));
      }).catch(() => {});
      setMessage("허용된 매장과 상품을 불러왔어요.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "연결하지 못했어요."); }
    finally { setBusy(false); }
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!verified) { setMessage("확인한 값인지 먼저 표시해 주세요."); return; }
    setMessage("");
    try {
      const input = { storeId, productId, price, stock, observedAt };
      const fingerprint = JSON.stringify(input);
      if (pending.current?.fingerprint !== fingerprint) pending.current = { fingerprint, id: crypto.randomUUID() };
      const record = makeMerchantEvent(input, pairs, pending.current.id, Date.now());
      if (!demo) {
        setBusy(true);
        await send([record]);
      }
      setLast(record); pending.current = null; setVerified(false);
      setMessage(demo ? "모의 등록 결과를 확인했어요. 실제 매장 자료에는 반영되지 않아요." : "자료를 등록했어요. 구매 화면은 다음 갱신 때 반영해요.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "자료를 저장하지 못했어요."); }
    finally { setBusy(false); }
  }

  return <main className="merchant-desk">
    <header><BrandMark/><div><span>알짜</span><h1>매장 자료 등록</h1></div></header>
    <p className="merchant-intro">매장에서 확인한 단품 판매가와 재고 상태를 기록해 구매 계획에 연결해요.</p>
    <div className="merchant-mode"><strong>{demo ? "모의 체험" : "로컬 자료 서버"}</strong>
      <span>{demo ? "가상 점포를 사용하며 실제 자료에 반영되지 않아요." : "허용된 매장과 상품만 등록할 수 있어요."}</span></div>
    {feedBase && !demo && !access && <form className="merchant-form" onSubmit={connect}>
      <label>등록 토큰<input type="password" autoComplete="off" value={token} onChange={e => setToken(e.target.value)} required/></label>
      <button className="primary-button" disabled={busy}>자료 서버 연결</button>
    </form>}
    {(demo || access) && <form className="merchant-form" onSubmit={submit}>
      {access && !demo && <p>제공자 {access.name}</p>}
      <label>매장<select value={storeId} onChange={e => { setStoreId(e.target.value);
        setProductId(pairs.find(p => p.storeId === e.target.value)?.productId ?? ""); setVerified(false); }}>
        {stores.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      <label>상품<select value={productId} onChange={e => { setProductId(e.target.value); setVerified(false); }}>
        {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      <label>조건 없는 단품 판매가 (원)<input type="number" min="1" max="100000000" step="1" value={price}
        placeholder={demo ? "예 2,970" : "가격을 전달하지 않으면 비워 두세요"} onChange={e => { setPrice(e.target.value); setVerified(false); }}/></label>
      <label>재고 상태<select value={stock} onChange={e => { setStock(e.target.value as MerchantInput["stock"]); setVerified(false); }}>
        <option value="">재고 전달 안 함</option><option value="available">재고 있음 확인</option><option value="out">품절 확인</option>
        <option value="unknown">재고 미확인으로 갱신</option></select></label>
      <label>확인 시각<input type="datetime-local" value={observedAt} max={localMinute()} required
        onChange={e => { setObservedAt(e.target.value); setVerified(false); }}/></label>
      <label className="merchant-verify"><input type="checkbox" checked={verified} onChange={e => setVerified(e.target.checked)} required/>
        {demo ? "모의 입력값을 확인했어요" : "해당 시각에 확인한 값이에요"}</label>
      <button className="primary-button" disabled={busy || !storeId || !productId}>{demo ? "모의 등록 확인" : "확인 자료 등록"}</button>
    </form>}
    {message && <p className="merchant-status" role="status">{message}</p>}
    {last && <div className="merchant-result"><strong>{demo ? "모의 등록 내역" : "최근 등록 내역"}</strong>
      <span>{catalog.products.find(p => p.id === last.product_id)?.name ?? last.product_id} · {last.price_krw ? Number(last.price_krw).toLocaleString("ko-KR") + "원" : "가격 전달 안 함"}</span>
      <small>{last.stock_status === "available" ? "재고 있음" : last.stock_status === "out" ? "품절" : last.stock_status === "unknown" ? "재고 미확인" : "재고 전달 안 함"}</small></div>}
    {!demo && access && <section className="merchant-history" aria-label="자료 등록 현황">
      <div className="decision-heading"><strong>자료 등록 현황</strong><button className="text-button" onClick={() => void refreshHistory()}>새로고침</button></div>
      {historyError && <p role="status">등록 현황을 불러오지 못했어요.</p>}
      {history && <><p>허용 {history.allowedPairs}쌍 · 유효 가격 {history.currentPrices}건 · 최근 재고 확인 {history.currentStockChecks}건</p>
        <small>가격은 24시간, 재고는 15분 기준이에요. 품절 확인도 재고 확인에 포함해요.</small>
        {!!history.recent.length && <ul>{history.recent.slice(0, 5).map(r => <li key={r.eventId}>
          {catalog.products.find(p => p.id === r.productId)?.name ?? r.productId} · {r.priceKRW === null ? "가격 변경 없음/철회" : Number(r.priceKRW).toLocaleString("ko-KR") + "원"}
          {r.stockStatus === "out" ? " · 품절" : r.stockStatus === "available" ? " · 재고 있음" : ""}
          <small> · 가격 {displayTime(r.priceObservedAt)} · 재고 {displayTime(r.stockObservedAt)}</small></li>)}</ul>}</>}
    </section>}
    {(demo || access) && <details className="merchant-batch"><summary>CSV로 여러 상품 등록</summary>
      <p>허용된 매장·상품 양식을 내려받아 확인한 가격과 시간대가 포함된 시각을 입력해 주세요. 최대 1,000행을 지원해요.</p>
      <button className="secondary-button" onClick={downloadTemplate}>CSV 양식 내려받기</button>
      <label>작성한 CSV 선택<input type="file" accept=".csv,text/csv" onChange={e => void readBatch(e.target.files?.[0])}/></label>
      {!!batch.length && <><label className="merchant-verify"><input type="checkbox" checked={batchVerified}
        onChange={e => setBatchVerified(e.target.checked)}/> 파일의 가격·재고·확인 시각을 점검했어요</label>
        <button className="primary-button" disabled={!batchVerified || busy} onClick={() => void submitBatch()}>{demo ? "모의 일괄 확인" : "일괄 등록"}</button></>}
      {batchMessage && <p role="status">{batchMessage}</p>}
    </details>}
    <nav className="merchant-links"><a href="?mode=classroom">장보기 체험으로</a><a href="?mode=live">일반 장보기로</a>
      {feedBase && <button onClick={() => { setDemo(v => !v); setAccess(null); setToken(""); setLast(null); setMessage(""); setVerified(false);
        setBatch([]); setBatchVerified(false); setBatchMessage(""); setHistory(null); setHistoryError(false); }}>
        {demo ? "자료 서버 연결" : "모의 체험"}</button>}</nav>
  </main>;
}

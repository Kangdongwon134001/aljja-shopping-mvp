import { useRef, useState, type FormEvent } from "react";
import { makeMerchantEvent, merchantCsvTemplate, merchantFeedBase, parseMerchantCsv, type MerchantEvent, type MerchantInput, type MerchantPair } from "../merchant-intake";
import type { Catalog, PlaceCatalog } from "../types";
import { BrandMark } from "./Icons";

const feedBase = merchantFeedBase(import.meta.env.VITE_PARTNER_FEED_URL, window.location.href);
function localMinute() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
type History = { allowedPairs: number; currentPrices: number; currentStockChecks: number;
  recent: { eventId: string; storeId: string; productId: string; priceKRW: number | null; stockStatus: string | null;
    priceObservedAt: string | null; stockObservedAt: string | null }[] };
const displayTime = (value: string | null) => value && Number.isFinite(Date.parse(value))
  ? new Date(value).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" }) : "미기록";

export function MerchantDesk({ catalog }: { catalog: Catalog }) {
  const [token, setToken] = useState("");
  const [access, setAccess] = useState<{ name: string; pairs: MerchantPair[] } | null>(null);
  const [placeNames, setPlaceNames] = useState<Map<string, string>>(new Map());
  const [storeId, setStoreId] = useState(""), [productId, setProductId] = useState("");
  const [price, setPrice] = useState(""), [stock, setStock] = useState<MerchantInput["stock"]>("");
  const [observedAt, setObservedAt] = useState(localMinute);
  const [verified, setVerified] = useState(false), [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(""), [history, setHistory] = useState<History | null>(null);
  const [batch, setBatch] = useState<MerchantEvent[]>([]), [batchVerified, setBatchVerified] = useState(false);
  const pending = useRef<{ fingerprint: string; id: string } | null>(null);
  const pairs = access?.pairs ?? [];
  const stores = [...new Set(pairs.map(p => p.storeId))].map(id => ({ id,
    name: catalog.stores.find(s => s.id === id)?.name ?? placeNames.get(id) ?? id }));
  const products = catalog.products.filter(p => pairs.some(pair => pair.storeId === storeId && pair.productId === p.id));
  async function request(path: string, events?: MerchantEvent[]) {
    if (!feedBase) throw new Error("매장 자료 서버가 연결되지 않았어요.");
    const response = await fetch(feedBase + path, { method: events ? "POST" : "GET", cache: "no-store",
      credentials: "omit", redirect: "error", headers: { Authorization: "Bearer " + token.trim(),
        ...(events ? { "Content-Type": "application/json" } : {}) },
      ...(events ? { body: JSON.stringify({ events }) } : {}) });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) throw new Error(data?.error ?? "자료 서버 요청에 실패했어요.");
    return data;
  }
  async function refreshHistory() {
    try { setHistory(await request("/history") as History); }
    catch { setMessage("등록 현황을 불러오지 못했어요."); }
  }
  async function connect(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const data = await request("/access") as { name: string; pairs: MerchantPair[] };
      if (!data.name || !Array.isArray(data.pairs) || !data.pairs.length) throw new Error("허용된 매장과 상품이 없어요.");
      setAccess(data); setStoreId(data.pairs[0].storeId); setProductId(data.pairs[0].productId);
      void refreshHistory();
      const url = new URL("data/places.json", new URL(import.meta.env.BASE_URL, window.location.href));
      void fetch(url).then(r => r.ok ? r.json() : null).then((p: PlaceCatalog | null) => {
        if (p?.places) setPlaceNames(new Map(p.places.map(s => [s.id, s.name])));
      }).catch(() => {});
      setMessage("허용된 매장과 상품을 불러왔어요.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "연결하지 못했어요."); }
    finally { setBusy(false); }
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!verified) return;
    setBusy(true); setMessage("");
    try {
      const input = { storeId, productId, price, stock, observedAt };
      const fingerprint = JSON.stringify(input);
      if (pending.current?.fingerprint !== fingerprint) pending.current = { fingerprint, id: crypto.randomUUID() };
      const record = makeMerchantEvent(input, pairs, pending.current.id, Date.now());
      await request("/events", [record]); pending.current = null; setVerified(false);
      setPrice(""); setStock(""); setMessage("확인 자료를 등록했어요."); void refreshHistory();
    } catch (error) { setMessage(error instanceof Error ? error.message : "자료를 저장하지 못했어요."); }
    finally { setBusy(false); }
  }
  function downloadTemplate() {
    const csv = merchantCsvTemplate(pairs, () => crypto.randomUUID());
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "aljja-merchant-template.csv"; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function readBatch(file: File | undefined) {
    setBatch([]); setBatchVerified(false); setMessage("");
    if (!file) return;
    try {
      if (file.size > 524288) throw new Error("CSV는 512KB 이내로 선택해 주세요.");
      const events = parseMerchantCsv(await file.text(), pairs, Date.now());
      setBatch(events); setMessage(events.length + "행을 확인했어요.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "CSV를 읽지 못했어요."); }
  }
  async function submitBatch() {
    if (!batch.length || !batchVerified) return;
    setBusy(true); setMessage("");
    try {
      const result = await request("/events", batch) as { inserted: number; duplicates: number };
      setMessage(`등록 ${result.inserted}건 · 기존 기록 ${result.duplicates}건`);
      setBatch([]); setBatchVerified(false); void refreshHistory();
    } catch (error) { setMessage(error instanceof Error ? error.message : "등록하지 못했어요."); }
    finally { setBusy(false); }
  }
  return <main className="merchant-desk">
    <header><BrandMark/><div><span>알짜</span><h1>매장 자료 등록</h1></div></header>
    <p className="merchant-intro">권한이 있는 매장의 실제 판매가와 재고 확인 자료를 등록해요.</p>
    {!feedBase && <p className="inline-status" role="status">매장 자료 서버가 연결되지 않았어요. 운영자가 자료 서버를 연결하면 등록할 수 있어요.</p>}
    {feedBase && <p className="field-help">등록 서버 {new URL(feedBase).origin}</p>}
    {feedBase && !access && <form className="merchant-form" onSubmit={connect}>
      <label>등록 토큰<input type="password" autoComplete="off" value={token} onChange={e => setToken(e.target.value)} required/></label>
      <button className="primary-button" disabled={busy}>자료 서버 연결</button>
    </form>}
    {access && <><form className="merchant-form" onSubmit={submit}>
      <p>제공자 {access.name}</p>
      <label>매장<select value={storeId} onChange={e => { setStoreId(e.target.value);
        setProductId(pairs.find(p => p.storeId === e.target.value)?.productId ?? ""); setVerified(false); }}>
        {stores.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      <label>상품<select value={productId} onChange={e => { setProductId(e.target.value); setVerified(false); }}>
        {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      <label>조건 없는 단품 판매가 (원)<input type="number" min="1" max="100000000" step="1" value={price}
        onChange={e => { setPrice(e.target.value); setVerified(false); }}/></label>
      <label>재고 상태<select value={stock} onChange={e => { setStock(e.target.value as MerchantInput["stock"]); setVerified(false); }}>
        <option value="">재고 전달 안 함</option><option value="available">재고 있음 확인</option><option value="out">품절 확인</option>
        <option value="unknown">재고 미확인으로 갱신</option></select></label>
      <label>확인 시각<input type="datetime-local" value={observedAt} max={localMinute()} required
        onChange={e => { setObservedAt(e.target.value); setVerified(false); }}/></label>
      <label className="merchant-verify"><input type="checkbox" checked={verified} onChange={e => setVerified(e.target.checked)} required/>
        해당 시각에 확인한 값이에요</label>
      <button className="primary-button" disabled={busy || !storeId || !productId}>확인 자료 등록</button>
    </form>
    <section className="merchant-history"><div className="decision-heading"><strong>자료 등록 현황</strong>
      <button className="text-button" onClick={() => void refreshHistory()}>새로고침</button></div>
      {history && <><p>허용 {history.allowedPairs}쌍 · 유효 가격 {history.currentPrices}건 · 최근 재고 확인 {history.currentStockChecks}건</p>
        <ul>{history.recent.slice(0, 5).map(r => <li key={r.eventId}>
          {catalog.products.find(p => p.id === r.productId)?.name ?? r.productId} · {r.priceKRW === null ? "가격 변경 없음" : r.priceKRW.toLocaleString("ko-KR") + "원"}
          <small> · 가격 {displayTime(r.priceObservedAt)} · 재고 {displayTime(r.stockObservedAt)}</small></li>)}</ul></>}
    </section>
    <details className="merchant-batch"><summary>CSV로 여러 상품 등록</summary>
      <button className="secondary-button" onClick={downloadTemplate}>CSV 양식 내려받기</button>
      <label>작성한 CSV 선택<input type="file" accept=".csv,text/csv" onChange={e => void readBatch(e.target.files?.[0])}/></label>
      {!!batch.length && <><label className="merchant-verify"><input type="checkbox" checked={batchVerified}
        onChange={e => setBatchVerified(e.target.checked)}/> 가격·재고·확인 시각을 점검했어요</label>
        <button className="primary-button" disabled={!batchVerified || busy} onClick={() => void submitBatch()}>일괄 등록</button></>}
    </details></>}
    {message && <p className="merchant-status" role="status">{message}</p>}
    <nav className="merchant-links"><a href="?mode=live">장보기로 돌아가기</a></nav>
  </main>;
}

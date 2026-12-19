import { useMemo, useState } from "react";
import type { StoreCheck } from "../local-checks";
import { money } from "../domain";
import { searchNearbyOptions, type NearbyOption, type StoreEvidence } from "../nearby-alternatives";
import type { Catalog, Place, Point, Product, Store } from "../types";
import { Modal } from "./Modal";
import { Icon } from "./Icons";
import { ProductPhoto } from "./ProductPhoto";

type NamedPlace = Pick<Place, "id" | "name" | "lat" | "lng">;
const priceLabel = { local: "직접 확인", partner: "매장 제공", simulation: "과제 모의 가격", survey: "조사 가격", historical: "지난 조사 가격" };
const timeLabel = (value: string) => new Date(value).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
function evidenceLabel(evidence: StoreEvidence) {
  if (evidence.closed) return "영업 종료 확인";
  if (evidence.stock === "out") return "품절 확인";
  if (evidence.stock === "available") return "재고 있음 확인";
  return evidence.price !== null ? "재고 미확인" : "가격·재고 미확인";
}
function orderSearch(product: Product, store: NamedPlace) {
  return "https://www.google.com/search?q=" + encodeURIComponent(`${store.name} ${product.name} 주문`);
}
function OptionRow({ option, substitute, onStore, onReplace, classroom }: {
  option: NearbyOption; substitute: boolean; onStore: (store: Store) => void; onReplace: (id: string) => void; classroom?: boolean;
}) {
  const { product, store, distance, evidence } = option;
  return <article className="alternative-row">
    <div className="alternative-product"><ProductPhoto product={product} size="thumb"/>
      <div><strong>{substitute ? product.name : store.name}</strong>
        <span>{substitute ? store.name : product.name} · 직선 {distance.toFixed(1)} km</span></div></div>
    <div className="alternative-facts"><span className={evidence.stock === "available" ? "stock-confirmed" : "stock-unknown"}>{classroom && evidence.stock === "available" ? "모의 재고 있음" : evidenceLabel(evidence)}</span>
      <strong>{evidence.price !== null && money(evidence.price)}</strong>
      <small>{evidence.kind && priceLabel[evidence.kind]}{!classroom && evidence.observedAt ? " · " + evidence.observedAt.slice(0, 10) : ""}</small></div>
    {evidence.stockObservedAt && <small className="alternative-disclaimer">재고 확인 {timeLabel(evidence.stockObservedAt)}</small>}
    {substitute && <p className="alternative-note">{classroom ? "같은 유형의 모의 후보예요. 상품의 용량과 성분을 살펴보고 바꿔 주세요." : evidence.stock === "available"
      ? `${store.name}에서 ${product.name}으로 바꿔 살 수 있는 후보예요. 주문 가능 여부는 주문처에서 확인해 주세요.`
      : "비슷한 상품이지만 현재 재고는 미확인입니다. 주문처에서 확인해 주세요."}</p>}
    <div className="alternative-actions">
      {substitute && <button className="alternative-primary" onClick={() => onReplace(product.id)}>이 상품으로 바꾸기</button>}
      <button onClick={() => onStore(store)}>매장 보기 <Icon name="arrow" size={15}/></button>
      {!classroom && <a href={orderSearch(product, store)} target="_blank" rel="noreferrer">주문처 검색 <Icon name="external" size={14}/></a>}
    </div>
  </article>;
}

export function NearbyAlternatives({ product, cartProducts, selectedStore, origin, originLabel, catalog, checks, now,
  historicalCatalog, includeHistorical, onHistorical, onProduct, onStore, onReplace, onCheck, onClose, classroom }: {
  product: Product; cartProducts: Product[]; selectedStore?: NamedPlace; origin: Point; originLabel: string;
  catalog: Catalog; historicalCatalog?: Catalog; checks: StoreCheck[]; now: number; includeHistorical: boolean; onHistorical: (value: boolean) => void;
  onProduct: (id: string) => void; onStore: (store: Store) => void; onReplace: (id: string) => boolean;
  onCheck: () => void; onClose: () => void; classroom?: boolean;
}) {
  const [message, setMessage] = useState("");
  const result = useMemo(() => searchNearbyOptions(product, catalog, selectedStore ?? origin, checks, now, selectedStore?.id, historicalCatalog),
    [product, catalog, selectedStore, origin, checks, now, historicalCatalog]);
  function replace(id: string) {
    if (!onReplace(id)) setMessage("바꿀 상품의 수량이 한도를 넘어요. 장바구니 수량을 조정해 주세요.");
  }
  return <Modal title="주변 상품 찾기" className="alternatives-modal" onClose={onClose}>
    <p className="modal-description">같은 상품을 먼저 찾고, 없거나 확인이 어려우면 비슷한 상품을 살펴봐요.</p>
    {cartProducts.length > 1 ? <label className="alternative-select">찾을 상품
      <select value={product.id} onChange={e => { onProduct(e.target.value); setMessage(""); }}>
        {cartProducts.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select></label> : <strong className="alternative-target">{product.name}</strong>}
    {selectedStore && result.current && <div className="alternative-current">
      <strong>{selectedStore.name}</strong><span>{classroom && result.current.stock === "out" ? "모의 품절" : evidenceLabel(result.current)}{result.current.price !== null ? " · " + money(result.current.price) : ""}</span>
      {!classroom && <button onClick={onCheck}>이 매장 정보 직접 확인</button>}
    </div>}
    {result.searchedRadii.length ? <>
      <div className="alternative-search-range"><Icon name="locate" size={17}/><span>{selectedStore ? selectedStore.name : originLabel} 기준
        <strong>{result.searchedRadii.map(r => r + " km").join(" → ")}</strong></span></div>
      {!classroom && <label className="alternative-history"><input type="checkbox" checked={includeHistorical}
        onChange={e => onHistorical(e.target.checked)}/> 지난 조사 가격도 참고</label>}
      {!!result.exact.length && <section className="alternative-section"><h3>같은 상품을 찾은 매장</h3>
        {result.exact.map(option => <OptionRow key={option.store.id} option={option} substitute={false} onStore={onStore} onReplace={replace} classroom={classroom}/>)}</section>}
      {!!result.substitutes.length && <section className="alternative-section"><h3>비슷한 상품</h3>
        <p>{result.family} 종류의 다른 상품이에요. 맛·용량·성분을 확인하고 바꿔 주세요.</p>
        {result.substitutes.map(option => <OptionRow key={option.store.id + ":" + option.product.id} option={option} substitute onStore={onStore} onReplace={replace} classroom={classroom}/>)}</section>}
      {!!result.historicalLeads.length && <section className="alternative-section"><h3>이전에 취급이 조사된 매장</h3>
        <p>이전에 조사된 상품과 매장이에요. 현재 판매·재고·배송은 확인되지 않았으니 주문 전에 확인해 주세요.</p>
        {result.historicalLeads.map(lead => <article className="alternative-row" key={lead.store.id + ":" + lead.product.id}>
          <div className="alternative-product"><ProductPhoto product={lead.product} size="thumb"/><div>
            <strong>{lead.product.name}</strong><span>{lead.store.name} · 직선 {lead.distance.toFixed(1)} km</span></div></div>
          <p className="alternative-note">{lead.exact ? "같은 상품" : "비슷한 상품"} · 조사일 {lead.observedAt.slice(0, 10)} · 현재 재고 미확인</p>
          <div className="alternative-actions"><button onClick={() => onStore(lead.store)}>매장 보기 <Icon name="arrow" size={15}/></button>
            <a href={orderSearch(lead.product, lead.store)} target="_blank" rel="noreferrer">주문처 검색 <Icon name="external" size={14}/></a></div>
        </article>)}
      </section>}
      {!!result.suggestedProducts.length && <section className="alternative-section"><h3>상품만 비슷한 후보</h3>
        <p>주변 매장의 가격·재고는 확인되지 않았어요. 상품 종류를 참고해 골랐어요.</p>
        {result.suggestedProducts.map(p => <article className="alternative-row" key={p.id}>
          <div className="alternative-product"><ProductPhoto product={p} size="thumb"/><div><strong>{p.name}</strong><span>{p.maker}</span></div></div>
          <div className="alternative-actions"><button className="alternative-primary" onClick={() => replace(p.id)}>이 상품으로 바꾸기</button></div>
        </article>)}
      </section>}
      {!result.exact.length && !result.substitutes.length && !result.historicalLeads.length && <p className="alternative-empty">검색 범위에서 비교할 가격 자료를 찾지 못했어요. 지난 조사 가격을 참고하거나 매장에 직접 확인해 주세요.</p>}
      <p className="alternative-disclaimer">{classroom ? "거리와 점포·재고는 과제용 모의 조건이에요." : "거리는 직선 기준이에요. 주문처 검색은 외부 검색이며 배송·주문 가능 여부는 해당 매장에서 확인해 주세요."}</p>
    </> : <p className="alternative-empty">이 매장에서 재고가 확인된 상품이에요. 주문 가능 여부는 매장에 확인해 주세요. <a href={orderSearch(product, selectedStore!)} target="_blank" rel="noreferrer">주문처 검색 <Icon name="external" size={14}/></a></p>}
    {message && <p role="status" className="alternative-empty">{message}</p>}
  </Modal>;
}

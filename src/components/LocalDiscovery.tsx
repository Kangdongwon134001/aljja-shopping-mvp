import { useEffect, useMemo, useState } from "react";
import { discoveryProducts, readFavorites, writeFavorites } from "../discovery";
import { createProductSearch } from "../search";
import { money } from "../domain";
import { shelfGroups, type ShelfGroup } from "../product-visuals";
import type { BrowsePrice } from "../price-summary";
import type { CartItem, Product, Store } from "../types";
import { Icon } from "./Icons";
import { Modal } from "./Modal";
import { ProductPhoto } from "./ProductPhoto";

const featured = ["매일우유 오리지널(900ml)", "햇반(3개입)", "진라면 순한맛(5개입)",
  "CJ 1등급 깨끗한 계란(15개)", "삼다수(500ml)", "행복한콩 부침두부(300g)"];
const dateLabel = (date: string) => date.slice(0, 10).replaceAll("-", ".");
const sourceLabel = (price: BrowsePrice) => price.source === "local" ? "직접 확인"
  : price.source === "partner" ? "매장 제공" : price.source === "simulation" ? "과제 모의 가격" : "조사 가격";

export function LocalDiscovery({ products, prices, stores, items, includeHistorical, onHistorical, onAdd, onStore, onCart }: {
  products: Product[]; prices: ReadonlyMap<string, BrowsePrice[]>; stores: Store[]; items: CartItem[];
  includeHistorical: boolean; onHistorical: (value: boolean) => void; onAdd: (id: string) => void;
  onStore: (id: string) => void; onCart: () => void;
}) {
  const validIds = useMemo(() => new Set(products.map(product => product.id)), [products]);
  const [favorites, setFavorites] = useState(() => readFavorites(validIds));
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [category, setCategory] = useState<ShelfGroup>("추천");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(12);
  const [detailId, setDetailId] = useState<string | null>(null);
  const nearbyIds = useMemo(() => new Set([...prices].filter(([, rows]) => rows.length).map(([id]) => id)), [prices]);
  const search = useMemo(() => createProductSearch(products), [products]);
  const results = useMemo(() => discoveryProducts(products, category, query, favoritesOnly ? favorites : null,
    nearbyIds, featured, search), [products, category, query, favoritesOnly, favorites, nearbyIds, search]);
  const storeMap = useMemo(() => new Map(stores.map(store => [store.id, store])), [stores]);
  const detail = products.find(product => product.id === detailId);
  const detailPrices = detail ? prices.get(detail.id) ?? [] : [];
  const quantities = new Map(items.map(item => [item.productId, item.quantity]));
  const total = items.reduce((sum, item) => sum + item.quantity, 0);
  useEffect(() => { writeFavorites(favorites); }, [favorites]);
  function toggleFavorite(id: string) {
    setFavorites(previous => { const next = new Set(previous); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  }
  function canAdd(id: string) { return quantities.has(id) ? quantities.get(id)! < 99 : items.length < 50; }
  function reset() { setLimit(12); }
  return <section className="local-discovery" aria-labelledby="discovery-title">
    <div className="discovery-heading">
      <div><h2 id="discovery-title">동네 상품 둘러보기</h2>
        <p>주변 매장의 조사 가격을 살펴보고 상품을 담아요.</p></div>
      <button className="discovery-cart" onClick={onCart}><Icon name="basket" size={18}/> 장바구니 {total}개 <Icon name="arrow" size={16}/></button>
    </div>
    <div className="discovery-tools">
      <label className="discovery-search"><Icon name="search" size={19}/>
        <input type="search" value={query} placeholder="상품명·브랜드 검색" aria-label="동네 상품 검색"
          onChange={event => { setQuery(event.target.value); setCategory("전체"); reset(); }}/></label>
      <button className={"discovery-favorites" + (favoritesOnly ? " active" : "")} aria-pressed={favoritesOnly}
        onClick={() => { setFavoritesOnly(!favoritesOnly); setCategory("전체"); setQuery(""); reset(); }}>
        <Icon name="bookmark" size={18}/> 관심 상품 {favorites.size}개</button>
    </div>
    {!favoritesOnly && <div className="discovery-categories" role="group" aria-label="동네 상품 분류">
      {shelfGroups.filter(group => group !== "기타").map(group => <button key={group}
        aria-pressed={category === group} onClick={() => { setCategory(group); setQuery(""); reset(); }}>{group}</button>)}
    </div>}
    <p className="discovery-result-count" aria-live="polite">{favoritesOnly ? "관심 상품" : query ? "검색 결과" : category === "추천" ? (nearbyIds.size ? "추천 상품" : "상품 추천 · 주변 가격 기록 없음") : category}
      {" · "}{results.length}개</p>
    {results.length ? <div className="discovery-grid">{results.slice(0, limit).map(product => {
      const record = prices.get(product.id)?.[0];
      return <article className="discovery-card" key={product.id}>
        <button className="discovery-card-main" onClick={() => setDetailId(product.id)} aria-label={product.name + " 상세 보기"}>
          <ProductPhoto product={product}/>
          <span className="discovery-card-copy">
            <strong>{product.name}</strong>
            <span className="discovery-price">{record ? <>{record.historical ? "지난 조사 " : ""}{money(record.price)}</> : "주변 가격 기록 없음"}</span>
            <small>{record ? (storeMap.get(record.storeId)?.shortName ?? "매장") + " · " + dateLabel(record.date) : product.maker}</small>
          </span>
        </button>
        <button className={"discovery-heart" + (favorites.has(product.id) ? " active" : "")}
          aria-label={product.name + (favorites.has(product.id) ? " 관심 해제" : " 관심 등록")}
          aria-pressed={favorites.has(product.id)} onClick={() => toggleFavorite(product.id)}><Icon name="heart" size={19}/></button>
        <button className="discovery-add" disabled={!canAdd(product.id)} aria-label={product.name + " 바로 담기"}
          onClick={() => onAdd(product.id)}><Icon name="plus" size={16}/> {quantities.has(product.id) ? "한 개 더" : "담기"}</button>
      </article>;
    })}</div> : <div className="discovery-empty">
      <strong>{favoritesOnly ? "아직 관심 상품이 없어요" : category === "추천" ? "주변 가격 기록이 없어요" : "찾는 상품이 없어요"}</strong>
      <p>{favoritesOnly ? "상품의 관심 버튼을 눌러 저장해 보세요." : category === "추천"
        ? "위치를 바꾸거나 전체 상품에서 찾아보세요." : "검색어 또는 분류를 바꿔 보세요."}</p>
      <button onClick={() => { setFavoritesOnly(false); setCategory("전체"); setQuery(""); reset(); }}>전체 상품 보기</button>
    </div>}
    {results.length > limit && <button className="discovery-more" onClick={() => setLimit(value => value + 12)}>상품 더 보기 <Icon name="chevron" size={17}/></button>}
    {detail && <Modal title="상품 상세" className="discovery-detail" onClose={() => setDetailId(null)}>
      <div className="discovery-detail-head"><ProductPhoto product={detail}/><div><h3>{detail.name}</h3><p>{detail.maker}</p>
        <button className="text-button" onClick={() => toggleFavorite(detail.id)}>
          <Icon name="heart" size={17}/> {favorites.has(detail.id) ? "관심 해제" : "관심 등록"}</button></div></div>
      <h3 className="discovery-detail-title">주변 매장 가격 기록</h3>
      <p className="field-help">조사 가격은 판매가와 다를 수 있어요. 방문 전 재고를 확인해 주세요.</p>
      {detailPrices.some(row => row.historical) && <label className="picker-history">
        <input type="checkbox" checked={includeHistorical} onChange={event => onHistorical(event.target.checked)}/>
        <span>지난 조사 가격 포함</span><small>장바구니 비교에 반영해요.</small></label>}
      {detailPrices.length ? <div className="discovery-price-list">{detailPrices.map(row => {
        const store = storeMap.get(row.storeId);
        return store && <button key={row.storeId} onClick={() => { setDetailId(null); onStore(row.storeId); }}>
          <span><strong>{store.name}</strong><small>{row.historical ? "지난 조사" : sourceLabel(row)}{row.source !== "simulation" && ` · ${dateLabel(row.date)}`}
            {" · "}{row.source === "simulation" ? "모의 재고" : row.stock === "available" ? "재고 확인" : row.stock === "out" ? "품절 확인" : "재고 미확인"}</small></span>
          <b>{money(row.price)}</b><Icon name="arrow" size={16}/></button>;
      })}</div> : <p className="discovery-empty">현재 범위에 비교할 가격 기록이 없어요.</p>}
      <button className="primary-button full" disabled={!canAdd(detail.id)} onClick={() => onAdd(detail.id)}>
        <Icon name="plus" size={18}/> {quantities.has(detail.id) ? "한 개 더 담기" : "장바구니 담기"}</button>
      {quantities.has(detail.id) && <button className="discovery-detail-cart" onClick={() => { setDetailId(null); onCart(); }}>
        장바구니 보기 <Icon name="arrow" size={16}/></button>}
    </Modal>}
  </section>;
}

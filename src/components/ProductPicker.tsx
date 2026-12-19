import { useEffect, useMemo, useRef, useState } from "react";
import type { CartItem, Product } from "../types";
import { money } from "../domain";
import { createProductSearch } from "../search";
import type { ShelfGroup } from "../product-visuals";
import { groupProductTypes, preferredTypes, productType } from "../product-types";
import type { PriceSummary } from "../price-summary";
import { Icon } from "./Icons";
import { Modal } from "./Modal";
import { PhotoCredits } from "./PhotoCredits";
import { ProductPhoto } from "./ProductPhoto";
import { CategoryExplorer } from "./CategoryExplorer";

const featured = ["매일우유 오리지널(900ml)", "햇반(3개입)", "진라면 순한맛(5개입)",
  "CJ 1등급 깨끗한 계란(15개)", "신라면(5개입)", "오리온 초코파이(18개입)",
  "안성탕면(5개입)", "진라면 매운맛(5개입)", "삼다수(500ml)", "너구리(5개입)",
  "농심 새우깡(90g)", "비비고 포기배추김치(2.6kg)", "행복한콩 부침두부(300g)"];

export function ProductPicker({ products, items, priceSummaryFor, historicalAvailable, includeHistorical, onHistorical,
  onAdd, onQuantity, onRemove, onClose }: {
  products: Product[]; items: CartItem[]; priceSummaryFor: (id: string) => PriceSummary;
  historicalAvailable: boolean; includeHistorical: boolean; onHistorical: (value: boolean) => void;
  onAdd: (id: string) => void; onQuantity: (id: string, quantity: number) => void;
  onRemove: (id: string) => void; onClose: () => void;
}) {
  const [group, setGroup] = useState<ShelfGroup>("추천");
  const [query, setQuery] = useState("");
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [activeResult, setActiveResult] = useState(0);
  const [activeType, setActiveType] = useState<string | null>(null);
  const [limit, setLimit] = useState(24);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const searchBox = useRef<HTMLDivElement>(null);
  const resultsArea = useRef<HTMLDivElement>(null);
  const search = useMemo(() => createProductSearch(products), [products]);
  const matches = useMemo(() => search(query), [search, query]);
  const quantities = useMemo(() => new Map(items.map(item => [item.productId, item.quantity])), [items]);
  const allTypes = useMemo(() => groupProductTypes(products, "전체", featured), [products]);
  const recommendedTypes = useMemo(() => {
    const groups = groupProductTypes(products, "추천", featured);
    const preferred = groups.filter(type => preferredTypes.includes(type.id));
    return preferred.length ? preferred : groups.slice(0, 12);
  }, [products]);
  const recommendedIds = useMemo(() => new Set(recommendedTypes.map(type => type.id)), [recommendedTypes]);
  const typeGroups = useMemo(() => {
    if (!query.trim()) {
      return group === "추천" ? recommendedTypes : groupProductTypes(products, group, featured);
    }
    const groups = groupProductTypes(matches, "추천", featured);
    const relevance = new Map<string, number>();
    matches.forEach((p, index) => { const id = productType(p).id; if (!relevance.has(id)) relevance.set(id, index); });
    return groups.sort((a, b) => (relevance.get(a.id) ?? 0) - (relevance.get(b.id) ?? 0));
  }, [products, group, query, matches, recommendedTypes]);
  const typeIndex = Math.max(0, typeGroups.findIndex(type => type.id === activeType));
  const currentType = typeGroups[typeIndex];
  const typeQuantity = currentType?.products.reduce((sum, p) => sum + (quantities.get(p.id) ?? 0), 0) ?? 0;
  useEffect(() => {
    function close(event: PointerEvent) {
      if (!searchBox.current?.contains(event.target as Node)) setSuggestionsOpen(false);
    }
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);
  function resetResults() { setLimit(24); resultsArea.current?.scrollTo({ top: 0 }); }
  function selectGroup(value: ShelfGroup, type?: string) {
    setGroup(value); setQuery(""); setActiveType(type ?? null); setSuggestionsOpen(false); resetResults();
  }
  function selectType(id: string) { setActiveType(id); setSuggestionsOpen(false); resetResults(); }
  function canAdd(id: string) {
    const quantity = quantities.get(id);
    return quantity ? quantity < 99 : items.length < 50;
  }
  function pick(product: Product) {
    if (canAdd(product.id)) onAdd(product.id);
    const type = productType(product);
    setGroup(type.category); setQuery(""); selectType(type.id);
  }
  const total = items.reduce((sum, item) => sum + item.quantity, 0);
  return <>
    <Modal title="상품 고르기" className="product-picker" onClose={onClose}>
      <p className="picker-description">같은 종류의 상품을 담거나 검색해 장바구니에 추가하세요.</p>
      {historicalAvailable && <label className="picker-history">
        <input type="checkbox" checked={includeHistorical} onChange={event => onHistorical(event.target.checked)}/>
        <span>지난 조사 가격 포함</span><small>{includeHistorical ? "비교에 지난 가격을 사용해요." : "지난 가격은 기본 비교에서 제외해요."}</small>
      </label>}
      <div className="picker-tools">
        <div className="search-box picker-search" ref={searchBox}>
          <Icon name="search" size={19}/>
          <input id="product-search" aria-label="상품명 검색" role="combobox" aria-expanded={suggestionsOpen && !!query.trim()}
            aria-controls="search-results" aria-activedescendant={suggestionsOpen && query.trim() && matches.length ? "result-" + activeResult : undefined}
            placeholder="상품명 또는 브랜드 검색" value={query} onFocus={() => setSuggestionsOpen(true)}
            onChange={event => { setQuery(event.target.value); setActiveResult(0); setActiveType(null); setSuggestionsOpen(true); resetResults(); }}
            onKeyDown={event => {
              if (event.key === "Escape" && suggestionsOpen && query.trim()) {
                event.preventDefault(); event.stopPropagation(); setSuggestionsOpen(false);
              }
              if (event.key === "ArrowDown" && matches.length) {
                event.preventDefault(); setSuggestionsOpen(true); setActiveResult(i => (i + 1) % matches.length);
              }
              if (event.key === "ArrowUp" && matches.length) {
                event.preventDefault(); setActiveResult(i => (i + matches.length - 1) % matches.length);
              }
              if (event.key === "Enter" && suggestionsOpen && matches.length) {
                event.preventDefault(); pick(matches[activeResult]);
              }
            }}/>
          {query && <button className="search-clear" aria-label="검색어 지우기"
            onClick={() => { setQuery(""); setActiveType(null); setSuggestionsOpen(false); resetResults(); }}><Icon name="close" size={15}/></button>}
          {suggestionsOpen && query.trim() && <div className="search-results" id="search-results" role="listbox" aria-label="상품 검색 결과">
            {matches.length ? matches.map((p, index) => <button key={p.id} id={"result-" + index} role="option"
              aria-selected={index === activeResult} tabIndex={-1} disabled={!canAdd(p.id)} onClick={() => pick(p)}>
              <ProductPhoto product={p} size="thumb"/><span><strong>{p.name}</strong><small>{p.maker} · 담기</small></span><Icon name="plus" size={17}/>
            </button>) : <p>검색 결과가 없습니다.</p>}
          </div>}
        </div>
        <CategoryExplorer types={allTypes} recommendedIds={recommendedIds} selectedGroup={query.trim() && currentType ? currentType.category : group}
          selectedType={currentType?.id} onSelect={selectGroup}/>
      </div>
      {currentType && <div className="type-heading">
        <div><span className="type-progress" aria-live="polite">유형 {typeIndex + 1} / {typeGroups.length}</span>
          <h3>{currentType.label} <small>{currentType.products.length}개 상품</small></h3></div>
      </div>}
      <div className="picker-results" ref={resultsArea}>
        <div className="picker-grid" aria-label="상품 진열 목록">
          {currentType?.products.slice(0, limit).map(p => {
            const quantity = quantities.get(p.id) ?? 0, summary = priceSummaryFor(p.id);
            return <article className="shelf-card" key={p.id}>
              <ProductPhoto product={p}/>
              <div className="shelf-card-body"><span className="shelf-maker">{p.maker}</span><h3>{p.name}</h3>
                <p className="shelf-price">{summary.price === null
                  ? summary.hasHistorical ? "지난 조사 자료 있음" : "주변 가격 미확인"
                  : <>{summary.historical ? "지난 조사 최저 " : "비교 최저 "}<strong>{money(summary.price)}</strong></>}</p>
                {quantity ? <div className="shelf-stepper">
                  <button aria-label={"진열에서 " + p.name + " 한 개 빼기"} onClick={() => quantity === 1 ? onRemove(p.id) : onQuantity(p.id, quantity - 1)}><Icon name="minus" size={17}/></button>
                  <span aria-label="담은 수량">{quantity}개</span>
                  <button aria-label={"진열에서 " + p.name + " 한 개 더 담기"} disabled={!canAdd(p.id)} onClick={() => onAdd(p.id)}><Icon name="plus" size={17}/></button>
                </div> : <button className="shelf-add" disabled={!canAdd(p.id)} onClick={() => onAdd(p.id)}
                  aria-label={p.name + " 장바구니에 담기"}><Icon name="plus" size={17}/> 담기</button>}
              </div>
            </article>;
          })}
          {!!currentType && currentType.products.length > limit && <button className="picker-more" onClick={() => setLimit(value => value + 24)}>상품 더 보기</button>}
          {!currentType && <p className="picker-empty">표시할 상품이 없어요. 다른 분류나 검색어를 골라 보세요.</p>}
        </div>
      </div>
      {currentType && <div className="type-navigation" role="group" aria-label="상품 유형 순서">
        <button className="type-prev" disabled={typeIndex === 0} onClick={() => selectType(typeGroups[typeIndex - 1].id)}>
          <Icon name="arrow" size={16}/> 이전 유형</button>
        <span>{typeQuantity ? `이 유형에서 ${typeQuantity}개 담음` : "아직 담은 상품 없음"}</span>
        {typeIndex < typeGroups.length - 1 ? <button className="type-next" onClick={() => selectType(typeGroups[typeIndex + 1].id)}>
          {typeQuantity ? "다음 유형" : "건너뛰기"} <Icon name="arrow" size={16}/></button>
          : <span className="type-last">마지막 유형</span>}
      </div>}
      <div className="picker-footer">
        <button className="text-button" onClick={() => setCreditsOpen(true)}>사진 출처와 이용조건</button>
        <button className="primary-button picker-done" onClick={onClose}><Icon name="basket" size={18}/> {total}개 · 선택 완료</button>
      </div>
    </Modal>
    {creditsOpen && <PhotoCredits onClose={() => setCreditsOpen(false)}/>}
  </>;
}

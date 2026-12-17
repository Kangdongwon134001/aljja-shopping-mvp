import { useEffect, useMemo, useRef, useState } from "react";
import type { CartItem, Product } from "../types";
import { money } from "../domain";
import { createProductSearch } from "../search";
import { productGroup, shelfGroups, type ShelfGroup } from "../product-visuals";
import { Icon } from "./Icons";
import { Modal } from "./Modal";
import { PhotoCredits } from "./PhotoCredits";
import { ProductPhoto } from "./ProductPhoto";

const featured = ["매일우유 오리지널(900ml)", "햇반(3개입)", "진라면 순한맛(5개입)",
  "CJ 1등급 깨끗한 계란(15개)", "신라면(5개입)", "오리온 초코파이(18개입)",
  "안성탕면(5개입)", "진라면 매운맛(5개입)", "삼다수(500ml)", "너구리(5개입)",
  "농심 새우깡(90g)", "비비고 포기배추김치(2.6kg)", "행복한콩 부침두부(300g)"];
const featuredRank = new Map(featured.map((name, index) => [name, index]));

export function ProductPicker({ products, items, priceFor, onAdd, onQuantity, onRemove, onClose }: {
  products: Product[]; items: CartItem[]; priceFor: (id: string) => number | null;
  onAdd: (id: string) => void; onQuantity: (id: string, quantity: number) => void;
  onRemove: (id: string) => void; onClose: () => void;
}) {
  const [group, setGroup] = useState<ShelfGroup>("추천");
  const [query, setQuery] = useState("");
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [activeResult, setActiveResult] = useState(0);
  const [limit, setLimit] = useState(24);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const searchBox = useRef<HTMLDivElement>(null);
  const resultsArea = useRef<HTMLDivElement>(null);
  const search = useMemo(() => createProductSearch(products), [products]);
  const matches = useMemo(() => search(query), [search, query]);
  const quantities = useMemo(() => new Map(items.map(item => [item.productId, item.quantity])), [items]);
  const results = useMemo(() => {
    if (query.trim()) return matches;
    const subset = group === "전체" || group === "추천" ? products : products.filter(p => productGroup(p) === group);
    return [...subset].sort((a, b) => {
      const rankA = featuredRank.get(a.name) ?? 1000, rankB = featuredRank.get(b.name) ?? 1000;
      return rankA - rankB || a.name.localeCompare(b.name, "ko");
    });
  }, [products, group, query, matches]);
  useEffect(() => {
    function close(event: PointerEvent) {
      if (!searchBox.current?.contains(event.target as Node)) setSuggestionsOpen(false);
    }
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);
  function resetResults() { setLimit(24); resultsArea.current?.scrollTo({ top: 0 }); }
  function selectGroup(value: ShelfGroup) {
    setGroup(value); setQuery(""); setSuggestionsOpen(false); resetResults();
  }
  function canAdd(id: string) {
    const quantity = quantities.get(id);
    return quantity ? quantity < 99 : items.length < 50;
  }
  function pick(product: Product) {
    if (canAdd(product.id)) onAdd(product.id);
    setSuggestionsOpen(false);
  }
  const total = items.reduce((sum, item) => sum + item.quantity, 0);
  return <>
    <Modal title="상품 고르기" className="product-picker" onClose={onClose}>
      <p className="picker-description">필요한 상품을 찾아 장바구니에 담아 보세요.</p>
      <div className="picker-tools">
        <div className="search-box picker-search" ref={searchBox}>
          <Icon name="search" size={19}/>
          <input id="product-search" aria-label="상품명 검색" role="combobox" aria-expanded={suggestionsOpen && !!query.trim()}
            aria-controls="search-results" aria-activedescendant={suggestionsOpen && query.trim() && matches.length ? "result-" + activeResult : undefined}
            placeholder="상품명 또는 브랜드 검색" value={query} onFocus={() => setSuggestionsOpen(true)}
            onChange={event => { setQuery(event.target.value); setActiveResult(0); setSuggestionsOpen(true); resetResults(); }}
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
            onClick={() => { setQuery(""); setSuggestionsOpen(false); resetResults(); }}><Icon name="close" size={15}/></button>}
          {suggestionsOpen && query.trim() && <div className="search-results" id="search-results" role="listbox" aria-label="상품 검색 결과">
            {matches.length ? matches.map((p, index) => <button key={p.id} id={"result-" + index} role="option"
              aria-selected={index === activeResult} tabIndex={-1} disabled={!canAdd(p.id)} onClick={() => pick(p)}>
              <ProductPhoto product={p} size="thumb"/><span><strong>{p.name}</strong><small>{p.maker}</small></span><Icon name="plus" size={17}/>
            </button>) : <p>검색 결과가 없습니다.</p>}
          </div>}
        </div>
        <div className="shelf-groups" aria-label="상품 분류">
          {shelfGroups.map(value => <button key={value} aria-pressed={group === value && !query.trim()}
            onClick={() => selectGroup(value)}>{value}</button>)}
        </div>
      </div>
      <div className="picker-results" ref={resultsArea}>
        <div className="picker-grid" aria-label="상품 진열 목록">
          {results.slice(0, limit).map(p => {
            const quantity = quantities.get(p.id) ?? 0, price = priceFor(p.id);
            return <article className="shelf-card" key={p.id}>
              <ProductPhoto product={p}/>
              <div className="shelf-card-body"><span className="shelf-maker">{p.maker}</span><h3>{p.name}</h3>
                <p className="shelf-price">{price === null ? "주변 가격 미확인" : <>조사 최저 <strong>{money(price)}</strong></>}</p>
                {quantity ? <div className="shelf-stepper">
                  <button aria-label={"진열에서 " + p.name + " 한 개 빼기"} onClick={() => quantity === 1 ? onRemove(p.id) : onQuantity(p.id, quantity - 1)}><Icon name="minus" size={17}/></button>
                  <span aria-label="담은 수량">{quantity}개</span>
                  <button aria-label={"진열에서 " + p.name + " 한 개 더 담기"} disabled={!canAdd(p.id)} onClick={() => onAdd(p.id)}><Icon name="plus" size={17}/></button>
                </div> : <button className="shelf-add" disabled={!canAdd(p.id)} onClick={() => onAdd(p.id)}
                  aria-label={p.name + " 장바구니에 담기"}><Icon name="plus" size={17}/> 담기</button>}
              </div>
            </article>;
          })}
          {results.length > limit && <button className="picker-more" onClick={() => setLimit(value => value + 24)}>상품 더 보기</button>}
          {!results.length && <p className="picker-empty">표시할 상품이 없어요. 다른 분류나 검색어를 골라 보세요.</p>}
        </div>
      </div>
      <div className="picker-footer">
        <button className="text-button" onClick={() => setCreditsOpen(true)}>사진 출처와 이용조건</button>
        <button className="primary-button picker-done" onClick={onClose}><Icon name="basket" size={18}/> {total}개 · 선택 완료</button>
      </div>
    </Modal>
    {creditsOpen && <PhotoCredits onClose={() => setCreditsOpen(false)}/>}
  </>;
}

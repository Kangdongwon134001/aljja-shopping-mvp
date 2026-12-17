import { useEffect, useMemo, useRef, useState } from "react";
import type { CartItem, Product } from "../types";
import { money } from "../domain";
import { createProductSearch } from "../search";
import { productGroup, productVisual, shelfGroups, type ShelfGroup } from "../product-visuals";
import { Icon } from "./Icons";
import { ProductPhoto } from "./ProductPhoto";

const featured = ["매일우유 오리지널(900ml)", "햇반(3개입)", "진라면 순한맛(5개입)",
  "CJ 1등급 깨끗한 계란(15개)", "신라면(5개입)", "행복한콩 부침두부(300g)",
  "너구리(5개입)", "농심 새우깡(90g)", "안성탕면(5개입)", "코카콜라(1.8L)",
  "비비고 포기배추김치(2.6kg)", "해표 맑고 신선한 식용유(900ml)", "진라면 매운맛(5개입)"];
const featuredRank = new Map(featured.map((name, index) => [name, index]));

export function ProductShelf({ products, items, priceFor, onAdd, onQuantity, onRemove, onViewCart, onCredits, active }: {
  products: Product[]; items: CartItem[]; priceFor: (id: string) => number | null;
  onAdd: (id: string) => void; onQuantity: (id: string, quantity: number) => void; onRemove: (id: string) => void;
  onViewCart: () => void; onCredits: () => void; active: boolean;
}) {
  const [group, setGroup] = useState<ShelfGroup>("추천");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeResult, setActiveResult] = useState(0);
  const [limit, setLimit] = useState(16);
  const [scroll, setScroll] = useState({ start: true, end: false });
  const searchBox = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const search = useMemo(() => createProductSearch(products), [products]);
  const matches = useMemo(() => search(query), [search, query]);
  const quantities = useMemo(() => new Map(items.map(item => [item.productId, item.quantity])), [items]);
  const results = useMemo(() => {
    if (query.trim()) return matches;
    const subset = group === "전체" || group === "추천" ? products : products.filter(p => productGroup(p) === group);
    return [...subset].sort((a, b) => {
      const rankA = featuredRank.get(a.name) ?? 1000, rankB = featuredRank.get(b.name) ?? 1000;
      return rankA - rankB || Number(!!productVisual(b)) - Number(!!productVisual(a)) || a.name.localeCompare(b.name, "ko");
    });
  }, [products, group, query, matches]);
  function updateScroll() {
    const el = rail.current;
    if (el) setScroll({ start: el.scrollLeft < 2, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2 });
  }
  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    updateScroll();
    const observer = new ResizeObserver(updateScroll);
    observer.observe(el);
    return () => observer.disconnect();
  }, [results, limit, active]);
  useEffect(() => {
    function close(e: PointerEvent) { if (!searchBox.current?.contains(e.target as Node)) setOpen(false); }
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);
  function resetRail() { rail.current?.scrollTo({ left: 0 }); }
  function selectGroup(value: ShelfGroup) { setGroup(value); setQuery(""); setOpen(false); setLimit(16); resetRail(); }
  function pick(product: Product) { onAdd(product.id); setQuery(""); setOpen(false); setGroup("추천"); setLimit(16); resetRail(); }
  function slide(direction: number) { const el = rail.current; el?.scrollBy({ left: direction * el.clientWidth * .8, behavior: "smooth" }); }
  function more() {
    const el = rail.current, position = el?.scrollWidth ?? 0;
    setLimit(value => value + 24);
    requestAnimationFrame(() => { if (el) el.scrollTo({ left: position - el.clientWidth + 80, behavior: "smooth" }); });
  }
  const total = items.reduce((sum, item) => sum + item.quantity, 0);
  return <section className={"panel product-shelf " + (active ? "mobile-active" : "")} aria-labelledby="shelf-title">
    <div className="shelf-heading">
      <div><h2 id="shelf-title">상품 고르기</h2><p>사진을 살펴보고 필요한 상품을 장바구니에 담아 보세요.</p></div>
      <button className="shelf-cart-button" onClick={onViewCart}><Icon name="basket" size={19}/> 장바구니 <strong>{total}</strong></button>
    </div>
    <div className="shelf-tools">
      <div className="shelf-groups" aria-label="상품 분류">
        {shelfGroups.map(value => <button key={value} aria-pressed={group === value && !query.trim()}
          onClick={() => selectGroup(value)}>{value}</button>)}
      </div>
      <div className="search-box shelf-search" ref={searchBox}>
        <Icon name="search" size={19}/>
        <input id="product-search" aria-label="상품명 검색" role="combobox" aria-expanded={open && !!query.trim()}
          aria-controls="search-results" aria-activedescendant={open && query.trim() && matches.length ? "result-" + activeResult : undefined}
          placeholder="상품명 또는 브랜드 검색" value={query} onFocus={() => setOpen(true)}
          onChange={e => { setQuery(e.target.value); setActiveResult(0); setOpen(true); setLimit(16); resetRail(); }}
          onKeyDown={e => {
            if (e.key === "Escape") setOpen(false);
            if (e.key === "ArrowDown" && matches.length) { e.preventDefault(); setOpen(true); setActiveResult(i => (i + 1) % matches.length); }
            if (e.key === "ArrowUp" && matches.length) { e.preventDefault(); setActiveResult(i => (i + matches.length - 1) % matches.length); }
            if (e.key === "Enter" && open && matches.length) { e.preventDefault(); pick(matches[activeResult]); }
          }}/>
        {query && <button className="search-clear" aria-label="검색어 지우기" onClick={() => { setQuery(""); setOpen(false); }}><Icon name="close" size={15}/></button>}
        {open && query.trim() && <div className="search-results" id="search-results" role="listbox" aria-label="상품 검색 결과">
          {matches.length ? matches.map((p, index) => <button key={p.id} id={"result-" + index} role="option"
            aria-selected={index === activeResult} tabIndex={-1} onClick={() => pick(p)}>
            <ProductPhoto product={p} size="thumb"/><span><strong>{p.name}</strong><small>{p.maker}</small></span><Icon name="plus" size={17}/>
          </button>) : <p>검색 결과가 없습니다.</p>}
        </div>}
      </div>
    </div>
    <div className="shelf-rail" ref={rail} onScroll={updateScroll} aria-label="상품 진열 목록">
      {results.slice(0, limit).map((p, index) => {
        const quantity = quantities.get(p.id) ?? 0, price = priceFor(p.id);
        return <article className="shelf-card" key={p.id}>
          <ProductPhoto product={p}/>
          <div className="shelf-card-body"><span className="shelf-maker">{p.maker}</span><h3>{p.name}</h3>
            <p className="shelf-price">{price === null ? "주변 가격 미확인" : <>조사 최저 <strong>{money(price)}</strong></>}</p>
            {quantity ? <div className="shelf-stepper">
              <button aria-label={"진열에서 " + p.name + " 한 개 빼기"} onClick={() => quantity === 1 ? onRemove(p.id) : onQuantity(p.id, quantity - 1)}><Icon name="minus" size={17}/></button>
              <span aria-label="담은 수량">{quantity}개</span>
              <button aria-label={"진열에서 " + p.name + " 한 개 더 담기"} disabled={quantity >= 99} onClick={() => onAdd(p.id)}><Icon name="plus" size={17}/></button>
            </div> : <button className="shelf-add" disabled={items.length >= 50} onClick={() => onAdd(p.id)}
              aria-label={p.name + " 장바구니에 담기"}><Icon name="plus" size={17}/> 담기</button>}
          </div>
        </article>;
      })}
      {results.length > limit && <button className="shelf-more" onClick={more}><Icon name="plus" size={22}/> 더 보기</button>}
      {!results.length && <p className="shelf-empty">이 분류에 표시할 상품이 없어요. 다른 분류나 검색어를 골라 보세요.</p>}
    </div>
    <div className="shelf-footer"><button className="text-button" onClick={onCredits}>사진 출처와 이용조건</button>
      <div className="shelf-arrows" aria-label="상품 넘기기">
        <button aria-label="이전 상품 보기" disabled={scroll.start} onClick={() => slide(-1)}><Icon name="arrow" size={18}/></button>
        <button aria-label="다음 상품 보기" disabled={scroll.end} onClick={() => slide(1)}><Icon name="arrow" size={18}/></button>
      </div>
    </div>
  </section>;
}

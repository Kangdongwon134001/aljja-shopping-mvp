import { useEffect, useRef, useState } from "react";
import { shelfGroups, type ShelfGroup } from "../product-visuals";
import type { ProductTypeGroup } from "../product-types";
import { Icon } from "./Icons";

type Category = Exclude<ShelfGroup, "추천" | "전체">;
const sections: Record<Category, [string, string[]][]> = {
  "유제품": [["우유·두유", ["우유", "두유"]], ["치즈·버터", ["치즈", "버터", "마가린"]], ["요거트", ["요구르트"]]],
  "쌀·밥": [["쌀", ["쌀"]], ["밥류", ["즉석밥", "컵밥", "볶음밥"]]],
  "면·간편식": [["면류", ["라면", "냉면", "우동", "국수", "당면", "파스타"]],
    ["간편식", ["만두", "떡볶이", "유부초밥", "카레", "짜장", "국·탕", "죽", "수프", "돈가스", "너겟·치킨", "핫도그"]]],
  "신선식품": [["달걀·콩류", ["달걀", "두부", "콩나물"]], ["육류·가공육", ["훈제오리", "닭고기", "햄", "베이컨", "소시지"]],
    ["수산·반찬", ["연어", "참치캔", "어묵", "맛살", "젓갈", "김치", "단무지", "과일 통조림"]], ["유아식", ["분유", "이유식"]]],
  "음료": [["생수·탄산", ["생수", "탄산수", "콜라", "사이다"]], ["커피·차", ["커피믹스", "네스프레소 캡슐", "돌체구스토 캡슐", "인스턴트 커피", "컵·병 커피", "차"]],
    ["주스·기능음료", ["주스", "스포츠음료", "에너지음료", "단백질음료", "비타민음료"]], ["주류", ["맥주", "소주", "막걸리"]]],
  "간식": [["빵·시리얼", ["식빵", "버터롤", "빵", "시리얼"]], ["과자·초콜릿", ["과자", "크래커", "초코파이", "초콜릿", "견과류"]],
    ["캔디·아이스크림", ["캔디", "껌", "젤리", "아이스크림"]]],
  "조미료": [["기본 양념", ["설탕", "소금", "간장", "고추장", "된장", "쌈장", "조미료"]],
    ["기름·소스", ["식용유", "참기름", "식초", "액젓", "와사비", "마요네즈", "케첩", "드레싱"]],
    ["가루·기타", ["밀가루", "부침가루", "고춧가루", "참깨", "물엿·올리고당", "잼", "꿀", "김", "미역"]]],
  "생활용품": [["욕실·구강", ["치약", "칫솔", "가글", "샴푸", "헤어 트리트먼트", "바디워시", "비누", "핸드워시", "면도날"]],
    ["위생·뷰티", ["화장지", "미용티슈", "물티슈", "생리대", "기저귀·패드", "로션", "립케어", "선크림", "염색약", "마스크"]],
    ["세탁·청소", ["세탁세제", "섬유유연제", "주방세제", "청소세제", "물걸레청소포", "고무장갑", "탈취제", "벌레약"]],
    ["주방·기타", ["키친타월", "랩", "지퍼백", "비닐백", "알루미늄 호일", "종이호일", "건전지", "부탄가스", "밴드", "반려동물 사료", "반려동물 패드"]]],
  "기타": [],
};

function CategoryIcon({ category }: { category: ShelfGroup }) {
  const paths: Record<ShelfGroup, React.ReactNode> = {
    "추천": <><path d="m12 3 2.5 5.2 5.8.8-4.2 4.1 1 5.8-5.1-2.7-5.1 2.7 1-5.8L3.7 9l5.8-.8z"/></>,
    "전체": <><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></>,
    "유제품": <><path d="M7 8 9 3h7l2 5v13H6V8zM7 8h11M9 3l2 5v13"/></>,
    "쌀·밥": <><path d="M3 12h18c-1 6-4 9-9 9s-8-3-9-9zM6 12c0-5 3-8 6-8s6 3 6 8"/></>,
    "면·간편식": <><path d="M3 13h18c-1 5-4 8-9 8s-8-3-9-8zM6 9c2-3 4 3 6 0s4 3 6 0M15 3l5 4"/></>,
    "신선식품": <><path d="M5 19c1-6 3-12 14-15 1 10-4 16-13 15M6 19l10-10"/></>,
    "음료": <><path d="M6 8h12l-2 13H8zM8 4h8M14 4l-2 4"/></>,
    "간식": <><path d="M7 3h10l2 3-1 15H6L5 6zM6 7h12M7 17h10"/></>,
    "조미료": <><path d="M8 7h8l2 4v9H6v-9zM8 3h8v4H8zM7 13h10"/></>,
    "생활용품": <><path d="M9 7h6v3l3 3v8H6v-8l3-3zM9 7V4h9M10 15h4"/></>,
    "기타": <><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></>,
  };
  return <svg className="category-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[category]}</svg>;
}

function makeSections(category: ShelfGroup, types: ProductTypeGroup[], recommendedIds: Set<string>) {
  if (category === "전체" || category === "추천") return shelfGroups.slice(2).flatMap(label => {
    if (label === "전체" || label === "추천") return [];
    const items = types.filter(t => t.category === label && (category === "전체" || recommendedIds.has(t.id)));
    return items.length ? [{ label, items }] : [];
  });
  const used = new Set<string>();
  const result = sections[category].map(([label, ids]) => {
    const items = ids.flatMap(id => { const type = types.find(t => t.category === category && t.id === id);
      if (type) used.add(id); return type ? [type] : []; });
    return { label, items };
  }).filter(section => section.items.length);
  const rest = types.filter(t => t.category === category && !used.has(t.id));
  return rest.length ? [...result, { label: "그 밖의 상품", items: rest }] : result;
}

export function CategoryExplorer({ types, recommendedIds, selectedGroup, selectedType, onSelect }: {
  types: ProductTypeGroup[]; recommendedIds: Set<string>; selectedGroup: ShelfGroup; selectedType?: string;
  onSelect: (group: ShelfGroup, type?: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<ShelfGroup>(selectedGroup);
  const root = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const details = useRef<HTMLDivElement>(null);
  const categoryButtons = useRef(new Map<ShelfGroup, HTMLButtonElement>());
  const available = shelfGroups.filter(group => group === "전체" || group === "추천" || types.some(t => t.category === group));
  const entries = makeSections(preview, types, recommendedIds);
  useEffect(() => {
    if (!open) return;
    const button = categoryButtons.current.get(preview), rail = button?.parentElement;
    button?.focus({ preventScroll: true });
    if (button && rail) {
      const item = button.getBoundingClientRect(), bounds = rail.getBoundingClientRect();
      if (item.top < bounds.top) rail.scrollTop -= bounds.top - item.top;
      else if (item.bottom > bounds.bottom) rail.scrollTop += item.bottom - bounds.bottom;
    }
    // Focus the current category when the menu opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEffect(() => {
    if (!open) return;
    function close(event: PointerEvent) { if (!root.current?.contains(event.target as Node)) setOpen(false); }
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  function choose(group: ShelfGroup, type?: string) {
    onSelect(group, type); setOpen(false); toggle.current?.focus({ preventScroll: true });
  }
  return <div className="category-explorer" ref={root} onBlur={event => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node)) setOpen(false);
  }} onKeyDown={event => {
    if (open && event.key === "Escape") {
      event.preventDefault(); event.stopPropagation(); setOpen(false); toggle.current?.focus();
    }
  }}>
    <div className="category-bar">
      <button ref={toggle} className="category-toggle" aria-expanded={open} aria-controls="category-menu"
        onClick={() => { if (!open) setPreview(selectedGroup); setOpen(!open); }}>
        <CategoryIcon category="전체"/> 전체 카테고리 <Icon name="chevron" size={17}/>
      </button>
      <div className="category-breadcrumb"><span>{selectedGroup}</span>{selectedType && <><Icon name="chevron" size={15}/><strong>{selectedType}</strong></>}</div>
    </div>
    {open && <div className="category-menu" id="category-menu" role="region" aria-label="전체 카테고리 메뉴">
      <nav className="category-rail" aria-label="상품 분류" onKeyDown={event => {
        const index = available.indexOf(preview);
        const next = event.key === "ArrowDown" ? Math.min(available.length - 1, index + 1)
          : event.key === "ArrowUp" ? Math.max(0, index - 1) : event.key === "Home" ? 0 : event.key === "End" ? available.length - 1 : -1;
        if (next >= 0) { event.preventDefault(); categoryButtons.current.get(available[next])?.focus(); }
        if (event.key === "ArrowRight") { event.preventDefault(); details.current?.querySelector<HTMLButtonElement>("button")?.focus(); }
      }}>
        {available.map(group => <button key={group} ref={node => { if (node) categoryButtons.current.set(group, node); else categoryButtons.current.delete(group); }}
          aria-pressed={preview === group} onPointerEnter={event => { if (event.pointerType === "mouse") setPreview(group); }}
          onFocus={() => setPreview(group)} onClick={() => setPreview(group)}>
          <CategoryIcon category={group}/><span>{group}</span><Icon name="chevron" size={14} className="category-arrow"/>
        </button>)}
      </nav>
      <div className="category-details" key={preview} ref={details} onKeyDown={event => {
        if (event.key === "ArrowLeft") { event.preventDefault(); categoryButtons.current.get(preview)?.focus(); }
      }}>
        <div className="category-details-head"><h3>{preview}</h3>
          <button onClick={() => choose(preview)}>{preview === "추천" ? "추천 전체 보기" : preview === "전체" ? "전체 상품 보기" : "이 분류 전체 보기"} <Icon name="arrow" size={15}/></button>
        </div>
        {entries.length ? <div className="category-sections">{entries.map(section => <section key={section.label}>
          <h4>{section.label}</h4><div>{section.items.map(type => <button key={type.id} aria-current={selectedType === type.id ? "true" : undefined}
            onClick={() => choose(preview, type.id)}>{type.label}</button>)}</div>
        </section>)}</div> : <p className="category-empty">이 분류에 상품이 없어요.</p>}
      </div>
    </div>}
  </div>;
}

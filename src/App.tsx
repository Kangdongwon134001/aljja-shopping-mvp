import { useEffect, useMemo, useState } from "react";
import type { CartItem, Catalog, PlaceCatalog, RouteMatrix, SavedList, Store, TravelSettings } from "./types";
import { calculatePlans, comparePurchasePlans, distanceKm, km, missingProducts, money, nearbyPlaces, nearbyStores, usablePrice, withRoutePath, type PurchaseComparison } from "./domain";
import { readState, starterItems, writeState } from "./storage";
import { BrandMark, Icon } from "./components/Icons";
import { ProductPhoto } from "./components/ProductPhoto";
import { ProductPicker } from "./components/ProductPicker";
import { productVisual } from "./product-visuals";
import { LocationModal } from "./components/LocationModal";
import { DEMO_ORIGIN, locationFailureMessage, type LocationStatus, type Origin } from "./location";
import { useOriginLocation } from "./useOriginLocation";
import { SettingsModal, type FuelInfo } from "./components/SettingsModal";
import { SavedModal } from "./components/SavedModal";
import { Modal } from "./components/Modal";
import { StoreMap } from "./components/StoreMap";
import { StoreCheckModal } from "./components/StoreCheckModal";
import { effectiveCatalog, hoursStatus, readChecks, upsertCheck, writeChecks, type StoreCheck } from "./local-checks";

type Dialog = "location" | "destination" | "settings" | "saved" | "sources" | "clear" | "store-check" | "products" | null;
type Strategy = "recommend" | "single" | "split";
type MobileTab = "cart" | "map" | "plan";
type StoreFilter = "all" | "priced" | "locations";
const asset = (name: string) => new URL("data/" + name, new URL(import.meta.env.BASE_URL, window.location.href)).href;
const dateLabel = (date: string) => date.slice(0, 10).replaceAll("-", ".");
const shortDate = (date: string) => date.slice(5, 10).replace("-", ".");
function LocationFeedback({ status, origin, onLocate, onAddress }: {
  status: LocationStatus; origin: Origin; onLocate: () => void; onAddress: () => void;
}) {
  if (status === "idle") return null;
  const failed = status !== "locating" && status !== "located" && status !== "manual";
  const message = status === "locating" ? "기기 위치를 찾고 있어요. 권한 창이 뜨면 허용해 주세요."
    : status === "located" ? "기기 위치를 기준으로 주변 매장을 찾아요."
    : status === "manual" ? "직접 선택한 위치를 사용 중이에요."
    : locationFailureMessage(status) + (origin.source === "example" ? " 현재는 예시 위치예요." : " 기존 위치를 유지해요.");
  return <div className={"location-feedback " + (failed ? "location-feedback-warning" : "")}>
    <p role="status">{message}</p>
    {failed && <div className="location-feedback-actions">
      <button onClick={onLocate}>GPS 다시 시도</button><button onClick={onAddress}>주소 선택</button>
    </div>}
  </div>;
}

function ComparisonNote({ comparison, loading }: { comparison: PurchaseComparison; loading: boolean }) {
  const { single, split, reason, splitSavings } = comparison;
  if (reason === "empty") return null;
  const calculating = reason === "unknown" && loading;
  const title = calculating ? "이동비 계산 중이에요" : reason === "cheaper" ? "나눠 사면 더 저렴해요"
    : reason === "no-single" ? "한 곳에서 구매하기 어려워요" : "한 곳 방문을 추천해요";
  const detail = calculating ? "도로망을 확인한 뒤 한 곳 방문과 비교해요." : reason === "cheaper" ? `이동비 포함 ${money(splitSavings!)} 절약할 수 있어요.`
    : reason === "equal" ? "두 방식의 총비용이 같아 방문 횟수가 적은 쪽을 추천해요."
    : reason === "costlier" ? `나눠 사면 이동비 포함 ${money(-splitSavings!)} 더 들어요.`
    : reason === "unknown" ? "이동비가 확인되지 않아 나눠 사기의 절약 여부를 판단할 수 없어요."
    : reason === "no-single" ? "한 매장에서 모든 상품의 비교 가격이 확인되지 않아 여러 매장을 방문해야 해요."
    : "현재 비교 가격으로는 나눠 살 조합이 없어요.";
  return <div className={"comparison-note " + (reason === "cheaper" ? "comparison-saving" : "")} role="status">
    <strong>{title}</strong><span>{detail}</span>
    {single?.totalCost != null && split?.totalCost != null &&
      <small>한 곳 {money(single.totalCost)} · 나눠 사기 {money(split.totalCost)}</small>}
  </div>;
}

function CostBreakdown({ comparison }: { comparison: PurchaseComparison }) {
  const options = [
    ...(comparison.single ? [{ label: "한 곳", plan: comparison.single }] : []),
    ...(comparison.split ? [{ label: "나눠 사기", plan: comparison.split }] : []),
  ];
  if (!options.length) return null;
  return <details className="cost-breakdown">
    <summary>비용 비교 내역</summary>
    <table>
      <thead><tr><th scope="col">항목</th>{options.map(({ label }) => <th scope="col" key={label}>{label}</th>)}</tr></thead>
      <tbody>
        <tr><th scope="row">상품값</th>{options.map(({ label, plan }) => <td key={label}>{money(plan.goodsCost)}</td>)}</tr>
        <tr><th scope="row">이동비</th>{options.map(({ label, plan }) => <td key={label}>{plan.travelCost === null ? "미확인" : money(plan.travelCost)}</td>)}</tr>
        <tr><th scope="row">총액</th>{options.map(({ label, plan }) => <td key={label}>{plan.totalCost === null ? "계산 불가" : money(plan.totalCost)}</td>)}</tr>
      </tbody>
    </table>
    <p>모든 상품의 가격 자료가 있는 조합만 표시해요. 이동비가 없으면 총액을 비교하지 않아요.</p>
  </details>;
}

export default function App() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [fuel, setFuel] = useState<FuelInfo | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError("");
    fetch(asset("catalog.json"), { signal: controller.signal }).then(r => {
      if (!r.ok) throw new Error();
      return r.json() as Promise<Catalog>;
    }).then(data => {
      if (data.schemaVersion !== 1 || !data.stores?.length || !data.products?.length) throw new Error();
      setCatalog(data);
    }).catch(() => { if (!controller.signal.aborted) setError("가격 자료를 불러오지 못했습니다."); });
    fetch(asset("fuel.json"), { signal: controller.signal }).then(r => r.ok ? r.json() : null)
      .then(data => { if (data?.priceKRWPerLiter > 0) setFuel(data as FuelInfo); }).catch(() => {});
    return () => controller.abort();
  }, [retry]);
  if (error) return <div className="loading-page"><BrandMark/><h1>자료를 불러오지 못했어요</h1>
    <button className="primary-button" onClick={() => setRetry(n => n + 1)}>다시 시도</button></div>;
  if (!catalog) return <div className="loading-page"><BrandMark/><p>장보기 자료를 불러오는 중입니다.</p></div>;
  return <Workspace catalog={catalog} fuel={fuel}/>;
}

function Workspace({ catalog, fuel }: { catalog: Catalog; fuel: FuelInfo | null }) {
  const [initial] = useState(() => readState(catalog));
  const [items, setItems] = useState<CartItem[]>(() => initial?.items ?? starterItems(catalog));
  const [lists, setLists] = useState<SavedList[]>(() => initial?.lists ?? []);
  const [settings, setSettings] = useState<TravelSettings>(() => initial?.settings ?? {
    mode: "car", fuelPrice: fuel?.priceKRWPerLiter ?? 0, efficiency: 12, fuelSource: "regional",
  });
  const [example, setExample] = useState(initial?.example ?? (items.length > 0));
  const { origin, status: locationStatus, locate, chooseOrigin } = useOriginLocation();
  const [destination, setDestination] = useState<Origin | null>(null);
  const [checks, setChecks] = useState<StoreCheck[]>(() => readChecks(catalog));
  const [now, setNow] = useState(Date.now);
  const [onlyConfirmed, setOnlyConfirmed] = useState(false);
  const [checkTarget, setCheckTarget] = useState<{ id: string; name: string } | null>(null);
  const [radius, setRadius] = useState(10);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [strategy, setStrategy] = useState<Strategy>("recommend");
  const [selected, setSelected] = useState<string | null>(null);
  const [tab, setTab] = useState<MobileTab>("cart");
  const [mobileControlsOpen, setMobileControlsOpen] = useState(false);
  const [matrix, setMatrix] = useState<RouteMatrix | null>(null);
  const [routeState, setRouteState] = useState<"loading" | "ready" | "unavailable">("loading");
  const [notice, setNotice] = useState("");
  const [placeCatalog, setPlaceCatalog] = useState<PlaceCatalog | null>(null);
  const [placeError, setPlaceError] = useState(false);
  const [placeRetry, setPlaceRetry] = useState(0);
  const [storeFilter, setStoreFilter] = useState<StoreFilter>("all");
  const [storeQuery, setStoreQuery] = useState("");
  const [includeConvenience, setIncludeConvenience] = useState(false);
  const [placeLimit, setPlaceLimit] = useState(25);
  useEffect(() => {
    if (fuel) setSettings(current => current.fuelSource === "regional" && current.fuelPrice !== fuel.priceKRWPerLiter
      ? { ...current, fuelPrice: fuel.priceKRWPerLiter } : current);
  }, [fuel]);
  useEffect(() => {
    const controller = new AbortController();
    setPlaceError(false);
    fetch(asset("places.json"), { signal: controller.signal }).then(response => {
      if (!response.ok) throw new Error();
      return response.json() as Promise<PlaceCatalog>;
    }).then(data => {
      if (data.schemaVersion !== 1 || !Array.isArray(data.places)) throw new Error();
      setPlaceCatalog(data);
    }).catch(() => { if (!controller.signal.aborted) setPlaceError(true); });
    return () => controller.abort();
  }, [placeRetry]);
  useEffect(() => { writeChecks(checks); }, [checks]);
  useEffect(() => { setSelected(null); setPlaceLimit(25); }, [origin]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const pricingCatalog = useMemo(() => effectiveCatalog(catalog, placeCatalog?.places ?? [],
    placeCatalog?.source ?? "", placeCatalog?.sourceMonth ?? "", checks, now, onlyConfirmed),
  [catalog, placeCatalog, checks, now, onlyConfirmed]);
  const pricedIds = useMemo(() => new Set(pricingCatalog.stores.map(s => s.id)), [pricingCatalog]);
  const stores = useMemo(() => nearbyStores(pricingCatalog.stores, origin, radius, destination)
    .sort((a, b) => distanceKm(origin, a) - distanceKm(origin, b)), [pricingCatalog, origin, radius, destination]);
  const places = useMemo(() => nearbyPlaces(
    (placeCatalog?.places ?? []).filter(p => !pricedIds.has(p.id) && (includeConvenience || p.category !== "편의점")),
    origin, radius, destination
  ), [placeCatalog, includeConvenience, origin, radius, destination, pricedIds]);
  const searchKey = (text: string) => text.normalize("NFKC").toLowerCase().replace(/\s+/g, "");
  const filteredPlaces = useMemo(() => places.filter(p => searchKey(p.name + p.address).includes(searchKey(storeQuery))), [places, storeQuery]);
  const visiblePlaces = useMemo(() => storeFilter === "priced" ? [] : filteredPlaces.slice(0, placeLimit),
    [filteredPlaces, placeLimit, storeFilter]);
  const visibleStores = useMemo(() => storeFilter === "locations" ? [] : stores.filter(s =>
    searchKey(s.name + s.address).includes(searchKey(storeQuery))), [stores, storeFilter, storeQuery]);
  const products = useMemo(() => new Map(pricingCatalog.products.map(p => [p.id, p])), [pricingCatalog]);
  useEffect(() => { writeState({ items, lists, settings, initialized: true, example }); }, [items, lists, settings, example]);
  useEffect(() => {
    if (!stores.length) { setMatrix(null); setRouteState("unavailable"); return; }
    setMatrix(null); setRouteState("loading");
    const worker = new Worker(new URL("./road-worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (event: MessageEvent<{ ok: boolean; matrix?: RouteMatrix }>) => {
      if (!event.data.ok || !event.data.matrix || !Object.keys(event.data.matrix).length) {
        setMatrix(null); setRouteState("unavailable"); return;
      }
      setMatrix(event.data.matrix); setRouteState("ready");
    };
    worker.onerror = () => { setMatrix(null); setRouteState("unavailable"); };
    worker.postMessage({ url: asset("roads.json"), mode: settings.mode,
      points: [{ id: "origin", lat: origin.lat, lng: origin.lng },
        ...(destination ? [{ id: "destination", lat: destination.lat, lng: destination.lng }] : []),
        ...stores.map(s => ({ id: s.id, lat: s.lat, lng: s.lng }))] });
    return () => worker.terminate();
  }, [origin.lat, origin.lng, destination?.lat, destination?.lng, stores.map(s => s.id + ":" + s.lat + ":" + s.lng).join(";"), settings.mode]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 2500);
    return () => window.clearTimeout(timer);
  }, [notice]);
  const plans = useMemo(() => calculatePlans(items, pricingCatalog, stores, matrix, settings, destination ? "destination" : "origin"),
    [items, pricingCatalog, stores, matrix, settings, destination]);
  const comparison = useMemo(() => comparePurchasePlans(plans), [plans]);
  const { single, split } = comparison;
  const activeStrategy = (strategy === "split" && !comparison.allowSplit) || (strategy === "single" && !single)
    ? "recommend" : strategy;
  useEffect(() => {
    if (activeStrategy !== strategy) setStrategy(activeStrategy);
  }, [activeStrategy, strategy]);
  const plan = activeStrategy === "single" ? single : activeStrategy === "split" ? split : comparison.recommended;
  const fullCost = !!plan && plan.totalCost !== null;
  const mapPlan = useMemo(() => withRoutePath(plan, matrix), [plan, matrix]);
  const missing = useMemo(() => missingProducts(items, pricingCatalog, stores), [items, pricingCatalog, stores]);
  function add(id: string) {
    const existing = items.find(i => i.productId === id);
    if ((!existing && items.length >= 50) || (existing && existing.quantity >= 99)) {
      setNotice("장바구니 수량 한도에 도달했습니다.");
      return;
    }
    setItems(current => {
      const found = current.find(i => i.productId === id);
      return found ? current.map(i => i.productId === id ? { ...i, quantity: Math.min(99, i.quantity + 1) } : i)
        : current.length < 50 ? [...current, { productId: id, quantity: 1 }] : current;
    });
    setExample(false); setNotice("장바구니에 담았습니다.");
  }
  function changeQuantity(id: string, quantity: number) {
    setExample(false);
    setItems(current => current.map(i => i.productId === id ? { ...i, quantity: Math.min(99, Math.max(1, quantity)) } : i));
  }
  function remove(id: string) {
    setItems(current => current.filter(i => i.productId !== id)); setExample(false); setNotice("상품을 뺐습니다.");
  }
  function chooseStore(id: string) { setSelected(current => current === id ? null : id); }
  function selectOrigin(value: Origin) { chooseOrigin(value); setNotice("기준 위치를 변경했습니다."); }
  function openCheck(id: string, name: string) { setCheckTarget({ id, name }); setDialog("store-check"); }
  function openProducts() {
    setTab("cart");
    setDialog("products");
  }
  function priceFor(id: string) {
    const p = products.get(id)!;
    const prices = stores.map(s => usablePrice(p, s.id)).filter((v): v is number => v !== null);
    return prices.length ? Math.min(...prices) : null;
  }
  function openStore(store: Store) {
    setSelected(current => current === store.id ? null : store.id);
  }
  const planAmount = plan ? (fullCost ? plan.totalCost! : plan.goodsCost) : null;
  const savings = plan && plan.storeIds.length > 1 && comparison.reason === "cheaper"
    ? comparison.splitSavings : null;
  return <>
    <header className="site-header">
      <div className="header-inner">
        <button className="brand" aria-label="알짜 장보기 홈" onClick={() => { setTab("cart"); setDialog(null); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
          <BrandMark/><span>알짜</span></button>
        <span className="header-separator"/>
        <nav className="desktop-nav" aria-label="주요 메뉴">
          <button className="nav-active" onClick={() => { setTab("cart"); window.scrollTo({ top: 0, behavior: "smooth" }); }}>장보기</button>
          <button onClick={() => setDialog("saved")}>저장 목록</button>
        </nav>
        <button className="mobile-saved" aria-label="저장 목록" onClick={() => setDialog("saved")}><Icon name="bookmark" size={21}/></button>
        <button className="header-settings" onClick={() => setDialog("settings")}><Icon name="settings" size={19}/><span>이동 설정</span></button>
      </div>
    </header>
    <main className={"shell " + (mobileControlsOpen ? "show-mobile-controls" : "")}>
      <div className="page-heading">
        <div>
          <div className="page-brand">
            <BrandMark/>
            <div><h1>알짜</h1><p className="brand-tagline">알고 하는 진짜들의 모임</p></div>
          </div>
          <p className="page-description">상품값과 이동비를 비교해 장보기 경로를 골라 보세요.</p>
        </div>
        <button className="source-button" onClick={() => setDialog("sources")}><Icon name="clock" size={17}/>
          <span>가격 조사 {dateLabel(catalog.observedDate)}</span><Icon name="info" size={16}/></button>
      </div>
      <div className="mobile-location-card">
        <div className="mobile-location-row">
          <button className="mobile-trip-toggle" aria-expanded={mobileControlsOpen} aria-controls="trip-controls"
            onClick={() => setMobileControlsOpen(open => !open)}>
            <span className="location-icon"><Icon name="pin" size={19}/></span>
            <span><strong>경로·위치 설정</strong><small>{origin.label} · {settings.mode === "car" ? "자동차" : "도보"}</small></span>
            <Icon name="chevron" size={17}/>
          </button>
          <button className="mobile-locate" onClick={locate} disabled={locationStatus === "locating"} aria-label="GPS로 현재 위치 찾기">
            <Icon name="locate" size={18}/><span>{locationStatus === "locating" ? "확인 중" : "내 위치"}</span>
          </button>
        </div>
        <LocationFeedback status={locationStatus} origin={origin} onLocate={locate} onAddress={() => setDialog("location")}/>
      </div>
      <div className="trip-controls" id="trip-controls">
      <div className="trip-bar" aria-label="경로 방식">
        <div className="trip-options">
          <button className={!destination ? "active" : ""} aria-pressed={!destination} onClick={() => { setDestination(null); setSelected(null); }}>왕복 장보기</button>
          <button className={destination ? "active" : ""} aria-pressed={!!destination} onClick={() => destination ? undefined : setDialog("destination")}>출퇴근 경유</button>
        </div>
        <p>{destination ? "매장을 들를 때 평소 경로보다 늘어나는 이동비를 계산합니다." : "출발 위치에서 매장을 방문하고 돌아오는 비용을 계산합니다."}</p>
      </div>
      <div className="location-bar">
        <div className="location-value"><span className="location-icon"><Icon name="pin" size={22}/></span>
          <div><span className="field-caption">{destination ? "출발지" : "기준 위치"}</span><strong>{origin.label}</strong></div>
        </div>
        <button className="change-location" onClick={() => setDialog("location")}>위치 변경 <Icon name="chevron" size={16}/></button>
        {destination && <><div className="bar-divider"/><div className="location-value destination-value">
          <span className="location-icon"><Icon name="pin" size={22}/></span><div><span className="field-caption">도착지</span><strong>{destination.label}</strong></div></div>
          <button className="change-location" onClick={() => setDialog("destination")}>도착지 변경 <Icon name="chevron" size={16}/></button></>}
        <div className="bar-divider"/>
        <label className="bar-select"><span className="field-caption">{destination ? "직선 경로 주변" : "검색 반경"}</span>
          <span className="select-wrap"><select value={radius} onChange={e => { setRadius(Number(e.target.value)); setSelected(null); }}>
            {Array.from({ length: 10 }, (_, i) => i + 1).map(v => <option value={v} key={v}>{v} km</option>)}</select><Icon name="chevron" size={15}/></span>
        </label>
        <div className="bar-divider"/>
        <button className="bar-select mode-control" onClick={() => setDialog("settings")}>
          <span className="field-caption">이동수단</span><strong><Icon name={settings.mode === "car" ? "car" : "walk"} size={17}/>
          {settings.mode === "car" ? "자동차" : "도보"} <Icon name="chevron" size={15}/></strong>
        </button>
      </div>
      </div>
      <div className="wide-location-feedback">
        <LocationFeedback status={locationStatus} origin={origin} onLocate={locate} onAddress={() => setDialog("location")}/>
      </div>
      {!stores.length && <div className="coverage-note" role="status">
        <Icon name="info" size={19}/>
        <p>현재 위치와 반경 안에 가격을 연결한 매장이 없어요. 자료는 시흥과 인접 지역 일부를 포함해요.</p>
        {origin.source !== "example" && <button onClick={() => selectOrigin(DEMO_ORIGIN)}>예시 위치로 보기</button>}
      </div>}
      <div className="workspace">
        <section className={"panel cart-panel " + (tab === "cart" ? "mobile-active" : "")} aria-labelledby="cart-title">
          <div className="panel-heading"><div className="panel-title"><Icon name="basket" size={22}/><h2 id="cart-title">장바구니</h2></div>
            <span className="count-pill">{items.length}개</span></div>
          <div className="cart-body">
            <button className="cart-pick-button" onClick={openProducts}><Icon name="plus" size={18}/> 상품 고르기</button>
            <div className="list-caption"><span>{example ? "예시 장바구니" : "담은 상품"}</span>
              {!!items.length && <button className="text-button" onClick={() => setDialog("clear")}>비우기</button>}</div>
            {items.length ? <div className="cart-items">{items.map(item => {
              const p = products.get(item.productId)!; const minimum = priceFor(p.id);
              return <div className="cart-item" key={p.id}>
                <div className="cart-photo"><ProductPhoto product={p} size="thumb"/>
                  {productVisual(p) && <small>{productVisual(p)?.kind === "package" ? "포장 참고" : "대표 사진"}</small>}</div>
                <div className="cart-item-info"><strong>{p.name}</strong>
                  <span className="item-meta">{p.maker}</span>
                  <span className="item-price">{minimum === null ? "주변 가격 없음" : "최저 조사 " + money(minimum)}</span>
                  <div className="quantity-row"><div className="stepper">
                    <button aria-label={p.name + " 수량 줄이기"} disabled={item.quantity <= 1} onClick={() => changeQuantity(p.id, item.quantity - 1)}><Icon name="minus" size={14}/></button>
                    <span>{item.quantity}</span>
                    <button aria-label={p.name + " 수량 늘리기"} disabled={item.quantity >= 99} onClick={() => changeQuantity(p.id, item.quantity + 1)}><Icon name="plus" size={14}/></button>
                  </div><button className="remove-button" aria-label={p.name + " 삭제"} onClick={() => remove(p.id)}><Icon name="trash" size={16}/></button></div>
                  <details className="item-comparison"><summary>매장별 가격</summary>
                    {stores.length ? <div>{stores.map(store => {
                      const record = p.prices[store.id], price = usablePrice(p, store.id);
                      return <div className="comparison-row" key={store.id}><span>{store.shortName}
                        <small>{record?.source === "local" ? "직접 확인" : record ? dateLabel(record.date) : "조사 가격 없음"}</small></span>
                        <strong>{price !== null ? money(price) : record ? "비교 제외" : "미확인"}</strong></div>;
                    })}</div> : <small>반경 안에 조사 매장이 없습니다.</small>}
                  </details>
                </div>
              </div>;
            })}</div> : <div className="empty-cart"><Icon name="basket" size={32}/><strong>담은 상품이 없어요</strong><p>검색창에서 상품을 찾아 담아 보세요.</p>
              <button className="secondary-button" onClick={openProducts}>상품 검색</button></div>}
            <div className="cart-bottom">
              <button className="save-button" disabled={!items.length} onClick={() => setDialog("saved")}><Icon name="bookmark" size={17}/> 목록 저장</button>
            </div>
          </div>
        </section>
        <section className={"panel map-panel " + (tab === "map" ? "mobile-active" : "")} aria-labelledby="map-title">
          <div className="panel-heading"><div className="panel-title"><Icon name="map" size={22}/><h2 id="map-title">주변 매장</h2></div>
            <span className="count-pill">가격 비교 {stores.length}곳</span></div>
          <div className="store-filters" aria-label="매장 표시 범위">
            {([["all", "전체"], ["priced", "가격 비교"], ["locations", "위치만"]] as const).map(([value, label]) =>
              <button key={value} aria-pressed={storeFilter === value} className={storeFilter === value ? "active" : ""}
                onClick={() => { setStoreFilter(value); setSelected(null); setPlaceLimit(25); }}>{label}</button>)}
          </div>
          <div className="store-search"><Icon name="search" size={17}/><input type="search" aria-label="매장명·주소 검색"
            placeholder="매장명·주소 검색" value={storeQuery} onChange={e => { setStoreQuery(e.target.value); setPlaceLimit(25); setSelected(null); }}/></div>
          <div className="map-legend"><span><i className="legend-priced"/> 가격 비교</span>
            <span><i className="legend-location"/> 위치만 확인</span></div>
          <StoreMap origin={origin} destination={destination} stores={visibleStores} places={visiblePlaces} selected={selected}
            plan={storeFilter === "locations" ? null : mapPlan} onSelect={chooseStore}/>
          <div className="store-list">
            <div className="store-list-heading"><strong>매장 목록</strong><span>직선거리 기준</span></div>
            {storeFilter !== "priced" && <div className="place-options">
              <span>위치만 확인 {placeCatalog ? filteredPlaces.length.toLocaleString("ko-KR") + "곳" : "불러오는 중"}
                {placeCatalog && filteredPlaces.length > placeLimit ? " · 가까운 " + placeLimit + "곳 표시" : ""}</span>
              <label><input type="checkbox" checked={includeConvenience} onChange={e => {
                setIncludeConvenience(e.target.checked); setPlaceLimit(25); setSelected(null);
              }}/> 편의점 포함</label>
            </div>}
            {storeFilter !== "locations" && visibleStores.map(store => {
              const index = stores.findIndex(s => s.id === store.id);
              const count = items.filter(i => { const p = products.get(i.productId); return p && usablePrice(p, store.id) !== null; }).length;
              return <div key={store.id} className={"store-entry " + (selected === store.id ? "expanded" : "")}>
                <button className="store-row" onClick={() => openStore(store)} aria-expanded={selected === store.id}>
                  <span className="store-index">{index + 1}</span>
                  <span className="store-text"><strong>{store.name}</strong><small>가격 비교 · {store.address}</small></span>
                  <span className="store-distance">{distanceKm(origin, store).toFixed(1)} km</span>
                  <Icon name="chevron" size={16}/>
                </button>
                {selected === store.id && <div className="store-detail">
                  <span>담은 상품 중 비교 가능 {count}개</span>
                  <span>{hoursStatus(checks.find(c => c.storeId === store.id)?.hours, now) === "unknown" ? "영업시간 미확인" :
                    hoursStatus(checks.find(c => c.storeId === store.id)?.hours, now) === "open" ? "입력한 시간 기준 영업 중" : "입력한 시간 기준 영업 종료"}</span>
                  <button className="text-button" onClick={() => openCheck(store.id, store.name)}>가격·재고 직접 확인</button>
                  <a href={"https://www.google.com/maps/dir/?api=1&destination=" + store.lat + "," + store.lng + "&travelmode=" + (settings.mode === "car" ? "driving" : "walking")}
                    target="_blank" rel="noreferrer">외부 길찾기 <Icon name="external" size={14}/></a>
                  {store.locationNote && <small className="store-note">{store.locationNote}</small>}
                </div>}
              </div>;
            })}
            {visiblePlaces.map(place => <div key={place.id} className={"store-entry " + (selected === place.id ? "expanded" : "")}>
              <button className="store-row" onClick={() => chooseStore(place.id)} aria-expanded={selected === place.id}>
                <span className="place-index"><Icon name="pin" size={17}/></span>
                <span className="store-text"><strong>{place.name}</strong><small>위치만 확인 · {place.address}</small></span>
                <span className="store-distance">{place.distance.toFixed(1)} km</span><Icon name="chevron" size={16}/>
              </button>
              {selected === place.id && <div className="store-detail"><span>상품 가격·재고 미확인</span>
                <button className="text-button" onClick={() => openCheck(place.id, place.name)}>가격·재고 직접 확인</button>
                <a href={"https://www.google.com/maps/dir/?api=1&destination=" + place.lat + "," + place.lng
                  + "&travelmode=" + (settings.mode === "car" ? "driving" : "walking")}
                  target="_blank" rel="noreferrer">외부 길찾기 <Icon name="external" size={14}/></a></div>}
            </div>)}
            {storeFilter !== "priced" && filteredPlaces.length > placeLimit && <button className="more-places secondary-button"
              onClick={() => setPlaceLimit(n => n + 25)}>가까운 매장 더 보기</button>}
            {storeQuery.trim() && !visibleStores.length && !visiblePlaces.length && <p className="map-empty">검색어에 맞는 매장이 없습니다.</p>}
            {storeFilter !== "priced" && placeError && <div className="map-empty"><p>위치 자료를 불러오지 못했습니다.</p>
              <button className="secondary-button" onClick={() => setPlaceRetry(n => n + 1)}>다시 시도</button></div>}
            {((storeFilter === "priced" && !stores.length) ||
              (storeFilter === "locations" && placeCatalog && !places.length) ||
              (storeFilter === "all" && placeCatalog && !stores.length && !places.length)) &&
              <div className="map-empty"><p>선택한 범위에 확인된 매장이 없습니다. 위치 자료는 시흥과 인접 지역 일부를 포함합니다.</p>
                <button className="secondary-button" onClick={() => setDialog("location")}>기준 위치 변경</button></div>}
          </div>
        </section>
        <section className={"panel plan-panel " + (tab === "plan" ? "mobile-active" : "")} aria-labelledby="plan-title">
          <div className="panel-heading"><div className="panel-title"><Icon name="route" size={22}/><h2 id="plan-title">구매 계획</h2></div></div>
          <div className="plan-body">
            <div className="strategy-switch" aria-label="구매 방식">
              {([["recommend", "추천"], ["single", "한 곳"], ["split", "나눠 사기"]] as const).map(([value, label]) =>
                <button key={value} className={activeStrategy === value ? "active" : ""} aria-pressed={activeStrategy === value}
                  disabled={(value === "single" && !single) || (value === "split" && !comparison.allowSplit)}
                  aria-describedby={value === "split" && comparison.reason !== "empty" ? "split-comparison" : undefined}
                  onClick={() => setStrategy(value)}>{label}</button>)}
            </div>
            <div id="split-comparison"><ComparisonNote comparison={comparison} loading={routeState === "loading"}/></div>
            <CostBreakdown comparison={comparison}/>
            <label className="confirm-filter"><input type="checkbox" checked={onlyConfirmed}
              onChange={e => setOnlyConfirmed(e.target.checked)}/> 직접 재고 확인한 상품만 비교</label>
            {onlyConfirmed && <p className="field-help">최근 24시간 안에 직접 확인한 상품만 계산합니다.</p>}
            {plan && planAmount !== null ? <>
              <div className="total-block">
                <div className="total-label">{fullCost ? (destination ? "추가 이동비 포함 예상 총액" : "이동비 포함 예상 총액") : "상품값 합계"}</div>
                <div className="total-amount">{money(planAmount)}</div>
                <div className="total-rule"/>
                <div className="total-line"><span>상품값</span><strong>{money(plan.goodsCost)}</strong></div>
                <div className="total-line"><span>{destination ? "추가 이동비" : "이동비"}</span><strong>{plan.travelCost === null ? "미반영" : money(plan.travelCost)}</strong></div>
              </div>
              <div className="plan-caption"><strong>방문 순서</strong><span>{plan.storeIds.length}곳</span></div>
              <div className="visit-list">{plan.visitOrder.map((id, index) => {
                const store = pricingCatalog.stores.find(s => s.id === id)!;
                const assigned = plan.assignments.filter(a => a.storeId === id);
                return <div className="visit" key={id}><span className="visit-number">{index + 1}</span>
                  <div><button onClick={() => { setStoreFilter("priced"); setStoreQuery(""); setSelected(id); setTab("map"); }}>{store.name}</button>
                    <small>{assigned.length}개 상품 · {money(assigned.reduce((n, a) => n + a.unitPrice * a.quantity, 0))}</small>
                    <ul>{assigned.map(a => <li key={a.productId}>{products.get(a.productId)?.name} <span>× {a.quantity} · {money(a.unitPrice * a.quantity)}</span>
                      <small>{a.source === "local" ? (a.availability === "available" ? "직접 확인 · 재고 있음" : "직접 확인 · 재고 미확인") : "조사 가격 · 재고 미확인"}</small></li>)}</ul>
                  </div></div>;
              })}</div>
              {plan.routeMeters !== null && <div className="route-fact"><Icon name="route" size={17}/>
                <span>{destination ? "경유 도로망 추정 " + km(plan.routeMeters) : "왕복 도로망 추정 " + km(plan.routeMeters)}
                  {destination && plan.baselineMeters !== null && plan.extraMeters !== null &&
                    " · 평소 " + km(plan.baselineMeters) + " · 추가 " + km(plan.extraMeters)}</span></div>}
              {savings !== null && savings > 0 && <div className="saving-note"><Icon name="check" size={17}/> 한 곳 방문보다 {money(savings)} 절약</div>}
              {!fullCost && <p className="field-help">이 계획의 이동비를 계산하지 못해 상품값만 표시합니다.</p>}
              {fullCost && plans.some(p => p.totalCost === null) && <p className="field-help">일부 후보는 이동비가 확인되지 않아 총비용 비교에서 제외했습니다.</p>}
              {routeState === "loading" && <p className="field-help" role="status">도로망을 계산하고 있습니다.</p>}
            </> : <div className="plan-empty"><Icon name="route" size={30}/>
              <strong>{!items.length ? "상품을 먼저 담아 주세요" : activeStrategy === "split" ? "나눠 살 조합이 없습니다" : "완전한 구매 계획이 없습니다"}</strong>
              <p>{onlyConfirmed ? "주변 매장에서 상품 재고와 가격을 직접 확인한 뒤 다시 비교해 주세요." : !items.length ? "담은 상품의 조사 가격으로 구매 계획을 계산합니다." :
                activeStrategy === "split" ? "현재 가격에서 나눠 살 상품 조합을 찾지 못했습니다." :
                "주변 매장의 가격이 빠진 상품을 확인해 주세요."}</p>
              {missing.length > 0 && <ul>{missing.map(p => <li key={p.id}>{p.name}</li>)}</ul>}
            </div>}
            <div className="plan-disclaimer"><Icon name="info" size={17}/><p>조사 가격은 현재 판매가와 다를 수 있습니다. {destination ? "평소 경로 대비 추가 이동비를 반영합니다. " : "왕복 이동비를 반영합니다. "}주차비·통행료와 실시간 교통은 포함하지 않습니다.</p></div>
            <button className="text-button source-link" onClick={() => setDialog("sources")}>가격·위치 출처 보기 <Icon name="arrow" size={15}/></button>
          </div>
        </section>
      </div>
      <footer className="page-footer"><span>알짜 · 알고 하는 진짜들의 모임</span><span>가격 출처 한국소비자원 참가격</span>
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap 기여자</a></footer>
    </main>
    <nav className="mobile-nav" aria-label="장보기 화면 전환">
      {([["cart", "basket", "장바구니"], ["map", "map", "주변 매장"], ["plan", "route", "구매 계획"]] as const).map(([value, icon, label]) =>
        <button key={value} className={tab === value ? "active" : ""} aria-current={tab === value ? "page" : undefined}
          onClick={() => { setTab(value); window.scrollTo({ top: 0, behavior: "smooth" }); }}><Icon name={icon} size={21}/>{label}</button>)}
    </nav>
    {notice && <div className="toast" role="status">{notice}</div>}
    {dialog === "products" && <ProductPicker products={catalog.products} items={items} priceFor={priceFor}
      onAdd={add} onQuantity={changeQuantity} onRemove={remove} onClose={() => setDialog(null)}/>}
    {dialog === "location" && <LocationModal stores={catalog.stores} onClose={() => setDialog(null)} onSelect={selectOrigin}/>}
    {dialog === "destination" && <LocationModal kind="destination" stores={catalog.stores} onClose={() => setDialog(null)}
      onSelect={value => { setDestination(value); setSelected(null); setPlaceLimit(25); setNotice("출퇴근 도착지를 설정했습니다."); }}/>}
    {dialog === "store-check" && checkTarget && <StoreCheckModal key={checkTarget.id} name={checkTarget.name} items={items}
      products={products} check={checks.find(c => c.storeId === checkTarget.id)} onClose={() => setDialog(null)}
      onSave={(productId, item, hours) => {
        const next = upsertCheck(checks, checkTarget.id, productId, item, hours);
        if (next === checks) return false;
        setChecks(next); setNow(Date.now()); return true;
      }} onRemove={() => { setChecks(current => current.filter(c => c.storeId !== checkTarget.id)); setNotice("확인 기록을 지웠습니다."); }} />}
    {dialog === "settings" && <SettingsModal settings={settings} fuel={fuel} onClose={() => setDialog(null)} onSave={s => { setSettings(s); setNotice("이동 설정을 저장했습니다."); }}/>}
    {dialog === "saved" && <SavedModal items={items} lists={lists} onChange={setLists} onClose={() => setDialog(null)}
      onLoad={value => { setItems(value.map(i => ({ ...i }))); setExample(false); setNotice("저장 목록을 불러왔습니다."); setTab("cart"); }}/>}
    {dialog === "clear" && <Modal title="장바구니 비우기" onClose={() => setDialog(null)}>
      <p className="modal-description">담은 상품을 모두 뺄까요? 저장 목록은 유지됩니다.</p>
      <div className="modal-actions"><button className="secondary-button" onClick={() => setDialog(null)}>취소</button>
        <button className="primary-button" onClick={() => { setItems([]); setExample(false); setDialog(null); setNotice("장바구니를 비웠습니다."); }}>비우기</button></div>
    </Modal>}
    {dialog === "sources" && <Modal title="가격·위치 출처" onClose={() => setDialog(null)}>
      <p className="modal-description">이 화면은 조사 가격을 사용합니다. 매장 재고와 현재 판매 가격은 확인되지 않았습니다.</p>
      <div className="source-details">
        <p><strong>상품 가격</strong><a href={catalog.source.url} target="_blank" rel="noreferrer">{catalog.source.name} 공개 CSV <Icon name="external" size={15}/></a>
          <small>조사일 {dateLabel(catalog.observedDate)} · 파일 확인 {dateLabel(catalog.generatedAt)}</small></p>
        <p><strong>상품 연결</strong><span>상품명과 제조사가 같은 항목을 연결했습니다. 바코드와 행사 조건은 별도 확인이 필요합니다. 행사 표시 가격은 합계에서 제외합니다.</span></p>
        <p><strong>직접 확인한 매장 정보</strong><span>사용자가 입력한 가격·재고·영업시간은 이 기기에만 저장되며 24시간 뒤 비교에서 제외됩니다. 재고 미확인 상품은 기본 비교에 포함될 수 있습니다.</span></p>
        {!!catalog.unavailableStoreIds?.length && <p><strong>가격 미확인 매장</strong>
          <span>이번 조사에서 가격이 없는 {catalog.unavailableStoreIds.length}곳은 비교 목록에서 제외했습니다.</span></p>}
        {catalog.stores.map(s => <p key={s.id}><strong>{s.name}</strong><a href={s.locationSource} target="_blank" rel="noreferrer">{s.locationSourceName} <Icon name="external" size={15}/></a>
          <small>{s.address} · 자료 기준 {s.locationAsOf}</small>{s.locationNote && <small>{s.locationNote}</small>}</p>)}
        {placeCatalog && <p><strong>주변 위치 자료</strong><a href={placeCatalog.source} target="_blank" rel="noreferrer">소상공인시장진흥공단 상가정보 <Icon name="external" size={15}/></a>
          <small>{placeCatalog.sourceMonth} 기준 · 시흥 및 인접 지역 일부. 위치만 확인된 매장은 가격 비교에 포함하지 않습니다.</small></p>}
        <p><strong>도로망과 유가</strong><a href="https://download.geofabrik.de/asia/south-korea.html" target="_blank" rel="noreferrer">OpenStreetMap · Geofabrik <Icon name="external" size={15}/></a>
          <small>시흥 일부 도로망의 최단거리 추정입니다. 출퇴근 경유는 출발지와 도착지를 바로 잇는 거리와 비교합니다. 회전 제한·교통 상황·주차비·통행료는 반영하지 않습니다.</small>
          {fuel && <a href={fuel.source} target="_blank" rel="noreferrer">오피넷 경기 평균 유가 <Icon name="external" size={15}/></a>}</p>
      </div>
    </Modal>}
  </>;
}

import { useEffect, useMemo, useRef, useState } from "react";
import type { CartItem, Catalog, PlaceCatalog, RouteMatrix, SavedList, Store, TravelSettings } from "./types";
import { calculatePlans, comparePurchasePlans, corridorDistanceKm, distanceKm, km, missingProducts, money, nearbyPlaces, nearbyStores, usablePrice, withRoutePath, type PurchaseComparison } from "./domain";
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
import { OffersView, type OfferBranch } from "./components/OffersView";
import { applySurveyPolicy, surveyAge } from "./survey-policy";
import { effectiveCatalog, hoursStatus, readChecks, upsertCheck, writeChecks, type StoreCheck } from "./local-checks";
import { applyPartnerFeed } from "./partner-feed";
import { usePartnerFeed } from "./usePartnerFeed";
import { ShoppingOverview } from "./components/ShoppingOverview";
import { NearbyAlternatives } from "./components/NearbyAlternatives";
import { storeEvidence } from "./nearby-alternatives";
import { browsePrices, summarizeProductPrice } from "./price-summary";
import { LocalDiscovery } from "./components/LocalDiscovery";
import { DecisionBrief } from "./components/DecisionBrief";
import { MerchantDesk } from "./components/MerchantDesk";
import { classroomCatalog, CLASSROOM_FUEL, CLASSROOM_ITEMS, CLASSROOM_SCENARIOS, CLASSROOM_STORAGE,
  parseClassroomScenario, SCENARIO_LABELS, type ClassroomScenario } from "./classroom-scenario";

type Dialog = "location" | "destination" | "settings" | "saved" | "sources" | "method" | "clear" | "store-check" | "products" | "alternatives" | null;
type Strategy = "recommend" | "single" | "split";
type MobileTab = "cart" | "map" | "plan" | "offers";
const tabHashes: Record<MobileTab, string> = { cart: "#cart", map: "#stores", plan: "#plan", offers: "#offers" };
function tabFromHash(classroom = false): MobileTab {
  return window.location.hash === "#stores" ? "map" : window.location.hash === "#plan" ? "plan"
    : window.location.hash === "#offers" && !classroom ? "offers" : "cart";
}
type StoreFilter = "all" | "priced" | "locations";
const asset = (name: string) => new URL("data/" + name, new URL(import.meta.env.BASE_URL, window.location.href)).href;
const economicsUrl = () => new URL("docs/research/web-economics.html?scenario=stores", new URL(import.meta.env.BASE_URL, window.location.href)).href;
const dateLabel = (date: string) => date.slice(0, 10).replaceAll("-", ".");
const shortDate = (date: string) => date.slice(5, 10).replace("-", ".");
const evidenceTime = (date: string) => new Date(date).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });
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
  const timeValued = (split?.stopCost ?? 0) > 0;
  const calculating = reason === "unknown" && loading;
  const title = calculating ? "이동비 계산 중이에요" : reason === "cheaper" ? "나눠 사면 더 저렴해요"
    : reason === "unknown" ? "이동비 확인이 필요해요"
    : reason === "no-single" ? "한 곳 구매 가격은 미확인이에요" : "한 곳 방문을 추천해요";
  const detail = calculating ? "도로망을 확인한 뒤 한 곳 방문과 비교해요." : reason === "cheaper" ? (timeValued
    ? `추가 방문 시간 환산 시 ${money(splitSavings!)} 유리해요.` : `이동비 포함 ${money(splitSavings!)} 절약할 수 있어요.`)
    : reason === "equal" ? "두 방식의 총비용이 같아 방문 횟수가 적은 쪽을 추천해요."
    : reason === "costlier" ? (timeValued ? `나눠 사기의 시간 환산 포함 비용이 ${money(-splitSavings!)} 높아요.`
      : `나눠 사면 이동비 포함 ${money(-splitSavings!)} 더 들어요.`)
    : reason === "unknown" ? "이동비가 확인되지 않아 나눠 사기의 절약 여부를 판단할 수 없어요."
    : reason === "no-single" ? "한 매장에서 모든 상품의 비교 가격을 확인하지 못했어요. 한 매장에서 판매하는지도 확인해 주세요. 여러 매장 조합은 직접 선택해 볼 수 있어요."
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
        {options.some(({ plan }) => plan.stopCost > 0) && <tr><th scope="row">추가 방문 시간값</th>
          {options.map(({ label, plan }) => <td key={label}>{money(plan.stopCost)}</td>)}</tr>}
        <tr><th scope="row">총액</th>{options.map(({ label, plan }) => <td key={label}>{plan.totalCost === null ? "계산 불가" : money(plan.totalCost)}</td>)}</tr>
      </tbody>
    </table>
    <p>모든 상품의 가격 자료가 있는 조합만 표시해요. 이동비가 없으면 총액을 비교하지 않아요.
      {options.some(({ plan }) => plan.stopCost > 0) && " 시간값은 실제 지출이 아닌 비교용 환산액이에요."}</p>
  </details>;
}

function CostBars({ comparison }: { comparison: PurchaseComparison }) {
  const { single, split } = comparison;
  if (!single || !split || single.totalCost === null || split.totalCost === null) return null;
  const max = Math.max(single.totalCost, split.totalCost, 1);
  return <section className="cost-bars" aria-label="구매 방식별 비용 비교">
    <div className="cost-bars-title"><strong>비용 한눈에 보기</strong><span>{split.stopCost > 0 ? "시간 환산 포함" : "상품값과 이동비"}</span></div>
    {([["한 곳", single], ["나눠 사기", split]] as const).map(([label, plan]) => <div className="cost-bar-row" key={label}>
      <div><span>{label}</span><strong>{money(plan.totalCost!)}</strong></div>
      <div className="cost-bar-track" aria-hidden="true"><i className="bar-goods" style={{ width: `${plan.goodsCost / max * 100}%` }}/>
        <i className="bar-travel" style={{ width: `${(plan.travelCost ?? 0) / max * 100}%` }}/>
        <i className="bar-time" style={{ width: `${plan.stopCost / max * 100}%` }}/></div>
    </div>)}
    <div className="cost-bar-legend"><span className="legend-goods"><i/>상품값</span><span className="legend-travel"><i/>이동비</span>
      {split.stopCost > 0 && <span className="legend-time"><i/>시간값</span>}</div>
  </section>;
}

export default function App() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [fuel, setFuel] = useState<FuelInfo | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [classroom] = useState(() => new URLSearchParams(window.location.search).get("mode") === "classroom");
  const [merchant] = useState(() => new URLSearchParams(window.location.search).get("mode") === "merchant");
  const [scenario, setScenario] = useState(() => parseClassroomScenario(new URLSearchParams(window.location.search).get("scenario")));
  const displayCatalog = useMemo(() => catalog && classroom ? classroomCatalog(catalog, scenario) : catalog, [catalog, classroom, scenario]);
  function changeScenario(next: ClassroomScenario) {
    const url = new URL(window.location.href);
    url.searchParams.set("scenario", next); url.hash = "";
    window.history.replaceState(null, "", url);
    setScenario(next); window.scrollTo({ top: 0 });
  }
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
  if (!displayCatalog) return <div className="loading-page"><BrandMark/><p>장보기 자료를 불러오는 중입니다.</p></div>;
  if (merchant) return <MerchantDesk catalog={displayCatalog}/>;
  return <Workspace key={classroom ? scenario : "live"} catalog={displayCatalog} fuel={classroom ? null : fuel}
    classroom={classroom} scenario={scenario} onScenario={changeScenario}/>;
}

function Workspace({ catalog, fuel, classroom, scenario, onScenario }: { catalog: Catalog; fuel: FuelInfo | null;
  classroom: boolean; scenario: ClassroomScenario; onScenario: (value: ClassroomScenario) => void }) {
  const partnerFeed = usePartnerFeed(!classroom);
  const namespace = classroom ? CLASSROOM_STORAGE + scenario : undefined;
  const [initial] = useState(() => readState(catalog, namespace));
  const [items, setItems] = useState<CartItem[]>(() => initial?.items ?? (classroom ? CLASSROOM_ITEMS
    .filter(id => catalog.products.some(p => p.id === id)).map(productId => ({ productId, quantity: 1 })) : []));
  const [lists, setLists] = useState<SavedList[]>(() => initial?.lists ?? []);
  const [settings, setSettings] = useState<TravelSettings>(() => initial?.settings ?? {
    mode: "car", fuelPrice: classroom ? CLASSROOM_FUEL : fuel?.priceKRWPerLiter ?? 0, efficiency: 12,
    fuelSource: classroom ? "custom" : "regional",
  });
  const [example, setExample] = useState(initial?.example ?? classroom);
  const { origin, status: locationStatus, locate: locateDevice, chooseOrigin } = useOriginLocation(!classroom);
  const [destination, setDestination] = useState<Origin | null>(null);
  const [checks, setChecks] = useState<StoreCheck[]>(() => classroom ? [] : readChecks(catalog));
  const [now, setNow] = useState(Date.now);
  const [onlyConfirmed, setOnlyConfirmed] = useState(false);
  const [includeHistorical, setIncludeHistorical] = useState(false);
  const [checkTarget, setCheckTarget] = useState<{ id: string; name: string; productId?: string; returnToFinder?: boolean } | null>(null);
  const [finderTarget, setFinderTarget] = useState<{ productId: string; storeId?: string } | null>(null);
  const [radius, setRadius] = useState(10);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [strategy, setStrategy] = useState<Strategy>("recommend");
  const [selected, setSelected] = useState<string | null>(null);
  const [tab, setTab] = useState<MobileTab>(() => tabFromHash(classroom));
  const focusCartAfterNavigation = useRef(false);
  function scrollToCart() {
    document.getElementById("cart-title")?.scrollIntoView({ block: "start", behavior: "auto" });
  }
  function navigate(next: MobileTab, focusCart = false) {
    setTab(next);
    const changed = window.location.hash !== tabHashes[next];
    focusCartAfterNavigation.current = focusCart && changed;
    if (changed) window.location.hash = tabHashes[next];
    if (focusCart && !changed) requestAnimationFrame(scrollToCart);
    else if (!focusCart) window.scrollTo({ top: 0, behavior: "auto" });
  }
  useEffect(() => {
    const sync = () => {
      setTab(tabFromHash(classroom));
      if (focusCartAfterNavigation.current) {
        focusCartAfterNavigation.current = false; requestAnimationFrame(scrollToCart);
      } else window.scrollTo({ top: 0, behavior: "auto" });
    };
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [classroom]);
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
  const needsPlaces = !classroom && (tab !== "cart" || dialog === "location" || dialog === "destination" || dialog === "alternatives" ||
    dialog === "sources" || checks.length > 0 || !!partnerFeed.snapshot?.records.length);
  useEffect(() => {
    if (!needsPlaces || placeCatalog) return;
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
  }, [needsPlaces, placeRetry, placeCatalog]);
  useEffect(() => { if (!classroom) writeChecks(checks); }, [checks, classroom]);
  useEffect(() => { setSelected(null); setPlaceLimit(25); }, [origin]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const partnerCatalog = useMemo(() => {
    const places = placeCatalog?.places ?? [], source = placeCatalog?.source ?? "", month = placeCatalog?.sourceMonth ?? "";
    return applyPartnerFeed(catalog, places, source, month, partnerFeed.snapshot, now);
  }, [catalog, placeCatalog, partnerFeed.snapshot, now]);
  const evidenceCatalog = useMemo(() => effectiveCatalog(partnerCatalog, placeCatalog?.places ?? [],
    placeCatalog?.source ?? "", placeCatalog?.sourceMonth ?? "", checks, now, false),
    [partnerCatalog, placeCatalog, checks, now]);
  const comparisonEvidence = useMemo(() => onlyConfirmed ? effectiveCatalog(partnerCatalog, placeCatalog?.places ?? [],
    placeCatalog?.source ?? "", placeCatalog?.sourceMonth ?? "", checks, now, true) : evidenceCatalog,
    [onlyConfirmed, partnerCatalog, placeCatalog, checks, now, evidenceCatalog]);
  const pricingCatalog = useMemo(() => applySurveyPolicy(comparisonEvidence, now, includeHistorical),
    [comparisonEvidence, now, includeHistorical]);
  const evidenceProducts = useMemo(() => new Map(comparisonEvidence.products.map(p => [p.id, p])), [comparisonEvidence]);
  const pricedIds = useMemo(() => new Set(pricingCatalog.stores.map(s => s.id)), [pricingCatalog]);
  const stores = useMemo(() => nearbyStores(pricingCatalog.stores, origin, radius, destination)
    .sort((a, b) => distanceKm(origin, a) - distanceKm(origin, b)), [pricingCatalog, origin, radius, destination]);
  const storeIds = useMemo(() => stores.map(store => store.id), [stores]);
  const discoveryPrices = useMemo(() => new Map(evidenceCatalog.products.map(product =>
    [product.id, browsePrices(product, storeIds, now)])), [evidenceCatalog, storeIds, now]);
  const historicalAvailable = useMemo(() => !classroom && (surveyAge(catalog.observedDate, now) === "historical" ||
    evidenceCatalog.products.some(product => summarizeProductPrice(product, storeIds, now, false).hasHistorical)),
    [classroom, catalog.observedDate, evidenceCatalog, storeIds, now]);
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
  const surveyStatus = surveyAge(catalog.observedDate, now);
  const offerBranches = useMemo(() => {
    const matchesBrand = (name: string) => name.replace(/\s/g, "").includes("이마트에브리데이");
    return [
      ...stores.filter(s => matchesBrand(s.name)).map(s => ({ id: s.id, name: s.name, address: s.address,
        distance: distanceKm(origin, s), asOf: s.locationAsOf })),
      ...places.filter(p => matchesBrand(p.name)).map(p => ({ id: p.id, name: p.name, address: p.address,
        distance: p.distance, asOf: placeCatalog?.sourceMonth ?? "미확인" })),
    ].sort((a, b) => a.distance - b.distance);
  }, [stores, places, origin, placeCatalog]);
  function showOfferStore(branch: OfferBranch) {
    setStoreFilter("all"); setStoreQuery(branch.name); setPlaceLimit(25); setSelected(branch.id); navigate("map");
  }
  useEffect(() => { writeState({ items, lists, settings, initialized: true, example }, namespace); }, [items, lists, settings, example, namespace]);
  const needsRoutes = items.length > 0 || tab === "map" || tab === "plan";
  useEffect(() => {
    if (!needsRoutes || !stores.length) { setMatrix(null); setRouteState("unavailable"); return; }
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
  }, [needsRoutes, origin.lat, origin.lng, destination?.lat, destination?.lng, stores.map(s => s.id + ":" + s.lat + ":" + s.lng).join(";"), settings.mode]);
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
  function locate() {
    if (classroom) { chooseOrigin(DEMO_ORIGIN); setNotice("과제 체험은 시흥 은계 예시 위치를 사용해요."); }
    else locateDevice();
  }
  function openLocation() {
    if (classroom) { chooseOrigin(DEMO_ORIGIN); setNotice("과제 체험은 시흥 은계 예시 위치를 사용해요."); }
    else setDialog("location");
  }
  function selectOrigin(value: Origin) { chooseOrigin(value); setNotice("기준 위치를 변경했습니다."); }
  function openCheck(id: string, name: string, productId?: string) {
    if (classroom) { setNotice("모의 재고는 위의 시나리오에서 바꿀 수 있어요."); return; }
    setCheckTarget({ id, name, productId }); setDialog("store-check");
  }
  function openAlternatives(productId: string, storeId?: string) {
    setFinderTarget({ productId, storeId }); setDialog("alternatives");
  }
  function replaceProduct(from: string, to: string) {
    const original = items.find(i => i.productId === from), existing = items.find(i => i.productId === to);
    if (!original || from === to || !products.has(to) || original.quantity + (existing?.quantity ?? 0) > 99) return false;
    setItems(current => current.filter(i => i.productId !== from && i.productId !== to)
      .concat({ productId: to, quantity: original.quantity + (existing?.quantity ?? 0) }));
    setExample(false); setDialog(null); setNotice("장바구니 상품을 바꿨어요."); navigate("cart"); return true;
  }
  function viewAlternativeStore(store: Store) {
    const required = destination ? corridorDistanceKm(store, origin, destination) : distanceKm(origin, store);
    if (required > radius) setRadius(Math.ceil(required));
    setStoreFilter("priced"); setStoreQuery(""); setSelected(store.id); setDialog(null); navigate("map");
  }
  function storeCartActions(storeId: string) {
    if (!items.length) return null;
    return <div className="store-cart-finder"><strong>담은 상품 찾기</strong>
      {items.map(item => {
        const product = products.get(item.productId);
        if (!product) return null;
        const evidence = storeEvidence(product, storeId, checks, now);
        const status = classroom ? (evidence.stock === "out" ? "모의 품절" : evidence.stock === "available" ? "모의 재고 있음" : "모의 재고 미확인")
          : evidence.closed ? "영업 종료 확인" : evidence.stock === "out" ? "품절 확인"
          : evidence.stock === "available" ? "재고 있음 확인" : "재고 미확인";
        return <div key={product.id}><span>{product.name}<small>{status}</small></span>
          <button onClick={() => openAlternatives(product.id, storeId)}>주변 찾기</button></div>;
      })}</div>;
  }
  function openProducts() {
    navigate("cart");
    setDialog("products");
  }
  function priceSummaryFor(id: string) {
    return summarizeProductPrice(evidenceProducts.get(id), storeIds, now, includeHistorical);
  }
  function openStore(store: Store) {
    setSelected(current => current === store.id ? null : store.id);
  }
  const planAmount = plan ? (fullCost ? plan.totalCost! : plan.goodsCost) : null;
  const savings = plan && plan.storeIds.length > 1 && comparison.reason === "cheaper"
    ? comparison.splitSavings : null;
  const finderProduct = finderTarget ? products.get(finderTarget.productId) : undefined;
  const finderStore = finderTarget?.storeId ? pricingCatalog.stores.find(s => s.id === finderTarget.storeId)
    ?? placeCatalog?.places.find(s => s.id === finderTarget.storeId) : undefined;
  return <>
    <header className="site-header">
      <div className="header-inner">
        <button className="brand" aria-label="알짜 장보기 홈" onClick={() => { navigate("cart"); setDialog(null); }}>
          <BrandMark/><span className="brand-copy"><strong>알짜</strong><small>알고 하는 진짜들의 모임</small></span></button>
        <span className="header-separator"/>
        <nav className="desktop-nav" aria-label="주요 메뉴">
          {([["cart", "장바구니"], ["map", "주변 매장"], ["plan", "비교 결과"], ["offers", "전단 행사"]] as const).filter(([value]) => !classroom || value !== "offers").map(([value, label]) =>
            <button key={value} className={tab === value ? "nav-active" : ""} aria-current={tab === value ? "page" : undefined}
              onClick={() => navigate(value, value === "cart")}>{label}</button>)}
        </nav>
        <button className="mobile-saved" aria-label="저장 목록" onClick={() => setDialog("saved")}><Icon name="bookmark" size={21}/></button>
        <button className="header-saved" onClick={() => setDialog("saved")}><Icon name="bookmark" size={19}/> 저장 목록</button>
        <button className="header-settings" aria-label="이동 설정" onClick={() => setDialog("settings")}><Icon name="settings" size={19}/><span>이동 설정</span></button>
      </div>
    </header>
    <main className={"shell " + (mobileControlsOpen ? "show-mobile-controls" : "")} data-tab={tab}>
      {classroom ? <section className="classroom-banner" aria-label="과제 체험 설정">
        <div><span className="classroom-kicker">과제 체험</span><strong>가상 점포로 비교해 보기</strong>
          <p>가격과 재고는 모의 조건이에요. 도로망을 이용해 이동비를 계산해요.</p>
          <a className="classroom-economics" href={economicsUrl()} target="_blank" rel="noreferrer">사업 손익 가정 보기 <Icon name="external" size={14}/></a></div>
        <div className="classroom-controls"><label>체험 상황
          <select value={scenario} onChange={e => onScenario(parseClassroomScenario(e.target.value))}>
            {CLASSROOM_SCENARIOS.map(s => <option value={s} key={s}>{SCENARIO_LABELS[s]}</option>)}
          </select></label>
          <button onClick={() => { setItems(CLASSROOM_ITEMS.filter(id => products.has(id)).map(productId => ({ productId, quantity: 1 })));
            setDestination(null); setOnlyConfirmed(false); setExample(true); setStrategy("recommend");
            setSettings({ mode: "car", fuelPrice: CLASSROOM_FUEL, efficiency: 12, fuelSource: "custom" });
            setDialog(null); navigate("cart"); setNotice("예시 장바구니와 이동 설정을 복원했어요."); }}>예시 복원</button>
        </div>
      </section> : <div className="classroom-entry"><span>알짜의 비교 원리를 살펴보세요.</span>
        <a href="?mode=classroom">과제 체험 열기 <Icon name="arrow" size={15}/></a></div>}
      {tab === "cart" ? <ShoppingOverview origin={origin} stores={stores}
        hasItems={!!items.length} onPick={openProducts}
        onBrowse={() => { setSelected(null); setStoreQuery(""); setStoreFilter("all"); navigate("map"); }}
        onStore={id => { setStoreQuery(""); setStoreFilter("priced"); setSelected(id); navigate("map"); }}/>
      : <div className="page-heading">
        <div>
          <h1>{tab === "map" ? "주변 매장" : tab === "offers" ? "전단 행사" : "비교 결과"}</h1>
          <p className="page-description">{tab === "map" ? "가격 기록이 있는 매장과 위치만 확인된 매장을 살펴봐요."
            : tab === "offers" ? "공식 전단에 나온 행사 가격과 적용 조건을 살펴봐요."
            : "상품값과 이동비를 확인하고 방문할 매장을 골라요."}</p>
        </div>
        <button className="source-button" onClick={() => setDialog("sources")}><Icon name="clock" size={17}/>
          <span>{classroom ? "모의 데이터 안내" : `가격 조사 ${dateLabel(catalog.observedDate)}`}</span><Icon name="info" size={16}/></button>
      </div>}
      <div className="mobile-location-card">
        <div className="mobile-location-row">
          <button className="mobile-trip-toggle" aria-label="위치 변경" onClick={openLocation}>
            <span className="location-icon"><Icon name="pin" size={19}/></span>
            <span><strong>장보기 위치</strong><small>{origin.label}</small></span>
          </button>
          <button className="mobile-locate" onClick={locate} disabled={locationStatus === "locating"} aria-label={classroom ? "예시 위치 복원" : "GPS로 현재 위치 찾기"}>
            <Icon name="locate" size={18}/><span>{classroom ? "예시 위치" : locationStatus === "locating" ? "확인 중" : "내 위치"}</span>
          </button>
          <button className="route-settings-toggle" aria-expanded={mobileControlsOpen} aria-controls="trip-controls"
            onClick={() => setMobileControlsOpen(open => !open)}>경로 설정 <Icon name="chevron" size={16}/></button>
        </div>
        <LocationFeedback status={locationStatus} origin={origin} onLocate={locate} onAddress={openLocation}/>
      </div>
      <div className="price-evidence" role="note"><Icon name="clock" size={17}/>
        <span>{classroom ? "과제용 가상 가격과 재고예요. 실제 매장 판매 정보가 아닙니다."
          : `${dateLabel(catalog.observedDate)} 조사 가격이에요. ` + (surveyStatus === "historical" ? "오래된 조사 가격은 기본 비교에서 제외해요."
          : surveyStatus === "invalid" ? "조사일을 확인할 수 없어 비교에서 제외해요." : "방문 전 판매가와 재고를 확인해 주세요.")}</span>
        <button className="evidence-source" onClick={() => setDialog("sources")}>자료 출처</button>
        {historicalAvailable && <label className="survey-toggle"><input type="checkbox" checked={includeHistorical}
          onChange={e => setIncludeHistorical(e.target.checked)}/> 지난 조사 가격 포함</label>}
      </div>
      {partnerFeed.status !== "disabled" && <p className="field-help" role="status">{
        partnerFeed.status === "loading" ? "매장 제공 자료를 확인하고 있어요."
          : partnerFeed.status === "unavailable" ? "매장 제공 자료를 불러오지 못했어요. 제공 가격과 재고는 비교에서 제외했어요."
          : partnerFeed.snapshot?.records.length ? "매장 제공 자료를 불러왔어요. 확인 시각과 재고 상태를 살펴보세요."
          : "현재 제공된 매장 자료가 없어요."}</p>}
      <div className="trip-controls" id="trip-controls" hidden={!mobileControlsOpen}>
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
        <button className="change-location" onClick={openLocation}>위치 변경 <Icon name="chevron" size={16}/></button>
        {destination && <><div className="bar-divider"/><div className="location-value destination-value">
          <span className="location-icon"><Icon name="pin" size={22}/></span><div><span className="field-caption">도착지</span><strong>{destination.label}</strong></div></div>
          <button className="change-location" onClick={() => setDialog("destination")}>도착지 변경 <Icon name="chevron" size={16}/></button></>}
        <div className="bar-divider"/>
        <label className="bar-select"><span className="field-caption">{destination ? "직선 경로 주변" : "검색 반경"}</span>
          <span className="select-wrap"><select value={radius} onChange={e => { setRadius(Number(e.target.value)); setSelected(null); }}>
            {[...new Set([...Array.from({ length: 10 }, (_, i) => i + 1), 15, 20, 30, 40, 50, radius])].sort((a, b) => a - b)
              .map(v => <option value={v} key={v}>{v} km</option>)}</select><Icon name="chevron" size={15}/></span>
        </label>
        <div className="bar-divider"/>
        <button className="bar-select mode-control" onClick={() => setDialog("settings")}>
          <span className="field-caption">이동수단</span><strong><Icon name={settings.mode === "car" ? "car" : "walk"} size={17}/>
          {settings.mode === "car" ? "자동차" : "도보"} <Icon name="chevron" size={15}/></strong>
        </button>
      </div>
      </div>
      <div className="wide-location-feedback">
        <LocationFeedback status={locationStatus} origin={origin} onLocate={locate} onAddress={openLocation}/>
      </div>
      {!stores.length && <div className="coverage-note" role="status">
        <Icon name="info" size={19}/>
        <p>현재 위치와 반경 안에 가격을 연결한 매장이 없어요. 자료는 시흥과 인접 지역 일부를 포함해요.</p>
        {origin.source !== "example" && <button onClick={() => selectOrigin(DEMO_ORIGIN)}>예시 위치로 보기</button>}
      </div>}
      {tab === "offers" && <>
        <OffersView now={now} branches={offerBranches} originLabel={origin.label} onShowStore={showOfferStore}
          locationFeedback={<LocationFeedback status={locationStatus} origin={origin} onLocate={locate} onAddress={() => setDialog("location")}/>}
          onChangeLocation={() => setDialog("location")} onLocate={locate}/>
      </>}
      <div hidden={tab !== "cart"}>
        <LocalDiscovery products={catalog.products} prices={discoveryPrices} stores={stores} items={items}
          includeHistorical={includeHistorical} onHistorical={setIncludeHistorical} onAdd={add}
          onCart={() => navigate("cart", true)} onStore={id => {
            setStoreFilter("priced"); setStoreQuery(""); setSelected(id); navigate("map");
          }}/>
      </div>
      <div className="workspace" data-view={tab}>
        <section hidden={tab !== "cart"} className={"panel cart-panel " + (tab === "cart" ? "mobile-active" : "")} aria-labelledby="cart-title">
          <div className="panel-heading"><div className="panel-title"><Icon name="basket" size={22}/><h2 id="cart-title">장바구니</h2></div>
            <span className="count-pill">{items.length}개</span></div>
          <div className="cart-body">
            {!!items.length && <button className="cart-pick-button" onClick={openProducts}><Icon name="plus" size={18}/> 상품 추가</button>}
            <div className="list-caption"><span>{example ? "예시 장바구니" : "담은 상품"}</span>
              {!!items.length && <button className="text-button" onClick={() => setDialog("clear")}>비우기</button>}</div>
            {items.length ? <div className="cart-items">{items.map(item => {
              const p = products.get(item.productId)!; const summary = priceSummaryFor(p.id);
              const outStore = classroom ? stores.find(s => p.prices[s.id]?.availability === "out") : undefined;
              return <div className="cart-item" key={p.id}>
                <div className="cart-photo"><ProductPhoto product={p} size="thumb"/>
                  {productVisual(p) && <small>{productVisual(p)?.kind === "package" ? "포장 참고" : "대표 사진"}</small>}</div>
                <div className="cart-item-info"><strong>{p.name}</strong>
                  <span className="item-meta">{p.maker}</span>
                  <span className="item-price">{summary.price !== null
                    ? (summary.historical ? "지난 조사 최저 " : "비교 최저 ") + money(summary.price)
                    : summary.hasHistorical ? "지난 조사 자료 있음 · 비교 제외" : "주변 가격 미확인"}</span>
                  <div className="quantity-row"><div className="stepper">
                    <button aria-label={p.name + " 수량 줄이기"} disabled={item.quantity <= 1} onClick={() => changeQuantity(p.id, item.quantity - 1)}><Icon name="minus" size={14}/></button>
                    <span>{item.quantity}</span>
                    <button aria-label={p.name + " 수량 늘리기"} disabled={item.quantity >= 99} onClick={() => changeQuantity(p.id, item.quantity + 1)}><Icon name="plus" size={14}/></button>
                  </div><button className="remove-button" aria-label={p.name + " 삭제"} onClick={() => remove(p.id)}><Icon name="trash" size={16}/></button></div>
                  <details className="item-comparison"><summary>매장별 가격</summary>
                    {stores.length ? <div>{stores.map(store => {
                      const record = p.prices[store.id], price = usablePrice(p, store.id);
                      return <div className="comparison-row" key={store.id}><span>{store.shortName}
                        <small>{record?.source === "simulation" ? (record.availability === "out" ? "모의 품절" : "모의 재고 있음")
                          : record?.source === "partner" ? `${record.sourceName} · 가격 ${evidenceTime(record.date)}`
                          : record?.source === "local" ? "직접 확인" : record ? dateLabel(record.date) : "조사 가격 없음"}</small></span>
                        <strong>{price !== null ? money(price) : record ? "비교 제외" : "미확인"}</strong></div>;
                    })}</div> : <small>반경 안에 조사 매장이 없습니다.</small>}
                  </details>
                  {outStore ? <button className="alternative-trigger" aria-label={`${p.name} ${outStore.shortName} 모의 품절 대안 찾기`}
                    onClick={() => openAlternatives(p.id, outStore.id)}>{outStore.shortName} 모의 품절 · 대안 찾기 <Icon name="arrow" size={14}/></button>
                    : <button className="alternative-trigger" onClick={() => openAlternatives(p.id)}>다른 매장·대체 찾기 <Icon name="arrow" size={14}/></button>}
                </div>
              </div>;
            })}</div> : <div className="empty-cart"><strong>담은 상품이 없어요</strong>
              <p>위에서 상품을 담거나 상품 고르기에서 검색해요.</p>
              <button className="text-button" onClick={() => { setItems(starterItems(catalog)); setExample(true);
                if (surveyStatus === "historical") setIncludeHistorical(true); }}>예시 목록으로 체험</button>
              {surveyStatus === "historical" && <small>예시 체험에는 지난 조사 가격을 사용해요.</small>}</div>}
            <div className="cart-bottom">
              {!!items.length && <button className="save-button" onClick={() => setDialog("saved")}><Icon name="bookmark" size={17}/> 목록 저장</button>}
            </div>
          </div>
        </section>
        {tab === "cart" && <aside className="decision-preview" aria-label="비교 요약">
          <div className="preview-heading"><Icon name="route" size={21}/><h2>비교 요약</h2></div>
          {comparison.recommended && items.length ? <>
            <p className="preview-caption">{comparison.recommended.totalCost === null ? "조사 상품값" :
              comparison.recommended.stopCost > 0 ? "시간 환산 포함 비교 비용" : "조사 가격·이동비 예상 총액"}</p>
            <strong className="preview-amount">{money(comparison.recommended.totalCost ?? comparison.recommended.goodsCost)}</strong>
            <div className="preview-rule"/>
            <div className="preview-line"><span>방문 후보</span><strong>{comparison.recommended.storeIds.length}곳</strong></div>
            <div className="preview-line"><span>이동비</span><strong>{comparison.recommended.travelCost === null ? "미확인" : money(comparison.recommended.travelCost)}</strong></div>
            {comparison.reason === "cheaper" && <p className="preview-note">{comparison.recommended.stopCost > 0
              ? `시간 환산 포함 한 곳 방문보다 ${money(comparison.splitSavings!)} 유리해요.`
              : `한 곳 방문보다 ${money(comparison.splitSavings!)} 적게 들어요.`}</p>}
            {comparison.reason === "no-single" && <p className="preview-note">한 곳에서 전체 상품의 가격은 확인하지 못했어요.</p>}
          </> : <div className="preview-empty"><strong>{comparison.reason === "no-single" ? "한 곳 가격 확인이 필요해요" : items.length ? "비교할 가격이 부족해요" : "목록을 담으면 계산해요"}</strong>
            <p>{comparison.reason === "no-single" ? "여러 매장 조합은 결과 화면에서 직접 살펴볼 수 있어요." : items.length ? "주변 매장의 가격과 누락 품목을 확인해 주세요." : "한 곳 방문과 나눠 사기의 상품값과 이동비를 함께 살펴봐요."}</p></div>}
          <button className="preview-action" disabled={!items.length} onClick={() => navigate("plan")}>비교 결과 보기 <Icon name="arrow" size={18}/></button>
          <button className="preview-method" onClick={() => setDialog("method")}>비교 기준 알아보기</button>
        </aside>}
        <section hidden={tab !== "map"} className={"panel map-panel " + (tab === "map" ? "mobile-active" : "")} aria-labelledby="map-title">
          <div className="panel-heading"><div className="panel-title"><Icon name="map" size={22}/><h2 id="map-title">매장 지도</h2></div>
            <span className="count-pill">가격 기록 {stores.length}곳</span></div>
          <div className="store-filters" aria-label="매장 표시 범위">
            {([["all", "전체"], ["priced", "가격 기록"], ["locations", "위치만"]] as const).map(([value, label]) =>
              <button key={value} aria-pressed={storeFilter === value} className={storeFilter === value ? "active" : ""}
                onClick={() => { setStoreFilter(value); setSelected(null); setPlaceLimit(25); }}>{label}</button>)}
          </div>
          <div className="store-search"><Icon name="search" size={17}/><input type="search" aria-label="매장명·주소 검색"
            placeholder="매장명·주소 검색" value={storeQuery} onChange={e => { setStoreQuery(e.target.value); setPlaceLimit(25); setSelected(null); }}/></div>
          <div className="map-legend"><span><i className="legend-priced"/> 가격 기록</span>
            <span><i className="legend-location"/> 위치만 확인</span></div>
          {tab === "map" && <StoreMap origin={origin} destination={destination} stores={visibleStores} places={visiblePlaces} selected={selected}
            plan={storeFilter === "locations" ? null : mapPlan} onSelect={chooseStore}/>}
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
                  <span className="store-text"><strong>{store.name}</strong><small>가격 기록 · {store.address}</small></span>
                  <span className="store-distance">{distanceKm(origin, store).toFixed(1)} km</span>
                  <Icon name="chevron" size={16}/>
                </button>
                {selected === store.id && <div className="store-detail">
                  <span>담은 상품 중 비교 가능 {count}개</span>
                  <span>{hoursStatus(checks.find(c => c.storeId === store.id)?.hours, now) === "unknown" ? "영업시간 미확인" :
                    hoursStatus(checks.find(c => c.storeId === store.id)?.hours, now) === "open" ? "입력한 시간 기준 영업 중" : "입력한 시간 기준 영업 종료"}</span>
                  {!classroom && <button className="text-button" onClick={() => openCheck(store.id, store.name)}>가격·재고 직접 확인</button>}
                  {!classroom && <a href={"https://www.google.com/maps/dir/?api=1&destination=" + store.lat + "," + store.lng + "&travelmode=" + (settings.mode === "car" ? "driving" : "walking")}
                    target="_blank" rel="noreferrer">외부 길찾기 <Icon name="external" size={14}/></a>}
                  {store.locationNote && <small className="store-note">{store.locationNote}</small>}
                  {storeCartActions(store.id)}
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
                  target="_blank" rel="noreferrer">외부 길찾기 <Icon name="external" size={14}/></a>{storeCartActions(place.id)}</div>}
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
                <button className="secondary-button" onClick={openLocation}>기준 위치 변경</button></div>}
          </div>
        </section>
        <section hidden={tab !== "plan"} className={"panel plan-panel " + (tab === "plan" ? "mobile-active" : "")} aria-labelledby="plan-title">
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
            <CostBars comparison={comparison}/>
            <CostBreakdown comparison={comparison}/>
            <DecisionBrief comparison={comparison} plan={plan} catalog={pricingCatalog} settings={settings} now={now}
              classroom={classroom} onCheck={openCheck} onAlternative={openAlternatives}/>
            <p className="field-help">{(settings.hourlyTimeValue ?? 0) > 0
              ? "추가 매장 방문 시간을 비용으로 환산해요." : "추가 매장 방문 시간은 현재 비용에 포함하지 않아요."}{" "}
              <button className="text-button" onClick={() => setDialog("settings")}>시간값 설정</button></p>
            <label className="confirm-filter"><input type="checkbox" checked={onlyConfirmed}
              onChange={e => setOnlyConfirmed(e.target.checked)}/> 최근 확인된 재고만 비교</label>
            {onlyConfirmed && <p className="field-help">{classroom ? "모의 재고가 있는 상품만 계산해요." : "최근 15분 안에 확인된 재고만 계산합니다."}</p>}
            {plan && planAmount !== null ? <>
              <div className="total-block">
                <div className="total-label">{fullCost ? (plan.stopCost > 0 ? "시간 환산 포함 비교 비용"
                  : destination ? "추가 이동비 포함 예상 총액" : "이동비 포함 예상 총액") : "상품값 합계"}</div>
                <div className="total-amount">{money(planAmount)}</div>
                <div className="total-rule"/>
                <div className="total-line"><span>상품값</span><strong>{money(plan.goodsCost)}</strong></div>
                <div className="total-line"><span>{destination ? "추가 이동비" : "이동비"}</span><strong>{plan.travelCost === null ? "미반영" : money(plan.travelCost)}</strong></div>
                {plan.stopCost > 0 && <div className="total-line"><span>추가 방문 시간값</span><strong>{money(plan.stopCost)}</strong></div>}
              </div>
              {includeHistorical && surveyStatus === "historical" && <p className="field-help">지난 조사 가격을 포함한 추정이에요. 현재 판매가를 확인해 주세요.</p>}
              <div className="plan-caption"><strong>방문 순서</strong><span>{plan.storeIds.length}곳</span></div>
              <div className="visit-list">{plan.visitOrder.map((id, index) => {
                const store = pricingCatalog.stores.find(s => s.id === id)!;
                const assigned = plan.assignments.filter(a => a.storeId === id);
                return <div className="visit" key={id}><span className="visit-number">{index + 1}</span>
                  <div><button onClick={() => { setStoreFilter("priced"); setStoreQuery(""); setSelected(id); navigate("map"); }}>{store.name}</button>
                    <small>{assigned.length}개 상품 · {money(assigned.reduce((n, a) => n + a.unitPrice * a.quantity, 0))}</small>
                    <ul>{assigned.map(a => <li key={a.productId}>{products.get(a.productId)?.name} <span>× {a.quantity} · {money(a.unitPrice * a.quantity)}</span>
                      <small>{a.source === "simulation" ? "모의 가격 · 모의 재고 있음" : a.source === "partner" ? (a.availability === "available" ? "매장 제공 · 재고 있음" : "매장 제공 · 재고 미확인")
                        : a.source === "local" ? (a.availability === "available" ? "직접 확인 · 재고 있음" : "직접 확인 · 재고 미확인") : "조사 가격 · 재고 미확인"}</small>
                      {a.source === "partner" && a.stockObservedAt && <small>{a.sourceName} · 재고 확인 {evidenceTime(a.stockObservedAt)}</small>}</li>)}</ul>
                  </div></div>;
              })}</div>
              {plan.routeMeters !== null && <div className="route-fact"><Icon name="route" size={17}/>
                <span>{destination ? "경유 도로망 추정 " + km(plan.routeMeters) : "왕복 도로망 추정 " + km(plan.routeMeters)}
                  {destination && plan.baselineMeters !== null && plan.extraMeters !== null &&
                    " · 평소 " + km(plan.baselineMeters) + " · 추가 " + km(plan.extraMeters)}</span></div>}
              {savings !== null && savings > 0 && <div className="saving-note"><Icon name="check" size={17}/>
                {plan.stopCost > 0 ? `시간 환산 포함 ${money(savings)} 유리` : `한 곳 방문보다 ${money(savings)} 절약`}</div>}
              {!fullCost && <p className="field-help">이 계획의 이동비를 계산하지 못해 상품값만 표시합니다.</p>}
              {fullCost && plans.some(p => p.totalCost === null) && <p className="field-help">일부 후보는 이동비가 확인되지 않아 총비용 비교에서 제외했습니다.</p>}
              {routeState === "loading" && <p className="field-help" role="status">도로망을 계산하고 있습니다.</p>}
            </> : <div className="plan-empty"><Icon name="route" size={30}/>
              {comparison.reason === "no-single" && activeStrategy === "recommend" ? <>
                <strong>한 곳과 비교할 가격이 부족해요</strong>
                <p>가격이 확인된 여러 매장 조합은 살펴볼 수 있어요.</p>
                <button className="secondary-button" onClick={() => setStrategy("split")}>나눠 사기 조합 보기</button>
              </> : <>
              <strong>{!items.length ? "상품을 먼저 담아 주세요" : activeStrategy === "split" ? "나눠 살 조합이 없습니다" : "완전한 구매 계획이 없습니다"}</strong>
              <p>{onlyConfirmed ? "주변 매장에서 상품 재고와 가격을 직접 확인한 뒤 다시 비교해 주세요." : !items.length ? "담은 상품의 조사 가격으로 구매 계획을 계산합니다." :
                activeStrategy === "split" ? "현재 가격에서 나눠 살 상품 조합을 찾지 못했습니다." :
                "주변 매장의 가격이 빠진 상품을 확인해 주세요."}</p>
              {missing.length > 0 && <ul>{missing.map(p => <li key={p.id}>{p.name} <button className="alternative-trigger"
                onClick={() => openAlternatives(p.id)}>주변·대체 찾기</button></li>)}</ul>}
              </>}
            </div>}
            <div className="plan-disclaimer"><Icon name="info" size={17}/><p>{classroom ? "가상 가격과 재고로 계산한 결과예요. " : "조사 가격은 현재 판매가와 다를 수 있습니다. "}{destination ? "평소 경로 대비 추가 이동비를 반영합니다. " : "왕복 이동비를 반영합니다. "}주차비·통행료와 실시간 교통은 포함하지 않습니다.</p></div>
            <button className="text-button source-link" onClick={() => setDialog("sources")}>가격·위치 출처 보기 <Icon name="arrow" size={15}/></button>
          </div>
        </section>
      </div>
      <footer className="page-footer"><span>알짜 · 알고 하는 진짜들의 모임</span><span>{classroom ? "가격·재고 과제 모의 자료" : "가격 출처 한국소비자원 참가격"}</span>
        <a href="?mode=merchant">매장 자료 등록 체험</a>
        {classroom && <a href="?mode=live">일반 화면</a>}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap 기여자</a></footer>
    </main>
    <nav className="mobile-nav" aria-label="장보기 화면 전환">
      {([["cart", "basket", "장바구니"], ["map", "map", "주변 매장"], ["plan", "route", "비교 결과"], ["offers", "list", "전단 행사"]] as const).filter(([value]) => !classroom || value !== "offers").map(([value, icon, label]) =>
        <button key={value} className={tab === value ? "active" : ""} aria-current={tab === value ? "page" : undefined}
          onClick={() => navigate(value, value === "cart")}><Icon name={icon} size={21}/>{label}</button>)}
    </nav>
    {notice && <div className="toast" role="status">{notice}</div>}
    {dialog === "products" && <ProductPicker products={catalog.products} items={items} priceSummaryFor={priceSummaryFor}
      historicalAvailable={historicalAvailable} includeHistorical={includeHistorical} onHistorical={setIncludeHistorical}
      onAdd={add} onQuantity={changeQuantity} onRemove={remove} onClose={() => setDialog(null)}/>}
    {dialog === "alternatives" && finderTarget && finderProduct && <NearbyAlternatives product={finderProduct}
      cartProducts={items.flatMap(i => { const p = products.get(i.productId); return p ? [p] : []; })}
      selectedStore={finderStore} origin={origin} originLabel={origin.label} catalog={pricingCatalog} checks={checks} now={now}
      historicalCatalog={!includeHistorical && !onlyConfirmed ? catalog : undefined}
      includeHistorical={includeHistorical} onHistorical={setIncludeHistorical} classroom={classroom}
      onProduct={productId => setFinderTarget({ ...finderTarget, productId })} onStore={viewAlternativeStore}
      onReplace={id => replaceProduct(finderTarget.productId, id)} onClose={() => setDialog(null)}
      onCheck={() => { if (classroom) { setDialog(null); setNotice("모의 재고는 위의 시나리오에서 바꿀 수 있어요."); return; } if (finderStore) {
        setCheckTarget({ id: finderStore.id, name: finderStore.name, productId: finderTarget.productId, returnToFinder: true });
        setDialog("store-check");
      } }}/>}
    {dialog === "location" && <LocationModal classroom={classroom} stores={catalog.stores} places={placeCatalog?.places ?? []} placesLoading={!placeCatalog && !placeError} onClose={() => setDialog(null)} onSelect={selectOrigin}/>}
    {dialog === "destination" && <LocationModal classroom={classroom} kind="destination" stores={catalog.stores} places={placeCatalog?.places ?? []} placesLoading={!placeCatalog && !placeError} onClose={() => setDialog(null)}
      onSelect={value => { setDestination(value); setSelected(null); setPlaceLimit(25); setNotice("출퇴근 도착지를 설정했습니다."); }}/>}
    {dialog === "store-check" && checkTarget && <StoreCheckModal key={checkTarget.id} name={checkTarget.name} items={items}
      products={products} initialProductId={checkTarget.productId} check={checks.find(c => c.storeId === checkTarget.id)}
      onClose={() => setDialog(checkTarget.returnToFinder ? "alternatives" : null)}
      onSave={(productId, item, hours) => {
        const next = upsertCheck(checks, checkTarget.id, productId, item, hours);
        if (next === checks) return false;
        setChecks(next); setNow(Date.now());
        if (item.availability === "out") {
          setFinderTarget({ productId, storeId: checkTarget.id }); setDialog("alternatives");
        }
        return true;
      }} onRemove={() => { setChecks(current => current.filter(c => c.storeId !== checkTarget.id)); setNotice("확인 기록을 지웠습니다."); }} />}
    {dialog === "settings" && <SettingsModal settings={settings} fuel={fuel} onClose={() => setDialog(null)} onSave={s => { setSettings(s); setNotice("이동 설정을 저장했습니다."); }}/>}
    {dialog === "saved" && <SavedModal items={items} lists={lists} onChange={setLists} onClose={() => setDialog(null)}
      onLoad={value => { setItems(value.map(i => ({ ...i }))); setExample(false); setNotice("저장 목록을 불러왔습니다."); navigate("cart"); }}/>}
    {dialog === "clear" && <Modal title="장바구니 비우기" onClose={() => setDialog(null)}>
      <p className="modal-description">담은 상품을 모두 뺄까요? 저장 목록은 유지됩니다.</p>
      <div className="modal-actions"><button className="secondary-button" onClick={() => setDialog(null)}>취소</button>
        <button className="primary-button" onClick={() => { setItems([]); setExample(false); setDialog(null); setNotice("장바구니를 비웠습니다."); }}>비우기</button></div>
    </Modal>}
    {dialog === "method" && <Modal title="알짜 비교 기준" onClose={() => setDialog(null)}>
      <p className="modal-description">장보기 전에 확인할 수 있는 자료를 기준으로 계산해요.</p>
      <div className="source-details">
        <p><strong>가격과 재고</strong><span>가격이 없는 품목은 0원으로 계산하지 않으며, 조사일이 14일 넘은 가격은 기본 비교에서 제외해요. 지난 조사 가격을 선택하면 참고용으로 포함할 수 있어요. 직접 확인한 가격과 조사 가격을 구분해요.</span></p>
        <p><strong>한 곳과 나눠 사기</strong><span>상품값과 도로망 기반 이동비를 합산해 비교해요. 두 방식의 총액이 확인되고 나눠 살 때 더 저렴한 경우에만 나눠 사기를 추천해요.</span></p>
        <p><strong>이동비 범위</strong><span>왕복 또는 출퇴근 경유 추가 거리를 사용해요. 주차비, 통행료, 실시간 교통과 대기시간은 반영하지 않아요.</span></p>
      </div>
      <button className="secondary-button full" onClick={() => setDialog("sources")}>가격·위치 출처 보기</button>
    </Modal>}
    {dialog === "sources" && classroom && <Modal title="과제 체험 자료 안내" onClose={() => setDialog(null)}>
      <p className="modal-description">화면의 점포명, 가격, 재고, 유가는 시연을 위해 설정한 가상 값이에요.</p>
      <div className="source-details">
        <p><strong>상품명 참고</strong><a href={catalog.source.url} target="_blank" rel="noreferrer">한국소비자원 참가격 공개 자료 <Icon name="external" size={15}/></a>
          <span>상품명은 공개 자료에서 가져왔고, 체험 가격은 실제 조사 가격과 별도로 생성했어요.</span></p>
        <p><strong>이동 거리</strong><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap 기여자 <Icon name="external" size={15}/></a>
          <span>도로망 좌표를 사용해 거리를 추정해요. 점포와 해당 위치의 영업 여부는 가상입니다.</span></p>
        <p><strong>수익 모델</strong><span>점포 계약과 광고 매출은 가정에 따라 계산해요. 실제 계약이나 매출 실적은 없어요.</span>
          <a href={economicsUrl()} target="_blank" rel="noreferrer">웹사업 손익 계산기 <Icon name="external" size={15}/></a></p>
      </div>
    </Modal>}
    {dialog === "sources" && !classroom && <Modal title="가격·위치 출처" onClose={() => setDialog(null)}>
      <p className="modal-description">이 화면은 조사 가격을 사용합니다. 매장 재고와 현재 판매 가격은 확인되지 않았습니다.</p>
      <div className="source-details">
        <p><strong>상품 가격</strong><a href={catalog.source.url} target="_blank" rel="noreferrer">{catalog.source.name} 공개 CSV <Icon name="external" size={15}/></a>
          <small>조사일 {dateLabel(catalog.observedDate)} · 파일 확인 {dateLabel(catalog.generatedAt)}</small></p>
        <p><strong>상품 연결</strong><span>상품명과 제조사가 같은 항목을 연결했습니다. 바코드와 행사 조건은 별도 확인이 필요합니다. 행사 표시 가격은 합계에서 제외합니다.</span></p>
        <p><strong>직접 확인한 매장 정보</strong><span>입력한 정보는 이 기기에만 저장돼요. 가격과 영업시간 확인은 최대 24시간, 재고 확인은 15분 뒤 만료돼요. 재고 미확인 상품은 기본 비교에 포함될 수 있어요.</span></p>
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

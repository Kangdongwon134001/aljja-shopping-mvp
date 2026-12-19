import { useEffect, useMemo, useRef, useState } from "react";
import type { Origin } from "../location";
import type { Store } from "../types";
import { Icon } from "./Icons";

type Overview = { version: 1; bounds: [number, number, number, number]; xScale: number;
  tiles: { x: number; y: number; path: string }[] };
type Props = { origin: Origin; stores: Store[]; hasItems: boolean;
  onPick: () => void; onBrowse: () => void; onStore: (id: string) => void };

export function ShoppingOverview({ origin, stores, hasItems, onPick, onBrowse, onStore }: Props) {
  const [data, setData] = useState<Overview | null>(null);
  const [failed, setFailed] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 480, height: 160 });
  useEffect(() => {
    const controller = new AbortController();
    const url = new URL("data/map-overview.json", new URL(import.meta.env.BASE_URL, window.location.href));
    fetch(url, { signal: controller.signal }).then(response => {
      if (!response.ok) throw new Error();
      return response.json() as Promise<Overview>;
    }).then(value => {
      if (value.version !== 1 || !Array.isArray(value.tiles) || !value.xScale) throw new Error();
      setData(value);
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (!stage.current) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) setSize({ width, height });
    });
    observer.observe(stage.current);
    return () => observer.disconnect();
  }, []);
  const map = useMemo(() => {
    if (!data) return null;
    const [south, west, north, east] = data.bounds;
    if (origin.lat < south || origin.lat > north || origin.lng < west || origin.lng > east) return null;
    const project = (p: { lat: number; lng: number }) => ({ x: (p.lng - west) * 10000 * data.xScale, y: (north - p.lat) * 10000 });
    const center = project(origin);
    const nearest = stores.slice(0, 3).map(project);
    const width = Math.min(1400, Math.max(420, ...nearest.flatMap(p => [
      Math.abs(p.x - center.x) * 2.5, Math.abs(p.y - center.y) * 2.5 * size.width / size.height,
    ])));
    const height = width * size.height / size.width;
    const left = center.x - width / 2, top = center.y - height / 2;
    const tiles = data.tiles.filter(t => (t.x * 200 * data.xScale < left + width + 30 &&
      (t.x + 1) * 200 * data.xScale > left - 30 && t.y * 200 < top + height + 30 && (t.y + 1) * 200 > top - 30));
    const used: { x: number; y: number }[] = [{ x: 50, y: 50 }];
    const pins = stores.flatMap(store => {
      const point = project(store), x = (point.x - left) / width * 100, y = (point.y - top) / height * 100;
      if (x < 6 || x > 94 || y < 12 || y > 88 || used.some(p => Math.hypot((p.x - x) * size.width / 100, (p.y - y) * size.height / 100) < 42)) return [];
      used.push({ x, y });
      return [{ store, x, y }];
    }).slice(0, 3);
    return { tiles, viewBox: `${left} ${top} ${width} ${height}`, pins, xScale: data.xScale };
  }, [data, origin, stores, size]);

  return <section className="shopping-overview" aria-label="장보기 홈">
    <div className="overview-copy">
      <h1>장보기 계획</h1>
      <p>{hasItems ? "담은 상품의 가격과 이동비를 비교해 방문할 매장을 골라요."
        : "상품을 담고 주변 매장의 가격과 이동비를 함께 비교해요."}</p>
      <div className="overview-actions">
        <button className="overview-primary" onClick={onPick}><Icon name="basket" size={19}/>상품 고르기<Icon name="arrow" size={17}/></button>
      </div>
    </div>
    <div className="overview-map">
      <div className="overview-map-heading"><span><Icon name="map" size={17}/> 주변 매장</span><strong>가격 기록 매장 {stores.length}곳</strong></div>
      <div className="overview-map-stage" ref={stage}>
        {map ? <>
          <svg viewBox={map.viewBox} preserveAspectRatio="none" aria-hidden="true" className="overview-streets">
            <g fill="none" stroke="currentColor" strokeWidth=".85" strokeLinecap="round" strokeLinejoin="round">
              {map.tiles.map(tile => <path key={`${tile.x}:${tile.y}`} d={tile.path}/>)}
            </g>
          </svg>
          <span className="overview-origin" title={origin.label}><span/><small>기준 위치</small></span>
          {map.pins.map(({ store, x, y }, index) => <button key={store.id} className="overview-pin"
            style={{ left: `${x}%`, top: `${y}%` }} onClick={() => onStore(store.id)}
            aria-label={`${store.name} 지도에서 보기`} title={store.name}>{index + 1}</button>)}
          <a className="overview-attribution" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>
        </> : <p className="overview-map-message">{failed ? "지도 미리보기를 불러오지 못했어요." : data ? "지도 미리보기 범위 밖이에요." : "지도 미리보기를 불러오는 중이에요."}</p>}
      </div>
      <div className="overview-map-bottom">
        {map?.pins[0] && <button className="overview-nearest" onClick={() => onStore(map.pins[0].store.id)}>
          <span>1</span>{map.pins[0].store.name}</button>}
        <button className="overview-map-link" onClick={onBrowse}>주변 매장 보기 <Icon name="arrow" size={16}/></button>
      </div>
    </div>
  </section>;
}

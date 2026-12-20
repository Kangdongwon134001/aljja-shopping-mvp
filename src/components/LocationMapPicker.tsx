import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Point } from "../types";
import { parseMapTiles } from "../map-tiles";

export function LocationMapPicker({ initial, onSelect }: { initial: Point | null; onSelect: (point: Point) => void }) {
  const element = useRef<HTMLDivElement>(null);
  const [point, setPoint] = useState<Point | null>(initial);
  const [zoom, setZoom] = useState(initial ? 16 : 7);
  const [tiles, setTiles] = useState<"loading" | "ready" | "failed">("loading");
  const initialRef = useRef(initial);
  useEffect(() => {
    if (!element.current) return;
    const start = initialRef.current;
    const map = L.map(element.current, { scrollWheelZoom: false }).setView(
      start ? [start.lat, start.lng] : [36.5, 127.8], start ? 16 : 7);
    const update = () => {
      const center = map.getCenter(), level = map.getZoom();
      setZoom(level);
      setPoint(level >= 15 ? { lat: center.lat, lng: center.lng } : null);
    };
    map.on("moveend zoomend", update);
    map.on("click", (event: L.LeafletMouseEvent) => {
      map.setView(event.latlng, Math.max(15, map.getZoom()), { animate: false });
      update();
    });
    const controller = new AbortController();
    const url = new URL("data/map-tiles.json", new URL(import.meta.env.BASE_URL, window.location.href));
    let loaded = false;
    fetch(url, { signal: controller.signal }).then(response => {
      if (!response.ok) throw new Error();
      return response.json() as Promise<unknown>;
    }).then(parseMapTiles).then(config => {
      if (controller.signal.aborted) return;
      if (!config) { setTiles("failed"); return; }
      const credit = document.createElement("a");
      credit.href = config.attributionUrl; credit.target = "_blank"; credit.rel = "noreferrer";
      credit.textContent = config.attributionName;
      const layer = L.tileLayer(config.urlTemplate, { maxZoom: config.maxZoom, attribution: "© " + credit.outerHTML });
      layer.on("tileload", () => { loaded = true; setTiles("ready"); });
      layer.on("tileerror", () => { if (!loaded) setTiles("failed"); });
      layer.addTo(map);
    }).catch(() => { if (!controller.signal.aborted) setTiles("failed"); });
    return () => { controller.abort(); map.remove(); };
  }, []);
  return <section className="location-map-picker" aria-label="지도 위치 선택">
    <p className="field-help">지도를 확대하고 원하는 위치를 누르거나 가운데 십자 표시를 맞춰 주세요.</p>
    <div className="location-map-frame">
      <div className="location-map-canvas" ref={element} aria-label="위치 선택 지도"/>
      <span className="location-map-crosshair" aria-hidden="true">+</span>
    </div>
    {tiles === "failed" && <p role="status" className="inline-status">지도 배경을 불러오지 못했어요. GPS나 저장된 주소 검색을 이용해 주세요.</p>}
    {tiles === "ready" && zoom < 15 && <p className="field-help">지역을 누르면 확대돼요.</p>}
    <button type="button" className="primary-button full" disabled={!point || tiles !== "ready"}
      onClick={() => { if (point) onSelect(point); }}>이 위치로 설정</button>
  </section>;
}

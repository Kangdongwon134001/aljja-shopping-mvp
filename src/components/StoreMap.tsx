import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Place, Plan, Point, Store } from "../types";
import { Icon } from "./Icons";
import { parseMapTiles } from "../map-tiles";

type Props = { origin: Point; destination: Point | null; stores: Store[]; places: Place[]; selected: string | null; plan: Plan | null; onSelect: (id: string) => void };
export function StoreMap({ origin, destination, stores, places, selected, plan, onSelect }: Props) {
  const element = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const features = useRef<L.LayerGroup | null>(null);
  const [zoom, setZoom] = useState(12);
  const [tilesUnavailable, setTilesUnavailable] = useState(false);
  const handler = useRef(onSelect);
  handler.current = onSelect;
  const fit = () => {
    if (!map.current) return;
    const bounds = L.latLngBounds([[origin.lat, origin.lng], ...(destination ? [[destination.lat, destination.lng] as [number, number]] : []),
      ...[...stores, ...places].map(s => [s.lat, s.lng] as [number, number])]);
    map.current.fitBounds(bounds, { padding: [48, 48], maxZoom: 14, animate: false });
  };
  const fitRef = useRef(fit); fitRef.current = fit;
  useEffect(() => {
    if (!element.current) return;
    const instance = L.map(element.current, { zoomControl: false, scrollWheelZoom: false, attributionControl: true });
    map.current = instance;
    instance.on("zoomend", () => setZoom(instance.getZoom()));
    const controller = new AbortController();
    const configUrl = new URL("data/map-tiles.json", new URL(import.meta.env.BASE_URL, window.location.href));
    fetch(configUrl, { signal: controller.signal }).then(response => {
      if (!response.ok) throw new Error();
      return response.json() as Promise<unknown>;
    }).then(parseMapTiles).then(config => {
      if (controller.signal.aborted) return;
      if (!config) { setTilesUnavailable(true); return; }
      const credit = document.createElement("a");
      credit.href = config.attributionUrl; credit.target = "_blank"; credit.rel = "noreferrer";
      credit.textContent = config.attributionName;
      let loaded = false;
      const layer = L.tileLayer(config.urlTemplate, { maxZoom: config.maxZoom, attribution: "© " + credit.outerHTML });
      layer.on("tileload", () => { loaded = true; setTilesUnavailable(false); });
      layer.on("tileerror", () => { if (!loaded) setTilesUnavailable(true); });
      layer.addTo(instance);
    }).catch(() => { if (!controller.signal.aborted) setTilesUnavailable(true); });
    L.control.zoom({ position: "topright", zoomInTitle: "확대", zoomOutTitle: "축소" }).addTo(instance);
    features.current = L.layerGroup().addTo(instance);
    fitRef.current();
    let wasHidden = element.current.clientWidth === 0;
    const observer = new ResizeObserver(() => {
      const hidden = !element.current?.clientWidth;
      instance.invalidateSize();
      if (wasHidden && !hidden) fitRef.current();
      wasHidden = hidden;
    });
    observer.observe(element.current);
    return () => { controller.abort(); observer.disconnect(); instance.remove(); map.current = null; features.current = null; };
  }, []);
  useEffect(() => {
    const layer = features.current;
    if (!layer || !map.current) return;
    layer.clearLayers();
    const theme = getComputedStyle(document.documentElement);
    L.circleMarker([origin.lat, origin.lng], { radius: 6, color: theme.getPropertyValue("--white").trim(), weight: 3,
      fillColor: theme.getPropertyValue("--map-location").trim(), fillOpacity: 1 })
      .bindTooltip(destination ? "출발지" : "기준 위치").addTo(layer);
    if (destination) L.circleMarker([destination.lat, destination.lng], { radius: 7,
      color: theme.getPropertyValue("--white").trim(), weight: 3,
      fillColor: theme.getPropertyValue("--forest-deep").trim(), fillOpacity: 1 })
      .bindTooltip("도착지").addTo(layer);
    if (plan?.routePath.length) L.polyline(plan.routePath, {
      color: theme.getPropertyValue("--forest-hover").trim(), weight: 4, opacity: .85,
    }).addTo(layer);
    stores.forEach((store, index) => {
      const isSelected = store.id === selected;
      const marker = L.marker([store.lat, store.lng], {
        title: store.name, keyboard: true, zIndexOffset: 1000,
        icon: L.divIcon({ className: "store-marker-wrap", html: '<span class="store-marker' +
          (isSelected ? " is-selected" : "") + '">' + (index + 1) + "</span>", iconSize: [32, 32], iconAnchor: [16, 16] })
      });
      marker.on("click", () => handler.current(store.id));
      const tooltip = document.createElement("span");
      tooltip.textContent = store.name;
      marker.bindTooltip(tooltip, { direction: "top", offset: [0, -13] }).addTo(layer);
    });
    const groups = new Map<string, Place[]>();
    for (const place of places) {
      const pixel = map.current.project([place.lat, place.lng], zoom);
      const key = place.id === selected ? place.id : Math.floor(pixel.x / 42) + ":" + Math.floor(pixel.y / 42);
      const group = groups.get(key) ?? [];
      group.push(place); groups.set(key, group);
    }
    for (const group of groups.values()) {
      if (group.length > 1) {
        const bounds = L.latLngBounds(group.map(p => [p.lat, p.lng] as [number, number]));
        const cluster = L.marker(bounds.getCenter(), {
          title: "위치만 확인 " + group.length + "곳", keyboard: true,
          icon: L.divIcon({ className: "store-marker-wrap", html: '<span class="location-cluster">+' + group.length + '</span>',
            iconSize: [32, 24], iconAnchor: [16, 12] }),
        });
        cluster.on("click", () => {
          const instance = map.current;
          if (!instance) return;
          if (zoom >= 19) handler.current(group[0].id);
          else instance.fitBounds(bounds, { padding: [35, 35], maxZoom: Math.min(19, zoom + 3) });
        });
        cluster.bindTooltip("확대하여 위치 확인").addTo(layer);
        continue;
      }
      const place = group[0];
      const marker = L.marker([place.lat, place.lng], {
        title: place.name + " · 위치만 확인", keyboard: true,
        icon: L.divIcon({ className: "store-marker-wrap", html: '<span class="location-marker' +
          (place.id === selected ? " is-selected" : "") + '"></span>', iconSize: [18, 18], iconAnchor: [9, 9] }),
      });
      marker.on("click", () => handler.current(place.id));
      const tooltip = document.createElement("span");
      tooltip.textContent = place.name + " · 위치만 확인";
      marker.bindTooltip(tooltip, { direction: "top", offset: [0, -7] }).addTo(layer);
    }
  }, [origin, destination, stores, places, selected, plan, zoom]);
  useEffect(() => { fitRef.current(); }, [origin, destination, stores, places]);
  useEffect(() => {
    if (!selected || !map.current) return;
    const store = [...stores, ...places].find(s => s.id === selected);
    if (store) map.current.panTo([store.lat, store.lng], { animate: true });
  }, [selected, stores, places]);
  return <div className="map-frame">
    <div className="map-canvas" ref={element} aria-label="주변 매장 지도"/>
    {tilesUnavailable && <span className="map-tile-notice" role="status">배경 지도를 불러오지 못했어요. 매장 위치는 계속 볼 수 있어요.</span>}
    <button className="map-fit" onClick={fit} title="매장 전체 보기"><Icon name="locate" size={17}/> 전체 보기</button>
  </div>;
}

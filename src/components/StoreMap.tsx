import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Plan, Point, Store } from "../types";
import { Icon } from "./Icons";

type Props = { origin: Point; stores: Store[]; selected: string | null; plan: Plan | null; onSelect: (id: string) => void };
export function StoreMap({ origin, stores, selected, plan, onSelect }: Props) {
  const element = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const features = useRef<L.LayerGroup | null>(null);
  const handler = useRef(onSelect);
  handler.current = onSelect;
  const fit = () => {
    if (!map.current) return;
    const bounds = L.latLngBounds([[origin.lat, origin.lng], ...stores.map(s => [s.lat, s.lng] as [number, number])]);
    map.current.fitBounds(bounds, { padding: [48, 48], maxZoom: 14, animate: false });
  };
  const fitRef = useRef(fit); fitRef.current = fit;
  useEffect(() => {
    if (!element.current) return;
    const instance = L.map(element.current, { zoomControl: false, scrollWheelZoom: false, attributionControl: true });
    map.current = instance;
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> 기여자'
    }).addTo(instance);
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
    return () => { observer.disconnect(); instance.remove(); map.current = null; features.current = null; };
  }, []);
  useEffect(() => {
    const layer = features.current;
    if (!layer || !map.current) return;
    layer.clearLayers();
    const theme = getComputedStyle(document.documentElement);
    L.circleMarker([origin.lat, origin.lng], { radius: 6, color: theme.getPropertyValue("--white").trim(), weight: 3,
      fillColor: theme.getPropertyValue("--map-location").trim(), fillOpacity: 1 })
      .bindTooltip("기준 위치").addTo(layer);
    if (plan?.routePath.length) L.polyline(plan.routePath, {
      color: theme.getPropertyValue("--forest-hover").trim(), weight: 4, opacity: .85,
    }).addTo(layer);
    stores.forEach((store, index) => {
      const isSelected = store.id === selected;
      const marker = L.marker([store.lat, store.lng], {
        title: store.name, keyboard: true,
        icon: L.divIcon({ className: "store-marker-wrap", html: '<span class="store-marker' +
          (isSelected ? " is-selected" : "") + '">' + (index + 1) + "</span>", iconSize: [32, 32], iconAnchor: [16, 16] })
      });
      marker.on("click", () => handler.current(store.id));
      marker.bindTooltip(store.name, { direction: "top", offset: [0, -13] }).addTo(layer);
    });
  }, [origin, stores, selected, plan]);
  useEffect(() => { fitRef.current(); }, [origin, stores]);
  useEffect(() => {
    if (!selected || !map.current) return;
    const store = stores.find(s => s.id === selected);
    if (store) map.current.panTo([store.lat, store.lng], { animate: true });
  }, [selected, stores]);
  return <div className="map-frame">
    <div className="map-canvas" ref={element} aria-label="주변 매장 지도"/>
    <button className="map-fit" onClick={fit} title="매장 전체 보기"><Icon name="locate" size={17}/> 전체 보기</button>
  </div>;
}

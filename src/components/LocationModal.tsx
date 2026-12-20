import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Place, Store } from "../types";
import { locationFailureMessage, requestDeviceLocation, type Origin } from "../location";
import { parseGeocodingConfig, searchAddress, type AddressResult, type GeocodingConfig } from "../geocoding";
import { searchLocalAddresses, type LocalAddress } from "../local-address";
import { Modal } from "./Modal";
import { Icon } from "./Icons";
import { LocationMapPicker } from "./LocationMapPicker";

export function LocationModal({ stores, places, placesLoading, kind = "origin", initial = null, onClose, onSelect }: {
  stores: Store[]; places: Place[]; placesLoading: boolean; kind?: "origin" | "destination"; initial?: Origin | null; onClose: () => void; onSelect: (origin: Origin) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<AddressResult[]>([]);
  const [localResults, setLocalResults] = useState<LocalAddress[]>([]);
  const [geocoder, setGeocoder] = useState<GeocodingConfig | null>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const url = new URL("data/geocoding.json", new URL(import.meta.env.BASE_URL, window.location.href));
    fetch(url, { signal: controller.signal, cache: "no-store" }).then(response => {
      if (!response.ok) throw new Error();
      return response.json() as Promise<unknown>;
    }).then(parseGeocodingConfig).then(setGeocoder).catch(() => {
      if (!controller.signal.aborted) setGeocoder(null);
    });
    return () => controller.abort();
  }, []);
  const choose = (point: Origin) => { onSelect(point); onClose(); };
  function search(event: FormEvent) {
    event.preventDefault();
    if (query.trim().length < 2) { setStatus("매장명이나 도로명을 2자 이상 입력해 주세요."); return; }
    const found = searchLocalAddresses(query, [...stores, ...places]);
    setLocalResults(found); setResults([]);
    setStatus(found.length ? "저장된 매장 위치예요." : placesLoading ? "주변 매장 자료를 불러오는 중이에요. 잠시 후 다시 검색해 주세요."
      : "저장된 위치가 없어요. 현재 위치나 지도에서 선택해 주세요.");
  }
  async function searchExternal() {
    if (!geocoder) return;
    if (query.trim().length < 3 || query.trim().length > 150) { setStatus("주소를 3~150자로 입력해 주세요."); return; }
    setBusy(true); setStatus(""); setResults([]); setLocalResults([]);
    try {
      const valid = await searchAddress(geocoder, query);
      if (!mounted.current) return;
      setResults(valid); if (!valid.length) setStatus("검색 결과가 없습니다. 도로명이나 지역명을 바꿔 보세요.");
    } catch (error) {
      if (mounted.current) setStatus(error instanceof Error && error.message === "rate" ? "잠시 후 다시 검색해 주세요."
        : "주소 검색에 연결하지 못했습니다. 아래 기준 위치를 사용할 수 있습니다.");
    } finally { if (mounted.current) setBusy(false); }
  }
  async function gps() {
    setBusy(true); setStatus("브라우저의 위치 권한을 확인해 주세요.");
    const result = await requestDeviceLocation();
    if (!mounted.current) return;
    setBusy(false);
    if (result.ok) choose({ ...result.point, label: "현재 위치", source: "gps" });
    else setStatus("위치를 확인하지 못했습니다. " + locationFailureMessage(result.reason));
  }
  return <Modal title={kind === "destination" ? "도착지 설정" : "기준 위치 설정"} onClose={onClose}>
    <p className="modal-description">{kind === "destination" ? "경유 경로의 도착지를 선택하세요." : "주변 매장을 찾을 출발 위치를 선택하세요."}
      {" "}지도를 열면 지도 제공자에게 표시 지역이 전달돼요.</p>
    <button className="secondary-button full" onClick={gps} disabled={busy}><Icon name="locate"/> 현재 위치 사용</button>
    <button type="button" className="secondary-button full location-map-toggle" aria-expanded={showMap} onClick={() => setShowMap(v => !v)}>
      <Icon name="map"/> {showMap ? "지도 닫기" : "지도에서 위치 선택"}</button>
    {showMap && <LocationMapPicker initial={initial} onSelect={point => choose({ ...point, label: "지도에서 선택한 위치", source: "manual" })}/>}
    <form onSubmit={search} className="address-form">
      <label htmlFor="address-search">주소 검색</label>
      <div className="input-row"><input id="address-search" value={query} onChange={e => {
        setQuery(e.target.value); setResults([]); setLocalResults([]); setStatus("");
      }} maxLength={150} disabled={busy}
        placeholder="도로명 또는 매장명" autoComplete="off"/><button className="primary-button" disabled={busy}>검색</button></div>
      <p className="field-help">저장된 매장명과 도로명을 이 기기에서 찾아요.</p>
      {geocoder && <><button type="button" className="secondary-button full" disabled={busy || query.trim().length < 3}
        onClick={() => void searchExternal()}>외부 주소 검색</button><p className="field-help">외부 검색을 누르면 주소를 {geocoder.provider}에 보냅니다. 동·호수 등 개인 정보는 넣지 마세요.{" "}
        <a href={geocoder.privacyUrl} target="_blank" rel="noreferrer">개인정보 안내</a>{" · "}
        <a href={geocoder.policyUrl} target="_blank" rel="noreferrer">이용 정책</a></p></>}
    </form>
    {status && <p className="inline-status" role="status">{status}</p>}
    {!!localResults.length && <div className="location-results">{localResults.map(store =>
      <button key={store.id} onClick={() => choose({ lat: store.lat, lng: store.lng, label: store.name + " 매장 위치", source: "manual" })}>
        <Icon name="pin" size={18}/><span>{store.name} · {store.address}</span>
      </button>)}</div>}
    {!!results.length && <div className="location-results">{results.map((r, i) =>
      <button key={i} onClick={() => choose({ lat: Number(r.lat), lng: Number(r.lon), label: r.display_name.split(",").slice(0, 3).join(", "), source: "manual" })}>
        <Icon name="pin" size={18}/><span>{r.display_name}</span>
      </button>)}</div>}
    <div className="modal-divider"/>
    <h3 className="small-title">등록된 매장 위치</h3>
    <div className="preset-list">{stores.map(store => <button key={store.id}
      onClick={() => choose({ lat: store.lat, lng: store.lng, label: store.shortName + " 매장 위치", source: "manual" })}>
        <Icon name="pin" size={18}/><span>{store.address}<small>{store.shortName} 매장 위치</small></span><Icon name="chevron" size={16}/>
    </button>)}</div>
  </Modal>;
}

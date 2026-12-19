import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Place, Store } from "../types";
import { locationFailureMessage, requestDeviceLocation, type Origin } from "../location";
import { parseGeocodingConfig, searchAddress, type AddressResult, type GeocodingConfig } from "../geocoding";
import { searchLocalAddresses, type LocalAddress } from "../local-address";
import { Modal } from "./Modal";
import { Icon } from "./Icons";

export function LocationModal({ stores, places, placesLoading, kind = "origin", onClose, onSelect, classroom }: {
  stores: Store[]; places: Place[]; placesLoading: boolean; kind?: "origin" | "destination"; onClose: () => void; onSelect: (origin: Origin) => void; classroom?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<AddressResult[]>([]);
  const [localResults, setLocalResults] = useState<LocalAddress[]>([]);
  const [geocoder, setGeocoder] = useState<GeocodingConfig | null>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => {
    if (classroom) return;
    const controller = new AbortController();
    const url = new URL("data/geocoding.json", new URL(import.meta.env.BASE_URL, window.location.href));
    fetch(url, { signal: controller.signal, cache: "no-store" }).then(response => {
      if (!response.ok) throw new Error();
      return response.json() as Promise<unknown>;
    }).then(parseGeocodingConfig).then(setGeocoder).catch(() => {
      if (!controller.signal.aborted) setGeocoder(null);
    });
    return () => controller.abort();
  }, [classroom]);
  const choose = (point: Origin) => { onSelect(point); onClose(); };
  function search(event: FormEvent) {
    event.preventDefault();
    if (query.trim().length < 2) { setStatus("매장명이나 도로명을 2자 이상 입력해 주세요."); return; }
    const found = searchLocalAddresses(query, [...stores, ...places]);
    setLocalResults(found); setResults([]);
    setStatus(found.length ? "저장된 매장 위치예요." : placesLoading ? "주변 매장 자료를 불러오는 중이에요. 잠시 후 다시 검색해 주세요."
      : "저장된 매장 위치가 없어요. GPS나 아래 기준 위치를 사용할 수 있어요.");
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
    <p className="modal-description">{classroom ? "과제 체험에서는 가상 점포 위치를 도착지로 선택할 수 있어요."
      : <>{kind === "destination" ? "퇴근 후 집처럼 경유 경로의 도착지를 선택하세요." : "주변 매장을 찾을 출발 위치를 선택하세요."}
      {" "}지도 표시와 외부 길찾기에는 위치 주변 정보가 외부 서비스로 전달될 수 있어요.</>}</p>
    {!classroom && <button className="secondary-button full" onClick={gps} disabled={busy}><Icon name="locate"/> 현재 위치 사용</button>}
    <form onSubmit={search} className="address-form">
      <label htmlFor="address-search">주소 검색</label>
      <div className="input-row"><input id="address-search" value={query} onChange={e => {
        setQuery(e.target.value); setResults([]); setLocalResults([]); setStatus("");
      }} maxLength={150} disabled={busy}
        placeholder="예: 시흥시 은계중앙로" autoComplete="off"/><button className="primary-button" disabled={busy}>검색</button></div>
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
    <h3 className="small-title">{classroom ? "가상 점포 위치" : "조사 매장 위치로 시작"}</h3>
    <div className="preset-list">{stores.map(store => <button key={store.id}
      onClick={() => choose({ lat: store.lat, lng: store.lng, label: store.shortName + " 매장 위치", source: "manual" })}>
        <Icon name="pin" size={18}/><span>{store.address}<small>{store.shortName} 매장 위치</small></span><Icon name="chevron" size={16}/>
    </button>)}</div>
  </Modal>;
}

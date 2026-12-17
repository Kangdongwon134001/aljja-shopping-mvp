import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Store } from "../types";
import { locationFailureMessage, requestDeviceLocation, type Origin } from "../location";
import { Modal } from "./Modal";
import { Icon } from "./Icons";

type Result = { lat: string; lon: string; display_name: string };
export function LocationModal({ stores, kind = "origin", onClose, onSelect }: {
  stores: Store[]; kind?: "origin" | "destination"; onClose: () => void; onSelect: (origin: Origin) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const lastRequest = useRef(0);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const choose = (point: Origin) => { onSelect(point); onClose(); };
  async function search(event: FormEvent) {
    event.preventDefault();
    if (query.trim().length < 3) { setStatus("주소를 3자 이상 입력해 주세요."); return; }
    if (Date.now() - lastRequest.current < 1100) { setStatus("잠시 후 다시 검색해 주세요."); return; }
    lastRequest.current = Date.now(); setBusy(true); setStatus(""); setResults([]);
    try {
      const params = new URLSearchParams({ q: query.trim(), format: "jsonv2", countrycodes: "kr", limit: "5", "accept-language": "ko" });
      const response = await fetch("https://nominatim.openstreetmap.org/search?" + params, { signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw new Error();
      const data = await response.json() as Result[];
      const valid = data.filter(r => Number.isFinite(Number(r.lat)) && Number.isFinite(Number(r.lon)));
      setResults(valid); if (!valid.length) setStatus("검색 결과가 없습니다. 도로명이나 지역명을 바꿔 보세요.");
    } catch { setStatus("주소 검색에 연결하지 못했습니다. 아래 기준 위치를 사용할 수 있습니다."); }
    finally { setBusy(false); }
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
    <p className="modal-description">{kind === "destination" ? "퇴근 후 집처럼 경유 경로의 도착지를 선택하세요." : "주변 매장을 찾을 출발 위치를 선택하세요."} 위치는 이 화면에서만 사용합니다.</p>
    <button className="secondary-button full" onClick={gps} disabled={busy}><Icon name="locate"/> 현재 위치 사용</button>
    <form onSubmit={search} className="address-form">
      <label htmlFor="address-search">주소 검색</label>
      <div className="input-row"><input id="address-search" value={query} onChange={e => setQuery(e.target.value)}
        placeholder="예: 시흥시 은계중앙로 115" autoComplete="street-address"/><button className="primary-button" disabled={busy}>검색</button></div>
      <p className="field-help">검색 시 입력한 주소를 OpenStreetMap Nominatim에 보냅니다. 지도 표시에는 외부 지도 타일을 사용합니다.</p>
    </form>
    {status && <p className="inline-status" role="status">{status}</p>}
    {!!results.length && <div className="location-results">{results.map((r, i) =>
      <button key={i} onClick={() => choose({ lat: Number(r.lat), lng: Number(r.lon), label: r.display_name.split(",").slice(0, 3).join(", "), source: "manual" })}>
        <Icon name="pin" size={18}/><span>{r.display_name}</span>
      </button>)}</div>}
    <div className="modal-divider"/>
    <h3 className="small-title">조사 매장 위치로 시작</h3>
    <div className="preset-list">{stores.map(store => <button key={store.id}
      onClick={() => choose({ lat: store.lat, lng: store.lng, label: store.shortName + " 매장 위치", source: "manual" })}>
        <Icon name="pin" size={18}/><span>{store.address}<small>{store.shortName} 매장 위치</small></span><Icon name="chevron" size={16}/>
    </button>)}</div>
  </Modal>;
}

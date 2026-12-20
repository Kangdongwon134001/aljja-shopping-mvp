import { useState, type FormEvent } from "react";
import { LOCAL_CATEGORIES, makeLocalProduct, makeLocalStore } from "../local-catalog";
import { locationFailureMessage, requestDeviceLocation } from "../location";
import type { Point, Product, Store } from "../types";
import { Modal } from "./Modal";
import { LocationMapPicker } from "./LocationMapPicker";
import { Icon } from "./Icons";

export function LocalStoreModal({ origin, onSave, onClose }: { origin: Point; onSave: (store: Store) => void; onClose: () => void }) {
  const [name, setName] = useState(""), [address, setAddress] = useState("");
  const [point, setPoint] = useState<Point | null>(null);
  const [map, setMap] = useState(false), [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  async function locate() {
    setBusy(true); setMessage("");
    const result = await requestDeviceLocation();
    setBusy(false);
    if (result.ok) { setPoint(result.point); setMap(false); }
    else setMessage(locationFailureMessage(result.reason));
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!point) { setMessage("매장 위치를 먼저 선택해 주세요."); return; }
    try { onSave(makeLocalStore(name, address, point)); }
    catch (error) { setMessage(error instanceof Error ? error.message : "등록하지 못했어요."); }
  }
  return <Modal title="매장 직접 등록" onClose={onClose}>
    <p className="modal-description">실제 매장명과 주소를 입력하고 매장 위치를 선택해 주세요. 이 기기에만 저장돼요.</p>
    <form className="settings-form" onSubmit={submit}>
      <label htmlFor="local-store-name">매장명</label><input id="local-store-name" value={name} maxLength={80} required onChange={e => setName(e.target.value)}/>
      <label htmlFor="local-store-address">매장 주소</label><input id="local-store-address" value={address} maxLength={160} required onChange={e => setAddress(e.target.value)}/>
      <button type="button" className="secondary-button full" onClick={() => { setPoint(origin); setMap(false); }}>현재 장보기 위치 사용</button>
      <button type="button" className="secondary-button full" disabled={busy} onClick={() => void locate()}><Icon name="locate"/> 매장에서 GPS 확인</button>
      <button type="button" className="secondary-button full" aria-expanded={map} onClick={() => setMap(v => !v)}>지도에서 매장 위치 선택</button>
      {map && <><p className="field-help">지도를 열면 표시 지역이 지도 제공자에게 전달돼요.</p>
        <LocationMapPicker initial={origin} onSelect={value => { setPoint(value); setMap(false); }}/></>}
      {point && <p className="field-help" role="status">선택 위치 {point.lat.toFixed(6)}, {point.lng.toFixed(6)}</p>}
      {message && <p className="inline-status" role="alert">{message}</p>}
      <button className="primary-button full" type="submit" disabled={busy}>매장 저장</button>
    </form>
  </Modal>;
}

export function LocalProductModal({ onSave, onClose }: { onSave: (product: Product) => void; onClose: () => void }) {
  const [name, setName] = useState(""), [maker, setMaker] = useState(""), [category, setCategory] = useState("기타");
  const [message, setMessage] = useState("");
  function submit(event: FormEvent) {
    event.preventDefault();
    try { onSave(makeLocalProduct(name, maker, category)); }
    catch (error) { setMessage(error instanceof Error ? error.message : "등록하지 못했어요."); }
  }
  return <Modal title="상품 직접 등록" onClose={onClose}>
    <p className="modal-description">실제 상품명과 용량을 입력해 주세요. 가격은 매장에서 확인한 뒤 별도로 기록해요.</p>
    <form className="settings-form" onSubmit={submit}>
      <label htmlFor="local-product-name">상품명·용량</label><input id="local-product-name" value={name} maxLength={100} required onChange={e => setName(e.target.value)}/>
      <label htmlFor="local-product-maker">제조사</label><input id="local-product-maker" value={maker} maxLength={80} onChange={e => setMaker(e.target.value)}/>
      <label htmlFor="local-product-category">분류</label><select id="local-product-category" value={category} onChange={e => setCategory(e.target.value)}>
        {LOCAL_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select>
      {message && <p className="inline-status" role="alert">{message}</p>}
      <button className="primary-button full" type="submit">등록하고 장바구니에 담기</button>
    </form>
  </Modal>;
}

export function LocalDataManager({ stores, products, onDelete, onClose }: {
  stores: Store[]; products: Product[]; onDelete: (kind: "store" | "product", id: string) => void; onClose: () => void;
}) {
  const [pending, setPending] = useState<{ kind: "store" | "product"; id: string; name: string } | null>(null);
  return <Modal title="직접 등록 자료 관리" onClose={onClose}>
    <p className="modal-description">이 기기에 직접 등록한 매장과 상품을 관리해요.</p>
    <h3 className="small-title">매장</h3>
    {stores.length ? <div className="preset-list">{stores.map(s => <button key={s.id} onClick={() => setPending({ kind: "store", id: s.id, name: s.name })}>
      <span>{s.name}<small>{s.address}</small></span> 삭제</button>)}</div> : <p className="field-help">등록한 매장이 없어요.</p>}
    <h3 className="small-title">상품</h3>
    {products.length ? <div className="preset-list">{products.map(p => <button key={p.id} onClick={() => setPending({ kind: "product", id: p.id, name: p.name })}>
      <span>{p.name}</span> 삭제</button>)}</div> : <p className="field-help">등록한 상품이 없어요.</p>}
    {pending && <div className="inline-status" role="alert">
      <p>{pending.name}의 등록 자료와 관련 확인 기록을 지울까요? 상품은 장바구니와 저장 목록에서도 지워져요.</p>
      <div className="modal-actions"><button className="secondary-button" onClick={() => setPending(null)}>취소</button>
        <button className="primary-button" onClick={() => { onDelete(pending.kind, pending.id); setPending(null); }}>삭제 확인</button></div>
    </div>}
  </Modal>;
}

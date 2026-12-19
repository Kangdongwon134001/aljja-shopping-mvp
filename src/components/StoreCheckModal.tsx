import { useState, type FormEvent } from "react";
import type { CartItem, Product } from "../types";
import type { Availability, HoursCheck, ItemCheck, StoreCheck } from "../local-checks";
import { Modal } from "./Modal";

export function StoreCheckModal({ name, items, products, check, initialProductId, onSave, onRemove, onClose }: {
  name: string; items: CartItem[]; products: Map<string, Product>; check?: StoreCheck; initialProductId?: string;
  onSave: (productId: string, item: ItemCheck, hours: HoursCheck | null) => boolean;
  onRemove: () => void; onClose: () => void;
}) {
  const [productId, setProductId] = useState(items.some(i => i.productId === initialProductId) ? initialProductId! : items[0]?.productId ?? "");
  const previous = check?.items[productId];
  const [price, setPrice] = useState("");
  const [availability, setAvailability] = useState<Availability>("unknown");
  const [checkHours, setCheckHours] = useState(false);
  const [allDay, setAllDay] = useState(check?.hours?.allDay ?? false);
  const [opens, setOpens] = useState(check?.hours?.opens ?? "");
  const [closes, setCloses] = useState(check?.hours?.closes ?? "");
  const [message, setMessage] = useState("");
  function select(id: string) {
    setProductId(id); setPrice(""); setAvailability("unknown"); setMessage("");
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    const amount = price.trim() ? Number(price) : null;
    if (availability !== "out" && (amount === null || !Number.isSafeInteger(amount) || amount < 1 || amount > 100000000)) {
      setMessage("확인한 판매가를 원 단위로 입력해 주세요."); return;
    }
    if (checkHours && !allDay && (!opens || !closes || opens === closes)) {
      setMessage("확인한 영업 시작·종료 시간을 입력해 주세요."); return;
    }
    const now = Date.now();
    const hours = checkHours ? { opens, closes, allDay, checkedAt: now } : check?.hours ?? null;
    if (!onSave(productId, { price: availability === "out" ? null : amount, availability, checkedAt: now }, hours)) {
      setMessage("저장 가능한 매장 20곳을 넘었습니다. 기존 확인 기록을 지워 주세요."); return;
    }
    setPrice(""); setAvailability("unknown"); setCheckHours(false);
    setMessage("직접 확인한 정보를 이 기기에 저장했습니다.");
  }
  return <Modal title="매장 정보 직접 확인" onClose={onClose}>
    <p className="modal-description"><strong>{name}</strong><br/>방문 또는 전화로 방금 확인한 정보만 입력해 주세요. 이 기기에서 가격은 최대 24시간, 재고 확인은 15분 동안 반영해요.<br/>
      회원가·묶음가는 현재 비교에 반영할 수 없어요. 조건 없는 단품 가격을 입력해 주세요.</p>
    {!items.length ? <p className="inline-status">장바구니에 상품을 먼저 담아 주세요.</p> : <form className="settings-form" onSubmit={submit}>
      <label htmlFor="checked-product">확인한 상품</label>
      <select id="checked-product" value={productId} onChange={e => select(e.target.value)}>
        {items.map(item => <option value={item.productId} key={item.productId}>{products.get(item.productId)?.name}</option>)}
      </select>
      {previous && <p className="field-help">이전 기록 · {new Date(previous.checkedAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}
        {" · "}{previous.price === null ? "가격 미확인" : previous.price.toLocaleString("ko-KR") + "원"}
        {" · "}{previous.availability === "available" ? "재고 있음" : previous.availability === "out" ? "품절" : "재고 미확인"}<br/>
        다시 확인한 값만 아래에 입력해 주세요.</p>}
      <label htmlFor="checked-stock">재고 상태</label>
      <select id="checked-stock" value={availability} onChange={e => { setAvailability(e.target.value as Availability); setMessage(""); }}>
        <option value="unknown">재고 미확인</option><option value="available">재고 있음 확인</option><option value="out">품절 확인</option>
      </select>
      {availability !== "out" && <><label htmlFor="checked-price">확인한 판매가</label>
        <div className="unit-input"><input id="checked-price" type="number" min="1" max="100000000" step="1" value={price}
          onChange={e => { setPrice(e.target.value); setMessage(""); }} placeholder="원" required/><span>원</span></div></>}
      <label className="check-option"><input type="checkbox" checked={checkHours} onChange={e => setCheckHours(e.target.checked)}/> 영업시간도 지금 확인했어요</label>
      {checkHours && <><label className="check-option"><input type="checkbox" checked={allDay} onChange={e => setAllDay(e.target.checked)}/> 24시간 영업</label>
        {!allDay && <div className="hours-inputs"><label>시작<input type="time" value={opens} onChange={e => setOpens(e.target.value)} required/></label>
          <label>종료<input type="time" value={closes} onChange={e => setCloses(e.target.value)} required/></label></div>}</>}
      <button className="primary-button full" type="submit">확인 정보 저장</button>
    </form>}
    {message && <p className="inline-status" role="status">{message}</p>}
    {check && <button className="text-button check-remove" onClick={() => { onRemove(); onClose(); }}>이 매장의 확인 기록 지우기</button>}
  </Modal>;
}

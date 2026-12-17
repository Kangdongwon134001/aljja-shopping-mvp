import { useState, type FormEvent } from "react";
import type { CartItem, SavedList } from "../types";
import { Modal } from "./Modal";
import { Icon } from "./Icons";
export function SavedModal({ items, lists, onChange, onLoad, onClose }: {
  items: CartItem[]; lists: SavedList[]; onChange: (lists: SavedList[]) => void;
  onLoad: (items: CartItem[]) => void; onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  function save(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || !items.length || lists.length >= 20) return;
    onChange([{ id: crypto.randomUUID(), name: name.trim().slice(0, 40), items: items.map(i => ({ ...i })),
      savedAt: new Date().toISOString() }, ...lists]);
    setName(""); setMessage("현재 장바구니를 저장했습니다.");
  }
  return <Modal title="저장 목록" onClose={onClose}>
    <p className="modal-description">자주 사는 상품을 이 기기에 저장해 다시 불러올 수 있습니다.</p>
    <form className="address-form" onSubmit={save}>
      <label htmlFor="list-name">현재 장바구니 저장</label>
      <div className="input-row"><input id="list-name" value={name} maxLength={40} onChange={e => setName(e.target.value)} placeholder="목록 이름"/>
        <button className="primary-button" disabled={!name.trim() || !items.length || lists.length >= 20}>저장</button></div>
    </form>
    {message && <p className="inline-status" role="status">{message}</p>}
    <div className="modal-divider"/>
    {lists.length ? <div className="preset-list">{lists.map(list => <div className="saved-row" key={list.id}>
      <button onClick={() => { onLoad(list.items); onClose(); }}><Icon name="bookmark" size={18}/><span>{list.name}<small>{list.items.length}개 상품 · 불러오기</small></span></button>
      <button className="icon-button" aria-label={list.name + " 삭제"} onClick={() => onChange(lists.filter(l => l.id !== list.id))}><Icon name="trash" size={18}/></button>
    </div>)}</div> : <p className="field-help">저장한 목록이 없습니다.</p>}
  </Modal>;
}


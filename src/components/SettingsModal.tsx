import { useState, type FormEvent } from "react";
import type { TravelSettings } from "../types";
import { Modal } from "./Modal";
import { Icon } from "./Icons";
export type FuelInfo = { priceKRWPerLiter: number; region: string; fuel: string; checkedAt: string; source: string };
export function SettingsModal({ settings, fuel, onSave, onClose }: {
  settings: TravelSettings; fuel: FuelInfo | null; onSave: (s: TravelSettings) => void; onClose: () => void;
}) {
  const [draft, setDraft] = useState(settings);
  const [error, setError] = useState("");
  function submit(e: FormEvent) {
    e.preventDefault();
    if (draft.mode === "car" && (!(draft.fuelPrice > 0) || draft.fuelPrice > 10000 || !(draft.efficiency > 0) || draft.efficiency > 100)) {
      setError("유가와 연비를 올바르게 입력해 주세요."); return;
    }
    onSave(draft); onClose();
  }
  return <Modal title="이동 설정" onClose={onClose}>
    <form onSubmit={submit} className="settings-form">
      <label>이동수단</label>
      <div className="choice-row">
        <button type="button" className={draft.mode === "car" ? "choice active" : "choice"} onClick={() => setDraft({ ...draft, mode: "car" })}><Icon name="car"/> 자동차</button>
        <button type="button" className={draft.mode === "foot" ? "choice active" : "choice"} onClick={() => setDraft({ ...draft, mode: "foot" })}><Icon name="walk"/> 도보</button>
      </div>
      {draft.mode === "car" && <>
        <label htmlFor="fuel-price">휘발유 가격</label>
        <div className="unit-input"><input id="fuel-price" type="number" min="1" max="10000" step="any" value={draft.fuelPrice || ""} onChange={e => setDraft({ ...draft, fuelPrice: Number(e.target.value), fuelSource: "custom" })}/><span>원/L</span></div>
        {fuel && <p className="field-help"><a href={fuel.source} target="_blank" rel="noreferrer">오피넷</a> {fuel.region} 평균 · 조회 {fuel.checkedAt.slice(0, 10)}
          <button type="button" className="text-button" onClick={() => setDraft({ ...draft, fuelPrice: fuel.priceKRWPerLiter, fuelSource: "regional" })}> 적용</button></p>}
        <label htmlFor="efficiency">차량 연비</label>
        <div className="unit-input"><input id="efficiency" type="number" min="0.1" max="100" step="any" value={draft.efficiency || ""} onChange={e => setDraft({ ...draft, efficiency: Number(e.target.value) })}/><span>km/L</span></div>
        <p className="field-help">초기 연비는 12 km/L로 가정했습니다. 실제 차량 연비로 바꿔 주세요.</p>
      </>}
      <p className="field-help">도로망 거리로 추정하며 교통 상황, 회전 제한, 주차비와 통행료는 반영하지 않습니다.</p>
      {error && <p className="inline-status" role="alert">{error}</p>}
      <button className="primary-button full" type="submit">설정 저장</button>
    </form>
  </Modal>;
}

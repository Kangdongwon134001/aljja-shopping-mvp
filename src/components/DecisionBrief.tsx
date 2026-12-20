import { costDecision, purchaseChecks, travelBudgetDistance } from "../decision-brief";
import { money, type PurchaseComparison } from "../domain";
import type { Catalog, Plan, TravelSettings } from "../types";

function signedMoney(value: number) {
  return value === 0 ? money(0) : (value > 0 ? "+" : "−") + money(Math.abs(value));
}

export function DecisionBrief({ comparison, plan, catalog, settings, now, classroom, onCheck, onAlternative }: {
  comparison: PurchaseComparison; plan: Plan | null; catalog: Catalog; settings: TravelSettings; now: number;
  classroom: boolean; onCheck: (storeId: string, storeName: string, productId: string) => void;
  onAlternative: (productId: string, storeId: string) => void;
}) {
  const decision = costDecision(comparison);
  const budgetKm = decision ? travelBudgetDistance(decision, settings) : null;
  const checks = plan ? purchaseChecks(plan, catalog, now) : [];
  const unknown = checks.filter(c => c.stock === "unknown").length;
  const historical = checks.filter(c => c.historical).length;
  const simulated = checks.filter(c => c.stock === "simulation").length;
  const confirmed = checks.filter(c => c.stock === "confirmed").length;
  if (!decision && !checks.length) return null;
  return <section className="decision-brief" aria-label="구매 판단 근거">
    {decision && <div className="decision-cost">
      <div className="decision-heading"><strong>나눠 사기 손익</strong><span>한 곳 구매 대비</span></div>
      <dl>
        <div><dt>상품값 절감</dt><dd>{signedMoney(decision.goodsSaving)}</dd></div>
        <div><dt>이동비 영향</dt><dd>{signedMoney(-decision.extraTravelCost)}</dd></div>
        {decision.extraStopCost !== 0 && <div><dt>추가 방문 시간값 영향</dt><dd>{signedMoney(-decision.extraStopCost)}</dd></div>}
        <div className="decision-net"><dt>한 곳 대비 절감액</dt><dd>{signedMoney(decision.netSaving)}</dd></div>
      </dl>
      <p>{decision.netSaving > 0 ? `이 조건에서는 나눠 사기가 ${money(decision.netSaving)} 적게 들어요.` : decision.netSaving === 0
        ? "비용이 같으면 한 곳 방문을 추천해요." : `이 조건에서는 한 곳 구매가 ${money(-decision.netSaving)} 적게 들어요.`}
        {budgetKm !== null && <> 추가 이동이 한 곳 구매보다 약 {budgetKm.toFixed(1)} km 미만일 때 나눠 사기가 유리해요. 유가·연비 기준이에요.</>}</p>
    </div>}
    {!!checks.length && <details className="decision-checks">
      <summary><span><strong>출발 전 확인표</strong><small>{classroom ? `모의 재고 ${simulated}개` : `재고 확인 ${confirmed}개 · 미확인 ${unknown}개`}
        {historical > 0 && ` · 지난 가격 ${historical}개`}</small></span><span className="decision-expand"><span>펼치기</span><span>접기</span></span></summary>
      <p>{classroom ? "가상 점포와 모의 재고로 구성된 계획이에요." : "가격과 재고의 확인 시점이 달라질 수 있어요. 미확인 상품은 방문 전에 확인해 주세요."}</p>
      <ul>{[...checks].sort((a, b) => Number(b.stock === "unknown" || b.historical) - Number(a.stock === "unknown" || a.historical)).map(c =>
        <li key={c.storeId + "|" + c.productId}>
          <div><strong>{c.productName} × {c.quantity}</strong><small>{c.storeName} · {c.stock === "simulation" ? "모의 재고" : c.stock === "confirmed" ? "재고 확인" : "재고 미확인"}
            {c.historical ? " · 지난 가격" : ""}{c.priceDate && ` · 가격 ${c.priceDate.slice(0, 10).replaceAll("-", ".")}`}</small></div>
          <div className="decision-actions">
            {!classroom && (c.stock === "unknown" || c.historical) && <button onClick={() => onCheck(c.storeId, c.storeName, c.productId)}>확인 기록</button>}
            <button onClick={() => onAlternative(c.productId, c.storeId)}>대안 찾기</button>
          </div>
        </li>)}</ul>
    </details>}
  </section>;
}

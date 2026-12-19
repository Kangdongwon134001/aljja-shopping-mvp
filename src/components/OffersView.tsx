import type { ReactNode } from "react";
import { activeOffers, offerSource } from "../offers";
import { money } from "../domain";
import { Icon } from "./Icons";

export type OfferBranch = { id: string; name: string; address: string; distance: number; asOf: string };

const labelDate = (date: string) => date.slice(5).replace("-", ".");

export function OffersView({ now, branches, originLabel, locationFeedback, onShowStore, onChangeLocation, onLocate }: {
  now: number; branches: OfferBranch[]; originLabel: string; onShowStore: (branch: OfferBranch) => void;
  onChangeLocation: () => void; onLocate: () => void; locationFeedback: ReactNode;
}) {
  const current = activeOffers(now);
  return <section className="offers-view" aria-label="공식 전단 행사">
    <div className="offers-intro">
      <div className="offers-intro-icon"><Icon name="list" size={23}/></div>
      <div><h2>이마트 에브리데이 전단</h2>
        <p>공식 전단에서 확인한 행사예요. 점포별 적용 여부와 재고는 방문 전에 확인해 주세요.</p></div>
      <a className="offers-source" href={offerSource.url} target="_blank" rel="noreferrer">공식 전단 보기 <Icon name="external" size={16}/></a>
    </div>
    {current.length ? <div className="offer-grid">
      {current.map(offer => <article className="offer-card" key={offer.id}>
        <span className="offer-period">{labelDate(offer.from)} ~ {labelDate(offer.through)}</span>
        <h3>{offer.name}</h3>
        <strong className="offer-price">{money(offer.price)}</strong><span className="offer-price-label">전단 표시가</span>
        <p>{offer.condition}</p>
      </article>)}
    </div> : <div className="offers-empty" role="status">현재 기간에 해당하는 확인된 전단 행사가 없어요. 공식 전단에서 새 행사를 확인해 주세요.</div>}
    <p className="offers-verified">전단 확인일 {offerSource.checked} · 행사 가격은 장바구니 합계에 반영하지 않아요.</p>
    <section className="offer-branches" aria-labelledby="offer-branches-title">
      <h2 id="offer-branches-title">기준 위치 주변 매장</h2>
      <p>위치 자료에서 찾은 이마트 에브리데이 매장이에요. 행사 적용 점포와 영업 여부는 미확인이에요.</p>
      <div className="offer-location"><Icon name="pin" size={18}/><strong>{originLabel}</strong>
        <button onClick={onChangeLocation}>위치 변경</button><button onClick={onLocate}>내 위치</button></div>
      {locationFeedback}
      {branches.length ? <div className="offer-branch-list">{branches.slice(0, 3).map(branch =>
        <button className="offer-branch" key={branch.id} onClick={() => onShowStore(branch)}>
          <Icon name="pin" size={20}/><span><strong>{branch.name}</strong><small>{branch.address}</small>
            <small>위치 자료 {branch.asOf}</small></span><span className="offer-distance">{branch.distance.toFixed(1)} km</span>
          <Icon name="arrow" size={17}/>
        </button>)}</div> : <p className="offers-empty">선택한 범위에서 해당 브랜드의 위치 자료를 찾지 못했어요.</p>}
    </section>
  </section>;
}

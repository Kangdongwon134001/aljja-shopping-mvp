import { photoCredits, photoUrl, type ProductVisual } from "../product-visuals";
import { Modal } from "./Modal";

export function PhotoCredits({ onClose }: { onClose: () => void }) {
  return <Modal title="사진 출처와 이용조건" onClose={onClose}>
    <p className="modal-description">포장 참고 사진은 조사 상품과 포장 수량이 다를 수 있습니다. 대표 사진은 상품 종류의 예시입니다. 사진은 크기와 형식을 조정했으며 일부는 배경을 제거했습니다.</p>
    <p className="modal-description">‘AI 포장 예시’는 상품 유형을 알아보기 쉽게 만든 생성 이미지입니다. 실제 브랜드의 포장, 용량, 구성과 다를 수 있습니다.</p>
    <div className="photo-credit-list">{Object.entries(photoCredits).map(([key, credit]) => <div className="photo-credit" key={key}>
      <img src={photoUrl(key as ProductVisual["key"])} alt="" loading="lazy"/>
      <div><strong>{credit.title}</strong><small>촬영·제공 {credit.author || "원본 페이지 참고"}</small>
        <a href={credit.source} target="_blank" rel="noreferrer">원본 사진</a>{" · "}
        {credit.licenseUrl ? <a href={credit.licenseUrl} target="_blank" rel="noreferrer">{credit.license}</a> : credit.license}</div>
    </div>)}</div>
  </Modal>;
}

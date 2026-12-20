# 알짜

알고 하는 진짜들의 모임

시흥 지역 점포의 가격·재고 자료와 장보기 이동비를 연결하는 웹 시제품이다. 한 곳 구매와 나눠 사기의 손익, 출발 전 확인할 상품을 보여 준다. 점포 자료 등록은 로컬 파일럿 서버와 연결할 수 있다.

세계 유사 서비스의 [조사 방법](docs/research/global-research-method.md), [비교 결과와 검증 과제](docs/research/global-competitor-review.md), [검색 요약](docs/research/global-search-summary.json)을 공개한다.
[사업 선택과 운영 설계](docs/research/completion-decision.md), [매장 자료 등록과 연결](docs/research/partner-feed-pilot.md)에 구현 범위와 수익 가정을 정리했다.

## 실행

Node.js 24와 Python 3.12를 권장한다.

```sh
npm ci
npm run dev
```

표시된 로컬 주소를 연다. 첫 화면에서 상품을 담거나 예시 목록으로 체험한 뒤 비교 결과를 연다. 위치 변경과 경로 설정은 위치 영역에서 할 수 있다.

‘상품 고르기’의 ‘전체 카테고리’를 열면 왼쪽에서 큰 분류를 고르고 오른쪽에서 세부 유형을 선택할 수 있다. PC에서는 분류에 마우스를 올려 하위 유형을 미리 보고, 모바일에서는 분류를 눌러 확인한다. 상품과 수량을 고른 뒤 ‘다음 유형’으로 이동하거나 필요 없는 유형은 건너뛴다. 기본 추천 유형 외 상품은 ‘전체’나 분류, 검색에서 찾을 수 있다. 이전 유형으로 돌아가도 담은 수량은 유지된다. 유형 분류는 `src/product-types.ts`에 있으며 미분류 상품은 이름별로 구분한다.

비교 결과의 ‘나눠 사기 손익’은 상품값, 이동비, 방문 시간값의 차이를 보여 준다. ‘출발 전 확인표’에서 재고와 가격 시점을 살피고 대안을 찾는다. 하단 ‘매장 자료 등록 체험’은 공개 화면에서 가상 자료로 등록 흐름을 시험한다. 허가된 실제 자료 등록과 조회는 로컬 서버 설정이 필요하다.

장바구니의 ‘다른 매장·대체 찾기’에서 같은 상품과 비슷한 상품을 찾을 수 있다. 선택한 매장의 품절을 직접 확인해 저장하면 검색창이 열린다. 검색 범위는 1, 3, 5, 10, 20, 30km로 넓어진다. 거리는 직선 기준이다. 과거 조사 기록은 현재 가격이나 재고로 사용하지 않고 문의할 매장 후보로만 표시한다. 주문처 검색은 외부 검색으로 연결되며 주문·배송 가능 여부는 해당 매장에서 확인해야 한다.

홈의 도로망 미리보기는 저장된 OpenStreetMap 기반 도로망을 약 20m 단위로 일반화한 자료다. 현재 화면에 필요한 지도 조각만 불러오며 전체 매장 목록은 지도·위치 검색 등에서 불러온다. 매장 표시는 위치 참고용이며 가격·재고의 실시간 확인을 의미하지 않는다. 원본 도로망이 갱신되면 `python scripts/build_map_overview.py`로 미리보기와 조각을 다시 생성한다.

## 검증

```sh
npm run check
npm test
python scripts/validate_data.py
npm run build
```

브라우저 테스트는 Playwright용 Chromium을 설치한 뒤 `npm run e2e`로 실행한다. Windows의 설치된 Chrome을 사용할 때는 `PLAYWRIGHT_CHROME=1` 환경 변수를 설정한다.

`npm run e2e:offline`은 배포 빌드를 만들고 오프라인 저장과 재실행을 시험한다. Python이 필요하다. `python scripts/audit_release_assets.py`로 빌드에 선언된 필수·선택 자산의 크기를 확인할 수 있다.

초기 화면의 요청 크기는 빌드 후 `npm run preview`를 실행하고 `node scripts/measure-initial-load.mjs`로 측정한다. 이 시험은 서비스 워커 설치와 외부 요청을 제외한다.

## 자료와 범위

- 가격은 한국소비자원 참가격 공개 자료를 사용한다. 현재 판매가와 재고는 매장에서 확인해야 한다.
- 조사일이 14일 넘은 가격은 기본 비교에서 제외한다. 필요하면 ‘지난 조사 가격 포함’을 선택해 참고용으로 비교할 수 있다.
- ‘전단 행사’에서 이마트 에브리데이 공식 전단의 확인된 품목과 기간을 볼 수 있다. 행사 가격은 점포별 적용 여부가 확인되지 않아 합계에 넣지 않는다.
- 위치만 확인된 매장은 가격 계산에 넣지 않는다. 직접 확인한 가격·재고는 해당 기기에만 저장되며 24시간 뒤 비교에서 제외된다.
- 이동비는 저장된 도로망과 연비, 유가를 바탕으로 추정한다. 실시간 교통, 주차비, 통행료는 포함하지 않는다.
- 이동 설정에서 추가 매장 방문 시간을 선택적으로 환산할 수 있다. 실제 결제 금액과 분리해 표시한다.
- 기본 주소 검색은 기기 내 매장 자료를 사용한다. 외부 주소 조회와 지도 타일 제공자는 각각 `public/data/geocoding.json`, `public/data/map-tiles.json`에서 설정한다.
- 위치와 주소, 지도 서비스의 이용 조건은 [이전 기술 문서](docs/previous-version-readme.md)의 개인정보와 자료 출처 설명을 참고한다.
- 이미지 출처와 이용조건은 상품 선택창에서 확인할 수 있다.
- 포장 참고 사진은 기존 사진을 우선 사용한다. 사진이 없는 상품에는 상품 유형과 일부 구성에 맞춘 ‘AI 포장 예시’를 표시한다. 생성 이미지는 실제 브랜드 포장이나 판매 용량을 보여 주는 사진이 아니다.

## 포장 예시 이미지

생성 원본은 `resources/packaging-sheets/`에, 화면용 WebP는 `public/generated-packaging/`에 있다. 상품 유형과 이미지 연결은 `src/data/generated-packaging.json`, 이름에 따른 구성 선택은 `src/generated-packaging.ts`에서 관리한다. 현재 카탈로그의 모든 상품 유형에 예시를 연결했다.

원본 시트를 교체한 뒤 WebP를 다시 만들려면 Google WebP 도구의 `cwebp`를 PATH에 설치하고 다음 명령을 실행한다.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/build-generated-packaging.ps1
```

## 설계와 검증

[제품 설계 및 유사 서비스 조사](docs/product-design.md)에서 문제 정의, 경쟁 서비스의 공개 정보, 검증 계획을 확인할 수 있다. 현재 공개 가격은 최신 판매가를 보장하지 않으며 실제 제휴 계약과 수익은 검증되지 않았다.

[화면과 데이터 연결](docs/user-flow-and-data.md)에 상품 선택, 매장 확인, 비용 비교와 가격·재고 기준을 정리했다.

[당근의 동네 탐색 방식과 알짜 적용](docs/karrot-patterns.md)에서 공개된 이용 흐름과 구현 범위를 확인할 수 있다.

[가격 자료 점검](docs/price-data-audit.md)에서 조사일, 전단 검증 방법, 운영에 필요한 추가 확인 사항을 정리했다.

[현장 조사와 확대 계획](docs/research/field-price-validation.md)에 개인 조사 절차와 비용 가정, 매장 연동 방안을 정리했다. 빈 조사표와 집계 도구는 `docs/research/pilot-observations.csv`, `scripts/analyze_pilot.py`에 있다.

[단계별 검증 결과](docs/research/validation-to-scale.md)에 공개 자료 분석, 모의 부하 시험, 수익성 가정과 보류 항목을 정리했다. [매장 자료 파일럿](docs/research/partner-feed-pilot.md)은 허가된 CSV를 로컬에서 연결하는 방법을 설명한다. 실제 매장 계약과 실시간 재고 연동은 아직 확보하지 않았다.

[제품 완성도 재검토](docs/research/product-completeness-review.md)에 추천 조건, 데이터 신뢰도, 비용 가정, 지도 정책과 다음 검증 기준을 정리했다.

[손익 개선 조사](docs/research/positive-margin-review.md)에 점포 유료 기능의 조건부 손익, 공개 요금 자료, 민감도와 검증 순서를 정리했다. [계산 코드](docs/research/profitability_model.py)는 Python으로 실행할 수 있다.

[웹 전용 사업성 조사](docs/research/web-business-review.md)는 웹 광고·제휴·점포 구독·결제 중개와 운영비를 비교한다. [웹 손익 계산기](docs/research/web-economics.html)에서 가정을 바꾸고 CSV로 저장할 수 있다. 실측값과 계약 전 가정은 조사 문서에서 구분한다.

[추가 사업성 검증](docs/research/web-business-validation.md)은 시흥시 공식 세대 자료, 유입 목표와 공개 가격 API 점검을 정리한다. [웹 실측 장부](docs/research/web-pilot.html)는 월별 집계를 로컬에서 계산하고 JSON으로 저장한다. 인증키가 필요한 참가격 점검과 현장 검증 절차도 문서에 있다.

[유사 서비스 심층 비교](docs/research/competitor-review.md)에 실제 웹 화면 확인 결과와 알짜의 검증 과제를 정리했다. [131개 공개 설명 비교표](docs/research/competitor-catalog.md)는 기능별로 분류했으며 판매자 표기와 법인 수를 구분한다.

# 과제 체험

배포 화면에 `?mode=classroom`을 붙이면 가상 점포·가격·재고로 비교 기능을 바로 실행할 수 있다. 체험 상황에서 나눠 사기, 한 곳 구매, 품절 대안을 바꿔 확인한다. 모의 장바구니는 일반 화면과 별도로 저장된다.

- [과제 체험과 사업 모델](docs/research/classroom-model.md)
- [웹 손익 계산기](docs/research/web-economics.html?scenario=stores)

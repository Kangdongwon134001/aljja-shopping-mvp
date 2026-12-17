# 모듈 구조

## 데이터 흐름

참가격 공개 CSV → scripts/refresh_prices.py → public/data/catalog.json → 앱 검색·장바구니 → 구매 계획

상가정보 ZIP → scripts/build_places.py → public/data/places.json → 위치만 확인된 주변 매장

OpenStreetMap PBF → scripts/build_road_graph.py → public/data/roads.json → Web Worker → 매장 사이 왕복 거리

오피넷 시도 평균 API → scripts/refresh_fuel.py → public/data/fuel.json → 이동비 설정

## 역할

- src/search.ts는 정규화, 단어 검색, Fuse 유사 검색을 처리한다.
- src/domain.ts는 반경 필터, 가격 확인, 조합 탐색과 비용 계산을 담당한다.
- src/location.ts와 src/useOriginLocation.ts는 기기 위치 요청과 실패 안내를 처리한다. 모바일은 시작 시 위치를 요청하고, 직접 고른 위치는 늦게 도착한 GPS 응답으로 덮어쓰지 않는다. GPS를 사용 중인 모바일이 5분 이상 지난 뒤 화면으로 돌아오면 위치를 갱신한다.
- src/road-worker.ts는 도로 그래프에서 방향을 고려한 최단거리를 계산한다.
- src/App.tsx는 위치, 장바구니, 매장 선택과 구매 계획을 연결한다.
- src/components는 지도, 상품 선택, 위치·이동 설정·저장 목록 대화상자를 제공한다. ProductPicker는 검색과 분류, 수량 선택 상태를 장바구니와 연결한다.
- src/storage.ts는 유효한 장바구니와 설정을 브라우저에 보관한다.
- vite.config.ts는 정적 빌드와 오프라인 캐시용 서비스 워커를 만든다.

## 계산 범위

가격이 연결된 후보 중 최대 3개 매장 조합을 탐색한다. 각 조합에서 비교 가능한 최저가를 품목별로 배정하고 방문 순서를 비교한다. 위치만 확인된 매장은 지도와 목록에 표시하며 조합 탐색에서 제외한다. 출발지로 돌아오는 도로망 거리와 연비·유가로 이동비를 구한다. 한 곳에서 구매할 수 있으면 이동비를 포함한 총비용이 더 낮은 경우에만 나눠 사기를 추천한다. 경로가 빠진 후보는 총비용 비교에서 제외하고, 한 곳 구매의 이동비가 미확인이면 한 곳을 우선 안내한다. 한 곳에서 모든 상품의 비교 가격이 확인되지 않으면 가능한 여러 매장 조합을 안내한다. 할인 조건과 재고는 자동으로 보장하지 않는다.


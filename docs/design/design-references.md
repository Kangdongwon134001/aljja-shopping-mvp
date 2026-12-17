# 디자인 레퍼런스

조사일은 2026년 12월 17일이다. 게임 화면은 공개 페이지의 제목·분류를 확인했다. 아래 적용 방식과 장단점은 알짜를 위한 설계 해석이다. 정지 화면만으로 원작의 실제 조작 동작을 검증할 수는 없다.

## 접근 범위

[Game UI Database](https://www.gameuidatabase.com/), [Mobbin](https://www.mobbin.com/), [Behance](https://www.behance.net/)는 조사 도구에서 접근이 제한되어 개별 화면을 근거로 사용하지 않았다. [Dribbble](https://dribbble.com/)은 탐색 페이지를 확인했지만 완성 앱의 동작 근거로 쓰지 않았다. [Interface In Game](https://interfaceingame.com/screenshots)의 공개 분류와 Apple HIG 문서를 대체 근거로 사용했다.

## 화면별 후보

각 행은 알짜에 참고할 세 자료다. 같은 자료가 여러 화면에 쓰일 때에도 적용할 정보와 한계를 구분했다.

| 화면 | 레퍼런스와 적용 판단 |
|---|---|
| 장바구니·수량 | [The Division 2 Inventory](https://interfaceingame.com/screenshots/tom-clancys-the-division-2-inventory/)의 목록과 선택 관계를 상품 행에 적용한다. 정보 밀도는 좋지만 게임 장식을 제외한다. [Call of Duty Custom loadout](https://interfaceingame.com/screenshots/call-of-duty-modern-warfare-custom-loadout/)의 선택 묶음은 저장 장바구니 개념에 참고한다. 슬롯 강제는 피한다. [Apple Lists and tables](https://developer.apple.com/design/human-interface-guidelines/lists-and-tables.md)의 편집 가능한 행은 수량 변경에 적합하다. 작은 화면에서 열 수를 줄인다. |
| 상품 검색·추가 | [Apple Search fields](https://developer.apple.com/design/human-interface-guidelines/search-fields.md)의 검색 범위·제안은 브랜드와 규격 필터에 적용한다. 빠르지만 과도한 제안은 피한다. [Toca Shop Item Detail](https://interfaceingame.com/screenshots/toca-life-world-shop-item-detail/)의 상세 화면 구분은 상품 확인 단계에 참고한다. 상세 이동이 잦아지면 피로하다. [Apple Searching](https://developer.apple.com/design/human-interface-guidelines/searching.md)의 단일 검색 진입점은 탐색을 단순화한다. 후보의 가격 근거는 별도로 표시한다. |
| 매장 지도 | [Meteorfall Dungeon map](https://interfaceingame.com/screenshots/meteorfall-krumits-tale-dungeon-map/)의 경로 탐색 분류를 방문 순서 표시의 참고로 쓴다. 게임 경로를 도로망으로 해석할 수 없다. [지도 화면 모음](https://interfaceingame.com/screenshots/?elements=map)의 Hollow Knight Map은 지도 중심 탐색에 참고한다. 작은 지명은 보강한다. [Apple Maps](https://developer.apple.com/design/human-interface-guidelines/maps.md)의 선택 표시·장소 패널은 마커와 목록을 연결한다. 패널이 지도를 가리지 않도록 한다. |
| 구매 전략 비교 | [The Division 2 Inventory](https://interfaceingame.com/screenshots/tom-clancys-the-division-2-inventory/)의 Stats 분류를 선택 항목과 수치의 관계에 참고한다. 게임 능력치 표현은 제외한다. [Overwatch Match top player](https://interfaceingame.com/screenshots/overwatch-match-top-player/)의 비교 결과 분류는 A·B·C 총액 정렬에 참고한다. 순위만 보여주면 근거가 사라진다. [Apple Lists and tables](https://developer.apple.com/design/human-interface-guidelines/lists-and-tables.md)는 매장별 금액 표에 적합하다. 모바일은 행별 펼침으로 바꾼다. |
| 방문 계획·상세 | [Armello Choose a challenge](https://interfaceingame.com/screenshots/armello-choose-a-challenge/)의 선택 단계는 구매 계획 선택에 참고한다. 선택지 수를 제한한다. [Meteorfall Dungeon map](https://interfaceingame.com/screenshots/meteorfall-krumits-tale-dungeon-map/)은 방문 순서 개념에 참고한다. 길찾기는 별도 API 검증이 필요하다. [Apple Maps](https://developer.apple.com/design/human-interface-guidelines/maps.md)의 장소 카드 구조는 매장 상세에 적용한다. 근거 날짜를 추가한다. |
| 설정 | [Dishonored 2 Apply settings](https://interfaceingame.com/screenshots/dishonored-2-apply-settings/)의 설정 적용 단계는 임시 변경과 저장에 참고한다. 일상 설정은 즉시 반영이 낫다. [설정 화면 모음](https://interfaceingame.com/screenshots/?elements=settings)의 It Takes Two Settings Screen은 설정 범주 분리에 참고한다. 항목 수는 줄인다. [Apple Settings](https://developer.apple.com/design/human-interface-guidelines/settings.md)는 자주 바꾸는 반경을 작업 화면에 두는 근거다. 설정 중복을 피한다. |
| 빠른 이동·상태 | [Dishonored 2 Main menu](https://interfaceingame.com/screenshots/dishonored-2-main-menu/)의 메뉴 분류는 화면 이동에 참고한다. 상시 전체 화면 메뉴는 피한다. [Overwatch Match top player](https://interfaceingame.com/screenshots/overwatch-match-top-player/)는 비교 수치 묶음을 검토하는 참고다. 숫자는 근거가 있는 총액만 쓴다. [Apple Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars.md)는 모바일 화면 전환과 선택 상태에 적용한다. 탭은 주요 화면 세 개로 제한한다. |

각 게임의 이미지, 로고, 아이콘과 고유 화면은 복제하지 않는다. 실제 적용은 텍스트, 목록, 선택 상태와 정보 구조를 중심으로 한다.

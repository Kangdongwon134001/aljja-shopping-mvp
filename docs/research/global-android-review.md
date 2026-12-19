# Android 보완 조사

## 검색과 기록 방법

Apple 검색에서 빠질 수 있는 Android 앱을 Google Play 공개 검색 결과로 보완했다. 26개 언어로 52개 검색어를 사용했다. 검색어와 결과 묶음은 [검색 기록](global-android-search-log.csv)에 남겼다. 검색 결과는 여러 질의를 묶어 조회한 경우가 있어 앱을 개별 검색어에 연결하지 않고 묶음 번호로 연결했다.

중복 패키지 ID를 합친 뒤 [후보 96개](global-android-candidates.csv)를 정리했다. 95개 목록에서 공개 소개 일부를 읽을 수 있었다. 검색어에 걸린 단어는 후보 신호다. 소개가 모호하거나 다른 종류의 앱인 경우 기능 근거로 쓰지 않았다. [검토표 18개](global-android-reviewed.tsv)는 설명에 명시된 기능과 알짜의 후속 확인 항목을 기록한다. 장바구니 비교 9개, 인접 사례 8개, 공공 도구 1개다.

앱 소개는 조회 시점에 바뀔 수 있다. 모든 앱의 기준일 버전과 실제 실행 상태는 확인하지 못했다. iOS와 Android에 같은 서비스가 있을 수 있어 기존 104개 근거표와 단순 합산하지 않는다. 설치, 현장 결제, 가격 및 재고 정확도는 시험하지 않았다.

## 우선 비교할 사례

| 사례 | 공개 소개에서 확인한 내용 | 후속 검증 |
| --- | --- | --- |
| [Shopsplit](https://play.google.com/store/apps/details?id=uk.shopsplit.app) | 목록 분할과 대체 상품 제안 | 이동비와 대체 허용 조건을 바꿨을 때 선택 결과를 확인한다. |
| [Prisy](https://play.google.com/store/apps/details?id=ai.prisy.app) | 가격 출처와 조사일, 목록의 거리 및 누락 품목 비교 | 같은 목록에서 거리와 누락 항목이 추천에 미치는 영향을 확인한다. |
| [T-Shop](https://play.google.com/store/apps/details?id=com.castleonex.alltrack) | 자연어 목록을 매칭하고 지원 매장 합계를 비교 | 규격과 브랜드를 바꿔 잘못 연결되는 사례를 기록한다. |
| [Market Fiyatı](https://play.google.com/store/apps/details?id=tr.gov.tubitak.bilgem.marketfiyatii) | 공공기관의 무료 체인 가격 및 장바구니 비교 | 공식 가격 자료의 범위와 매장별 재고 확인 방법을 분리한다. |
| [Tańszy Koszyk](https://play.google.com/store/apps/details?id=pl.tanszykoszyk.app) | 목록 가격과 행사 기간, 카드 조건 표시 | 행사 조건이 다른 항목의 합계를 비교한다. |

## 알짜 보고서 작성에 적용

기획 배경에는 비교 서비스가 이미 제공하는 기능과 지역 장보기에서 확인이 필요한 문제를 함께 적는다. 핵심 기능에는 같은 조건에서 한 곳 구매, 분할 구매, 경유 구매 결과가 어떻게 달라지는지 예시를 넣는다. 개발 과정에는 자료 시점과 미확인 재고의 표시를 바꾼 이유를 남긴다. 기대효과는 이용자 절약액과 운영자 매출을 구분하고 가정의 출처를 적는다.

```sh
python scripts/validate_android_research.py
```

위 명령은 기록의 개수, 패키지 중복, 근거 링크와 기능 코드의 연결을 점검한다. 검색 결과를 다시 찾을 때는 검색 기록의 현지어 질의를 이용한다. 검색 순위와 앱 소개가 바뀌면 기존 결과와 차이가 날 수 있다.

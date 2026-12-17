# API 및 데이터 조사

조사일은 2026년 12월 17일이다. 공식 문서 확인, HTTP 실측, 인증이 필요한 호출을 구분했다. 무료 쿼터와 정책은 변경될 수 있어 도입 시 다시 확인한다.

| 출처 | 제공 데이터와 요청 | 인증·비용·갱신 | Pages 및 재배포 판단 |
|---|---|---|---|
| [참가격 API](https://www.data.go.kr/data/15158701/openapi.do) | `/B551919/ProductPriceInfoService/getProductPriceInfoSvc`에 `serviceKey, goodInspectDay`와 `entpId` 또는 `goodId`. 상품·매장 조회는 `getProductInfoSvc.do`, `getStoreInfoSvc.do`에 `ServiceKey`. 가격에 `goodId, entpId, goodPrice, goodInspectDay`가 명시된다. | 포털 키 필요, 무료, 개발·운영 자동승인 안내, 개발계정 2,000건 안내. 가격 조사일은 문서상 금요일 지정이며 기관 소개는 격주 조사를 안내한다. | 공공저작물 제1유형 출처 표시. 조사 자료를 Actions에서 수집해 정적 JSON으로 제공하는 안을 우선 검토한다. 키 없는 실제 가격 API 성공은 확인하지 못했다. |
| [참가격 파일](https://www.data.go.kr/data/15083256/fileData.do) | 상품명·조사일·판매가격·판매업소·제조사·세일·원플러스원 CSV. | 무료, 월간 갱신 안내. 실제 파일 다운로드 성공. | 포털 표기는 이용허락범위 제한 없음. 주소·좌표·상품 ID가 없어 보조 검증용이다. 출처와 파일 조사일을 함께 보존한다. |
| [KAMIS](https://www.kamis.or.kr/customer/reference/openapi_list.do) | 일별 품목별 도·소매가격. `p_cert_key, p_cert_id, p_returntype, p_product_cls_code, p_country_code` 등. | 키·요청자 ID 필요. 문서는 공공데이터포털 신청 경로도 안내한다. 지역별 품목 시세이며 개별 매장 재고나 가격은 아니다. | 서버 측 수집 후보. 안산·시흥 매장 가격으로 대체하지 않는다. 호출량·재배포 조건은 승인된 상품 명세별 확인이 필요하다. 키 미확보로 인증 호출 미검증. |
| [상가정보](https://www.data.go.kr/data/15012005/openapi.do) | 업소번호, 상호, 주소, 업종, 좌표. 영역·반경 등 조회. | 공공데이터포털 키 필요. 무료·자동승인, 개발계정 10,000건 안내. 문서상 실시간 표기와 원천 자료 갱신 시점은 구분한다. | 이용허락범위 제한 없음 안내. 참가격 매장 ID와 직접 공통키는 확인되지 않았다. 주소·지점명 검증 후 연결한다. 키 없이 실조회 미검증. |
| [카카오맵 REST](https://developers.kakao.com/docs/ko/kakaomap/rest-api) | 주소·키워드 검색과 경로 조회. 장소 검색은 `Authorization: KakaoAK REST_API_KEY`, 좌표·주소 반환. | 앱 키와 플랫폼 설정 필요. [쿼터](https://developers.kakao.com/docs/ko/getting-started/quota)는 서비스별로 다르며 무료 제공 조건을 확인해야 한다. | REST 키는 Actions Secrets에 보관한다. 웹에서 주소를 실시간 변환하려면 허용된 공개 SDK 방식 또는 별도 승인된 경로가 필요하다. SDK 키는 도메인 제한과 약관 확인이 선행된다. 저장·재배포 권리는 계약 확인 전 미확정. |
| [카카오 지도 SDK](https://apis.map.kakao.com/web/guide/) | 브라우저 지도와 마커. JavaScript 키와 등록된 웹 도메인 사용. | 일간 무료 쿼터는 [공식 표](https://developers.kakao.com/docs/ko/getting-started/quota)와 앱 자격 기준 확인. | Pages에 적합한 후보. JS 키는 공개되므로 도메인 제한이 중요하다. 지도 타일을 별도 저장하지 않는다. 인증·도메인 연결 미검증. |
| [오피넷](https://www.opinet.co.kr/user/custapi/custApiInfo.do) | 평균 유가 또는 주유소 가격. [시도별 평균](https://www.opinet.co.kr/user/custapi/openApiInfoDtl.do?apiId=6)은 `certkey, out, sido, prodcd`. | 일반 API 키 발급 필요. 공식 안내는 일반 300회/일, 추가 호출은 제휴를 안내한다. | 유류비 추정에 사용한다. 경기 휘발유 평균의 인증 호출을 확인했다. 지역 평균은 주유소별 판매가가 아니다. 재배포·수익 이용 조건은 별도 확인한다. |
| [브라우저 위치](https://developer.mozilla.org/en-US/docs/Web/API/Geolocation_API) | `getCurrentPosition`으로 위도·경도와 정확도 획득. | 보안 컨텍스트와 사용자 권한 필요. 호출 키 없음. | HTTPS Pages에서 가능하다. 권한 거부·시간 초과 시 주소 입력으로 이동한다. 실제 기기 GPS는 아직 미검증. |
| [OSM 타일](https://operations.osmfoundation.org/policies/tiles/), [Nominatim](https://operations.osmfoundation.org/policies/nominatim/) | 지도 타일과 주소 검색의 대안. | 공개 서버는 제한적이고 SLA가 없다. Nominatim은 최대 초당 1회, 자동완성·대량 조회 금지. | 출처 표시와 정책 준수가 필요하다. 지도 타일 선취·오프라인 다운로드 금지. 공개 Nominatim을 자동완성 백엔드로 채택하지 않는다. |

## 실제 호출과 한계

공개 파일은 HTTP 200으로 내려받았고 232,841행을 읽었다. 결과는 [CSV 점검](../../evidence/kca-probe.json)에 있다. 포털이 제시한 키 필요 API에 일반 테스트 문자열 `data-portal-test-key`를 넣은 요청은 HTTP 403, 인증키 미등록 코드 30을 반환했다. 이는 발급 키를 통한 성공 검증이 아니다. 테스트 문자열을 서비스 키로 사용하지 않는다.

문서상 참가격 가격 응답의 `goodId → 상품`, `entpId → 매장` 연결은 설계할 수 있다. 실제 인증 응답, 좌표계, 누락률은 키 발급 후 검증한다. 외부 API에 브라우저가 직접 접근할 때 CORS가 허용되는지는 인증·Origin별로 추가 확인해야 한다. 키 없는 요청의 응답만으로 인증된 CORS 지원을 확정하지 않는다.

사용자가 앞서 제공한 오피넷 키로 공식 시도별 평균 API를 확인했다. 경기 보통휘발유 응답은 HTTP 200이며 가격 필드를 포함했다. [오피넷 점검](../../evidence/opinet-probe.json)에 키를 제외한 요청 조건과 결과를 기록했다. [재현 스크립트](../../scripts/probe_opinet.py)는 키를 화면에 표시하지 않고 입력받는다. 키는 저장소에 보관하지 않는다.

## 지도와 경로의 운영 조건

2026년 12월 17일 [카카오맵 공식 FAQ](https://devtalk.kakao.com/t/faq-api/153591)를 확인했다. 장소·주소 응답은 진행 중인 기능 표시를 위한 같은 세션의 일시 유지 외에는 저장·재사용할 수 없고, 장소 ID와 URL에만 연결 목적의 예외가 있다. 응답을 정적 JSON에 넣거나 타사 API 입력에 전달하는 방식은 채택하지 않는다. 카카오 응답을 수집한 뒤 독립 매장 데이터처럼 공개하는 방식도 피한다.

| 경로 후보 | 공식 요청과 응답 | 운영 판단 |
|---|---|---|
| [카카오맵 도보](https://developers.kakao.com/docs/ko/kakaomap/rest-api) | `GET /v2/routing/walk`에 `start_x, start_y, end_x, end_y`, 헤더 `Authorization: KakaoAK REST_API_KEY`. 성공 응답의 `route.properties.totalDistance`는 m, `totalTime`은 초다. | 도보·대중교통·자전거는 카카오맵 API다. [공식 쿼터](https://developers.kakao.com/docs/ko/getting-started/quota)의 도보 일 1,000건은 적용 앱 자격과 월간 제한을 함께 확인해야 한다. |
| [카카오모빌리티 자동차](https://developers.kakaomobility.com/guide/navi-api/directions.html) | `GET https://apis-navi.kakaomobility.com/v1/directions`에 `origin=경도,위도`, `destination=경도,위도`, 선택 `waypoints`, 동일 방식의 REST 키 헤더. 경로 요약의 거리·시간을 확인한다. | 자동차는 별도 서비스다. [공식 요금표](https://developers.kakaomobility.com/price/)에 자동차 일 10,000건, 다중 경유지 일 5,000건이 안내돼 있다. 무료 자격과 초과 과금 조건은 앱별로 확인한다. |
| [OSRM](https://github.com/Project-OSRM/osrm-backend) | OSM 도로망 기반 경로 엔진. 브라우저용 클라이언트는 일반적으로 실행 중인 경로 서버에 요청한다. | 공개 데모 서버를 서비스 기반으로 가정하지 않는다. 자체 서버 운영은 현재 제약에 맞지 않는다. 작은 지역의 도로망을 정적 파일로 변환해 브라우저에서 계산하는 방안은 용량·일방통행·라이선스 검증이 필요하다. |

REST 키를 보호하면서 임의의 사용자 위치에 대한 실시간 경로를 계산하는 기능은 정적 Pages만으로 확보되지 않았다. Actions는 사용자 요청을 실시간 처리하는 서버가 아니다. 카카오의 저장·재사용 제한과 타사 전송 제한도 확인해야 한다. 따라서 초기에는 출처가 독립적으로 확인된 매장 주소·좌표만 정적 데이터에 담는다. 도로 경로가 확보되기 전에는 상품 가격 비교를 제공하고 이동비 최적해는 미확인으로 표시한다. 사용자가 길찾기에서 확인한 왕복 거리와 비용을 직접 입력하는 선택지를 검토한다.

카카오 공개 SDK 키는 도메인을 제한하고 지도 표시 목적으로 사용한다. REST 키는 Secrets에 두며 브라우저 번들에 넣지 않는다. 주소 검색·경로의 인증 CORS 동작과 결과를 자체 비용 계산에 사용하는 조건은 키 확보 후 검증하고 필요한 경우 제공자에게 확인한다.

## 발급 순서

1. 공공데이터포털에서 참가격 API와 상가정보 활용을 신청하고 발급 키를 GitHub Secrets의 `KCA_SERVICE_KEY`, `STORE_SERVICE_KEY`에 저장한다.
2. 카카오 개발자 콘솔에서 앱을 만들고 웹 플랫폼 도메인을 등록한다. REST 키는 `KAKAO_REST_KEY`에 보관한다. 공개 JavaScript 키는 허용 도메인과 쿼터를 제한한다.
3. 오피넷 일반 API 키를 `OPINET_API_KEY`에 저장한다. 기존 키는 인증에 성공했으며 이 서비스의 재배포·수익 이용 조건은 별도 확인한다. 실제 키는 이 문서나 저장소에 넣지 않는다.
4. 각 제공자의 이용·저장·재배포 조건을 다시 확인한 뒤 소규모 요청으로 응답 코드, 날짜, 좌표계와 지역 누락률을 기록한다.

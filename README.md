# 알짜 장보기

장바구니에 담은 상품의 **가격과 이동비**를 비교해 한 매장 또는 여러 매장을 방문하는 계획을 보여 주는 시흥 지역 MVP입니다. 왕복 장보기와 출퇴근 경유를 선택할 수 있습니다. React와 TypeScript로 만든 정적 웹 앱이며 상시 운영 서버가 없습니다.

**실행 링크** [알짜 장보기](https://kangdongwon134001.github.io/aljja-shopping-mvp/)

## 지금 확인할 수 있는 것

- 참가격 공개 CSV에서 연결한 상품 459종과 가격 연결 매장 20곳을 사용합니다. 예시 위치인 시흥 은계의 10km 안에는 가격 연결 매장이 11곳 있습니다. 이 범위에서 두 곳 이상 비교 가능한 상품은 456종입니다.
- 소상공인시장진흥공단의 2026년 9월 상가정보에서 시흥과 인접 지역 일부의 위치 자료 7,156건을 별도로 제공합니다. 예시 위치 10km 안의 위치만 확인된 슈퍼·마트 후보는 1,158곳이며, 편의점 2,730곳은 선택해서 볼 수 있습니다. 해당 후보는 가격 비교와 구매 계획에서 제외합니다.
- 초기 자료의 조사일은 **2026년 11월 20일**입니다. 오늘 판매가와 재고는 확인되지 않습니다. 행사 표시 가격은 계산에서 제외합니다.
- 주소 검색과 GPS로 기준 위치를 바꾸고 1~10km 범위에서 매장을 찾습니다. 출퇴근 경유는 출발지와 도착지 사이 직선에서 지정한 거리 안의 후보를 찾고, 실제 비용은 도로망에서 직접 이동할 때보다 늘어나는 거리를 사용합니다. 위치 자료는 시흥과 인접 지역 일부에 한정됩니다. 도로망 범위 밖에서는 이동비가 계산되지 않을 수 있습니다.
- 모바일에서는 처음 열 때 브라우저에 기기 위치를 요청합니다. 권한을 허용하면 GPS 등 기기 위치를 기준으로 매장을 찾습니다. 권한이 꺼져 있거나 위치를 찾지 못하면 GPS를 다시 시도하거나 주소를 선택할 수 있습니다. 위치 확인에는 HTTPS 또는 localhost가 필요합니다. 위치와 주소는 로컬 저장소에 보관하지 않습니다.
- 매장명·주소로 주변 매장을 검색할 수 있습니다. 매장 상세에서 가격·재고·영업시간을 직접 확인해 선택적으로 기록할 수 있습니다. 위치만 있던 매장도 최근 확인한 가격이 있으면 비교에 포함합니다. 확인 기록은 이 브라우저에만 저장되며 24시간 뒤 만료됩니다. 확인하지 않은 재고는 기본 비교에 포함될 수 있고, 재고 확인 상품만 선택할 수도 있습니다.
- 지도, 상품 검색·자동완성, 수량 변경, 저장 목록, 단일·분할 구매, 이동 설정을 제공합니다.
- 장바구니의 ‘상품 고르기’를 누르면 팝업에서 사진을 보거나 분류·이름으로 검색해 상품을 담을 수 있습니다. 모바일에서는 하단 시트로 열립니다. 포장 참고 사진은 같은 브랜드·맛의 낱개 사진일 수 있습니다. 사진을 확보하지 못한 상품은 포장 모양의 그림과 ‘포장 사진 없음’ 표시를 사용합니다. 대표 사진은 달걀과 일부 생활용품의 종류 예시입니다.
- 이동비까지 합산해 나눠 사는 비용이 한 곳 방문보다 낮을 때만 나눠 사기를 추천합니다. 한 곳에서 모든 상품의 비교 가격을 확인할 수 없을 때는 여러 매장 방문을 안내합니다. 이동비가 미확인인 경우 절약 여부를 확정하지 않습니다.
- 구매 계획의 ‘비용 비교 내역’에서 한 곳과 나눠 사기의 상품값·이동비·총액을 펼쳐 볼 수 있습니다. 기준 위치의 반경에 가격 연결 매장이 없으면 자료 범위를 안내하고 시흥 예시 위치로 돌아가는 버튼을 표시합니다.
- 사진은 Wikimedia Commons 및 Open Food Facts 기여자의 자료를 사용합니다. 화면의 ‘사진 출처와 이용조건’에서 원본, 저작자, 라이선스를 확인할 수 있습니다. 사진은 크기와 형식을 조정했으며 일부는 배경을 제거했습니다. 편집한 사진에도 원본의 라이선스 조건을 적용합니다.
- 이동비는 왕복 거리 또는 출퇴근 경유 추가 거리와 경기 평균 휘발유 가격, 사용자가 설정한 연비를 사용한 추정치입니다. 교통, 회전 제한, 주차비, 통행료는 반영하지 않습니다. 영업시간은 직접 입력한 시간대를 기준으로 판단하며 휴일·임시 휴무는 확인할 수 없습니다.
- 조사 상품은 바코드 없이 상품명·제조사로 연결했습니다. 동일 규격과 지점 연결은 현장에서 확인해야 합니다.

## 실행

Node.js 24와 Python 3.12를 권장합니다.

~~~sh
npm ci
npm run dev
~~~

터미널에 표시되는 주소를 엽니다. 정적 배포 파일은 아래 명령으로 생성합니다.

~~~sh
npm run check
npm test
npm run build
npm run preview
~~~

브라우저 테스트는 Chromium 설치 후 실행합니다.

~~~sh
npx playwright install chromium
npm run e2e
~~~

설치된 Chrome을 쓰려면 Windows PowerShell에서 환경 변수를 설정합니다.

~~~powershell
$env:PLAYWRIGHT_CHROME = "1"
npm run e2e
~~~

## GitHub Pages

1. 이 폴더의 내용을 새 GitHub 저장소의 main 브랜치에 올립니다.
2. 저장소의 Settings → Pages → Build and deployment → Source에서 **GitHub Actions**를 선택합니다.
3. Actions의 Publish Aljja를 실행하거나 main에 push합니다. 배포 주소는 해당 실행의 Deploy 단계에서 확인합니다.
4. 유가 자동 갱신을 원하면 Settings → Secrets and variables → Actions에 **OPINET_API_KEY**를 추가합니다. 키를 코드나 공개 파일에 넣지 마세요.

위 실행 링크의 저장소에는 유가 갱신용 Secret을 설정했습니다. 새 저장소로 복제할 때는 별도로 설정하세요.

워크플로는 매일 한국 시각 05:17에 공개 가격을 갱신합니다. 가격 갱신이 실패한 예약 실행은 배포하지 않아 기존 사이트를 유지합니다. push·수동 실행에서 갱신에 실패하면 저장소의 조사 스냅샷으로 배포하므로 Actions 로그와 화면의 조사일을 확인하세요. 오피넷 키가 없으면 저장된 유가를 유지합니다.

## 데이터와 개인정보

- 가격은 [한국소비자원 참가격 공개 파일](https://www.data.go.kr/data/15083256/fileData.do)에서 가져옵니다. 공개 파일의 조사일을 그대로 표시합니다.
- 매장 위치는 [매장 설정](config/stores.json)에 출처와 기준일을 기록했습니다. 위치 출처는 지점명 연결을 위한 보조 자료입니다.
- 주변 위치는 [소상공인시장진흥공단 상가정보](https://www.data.go.kr/data/15083033/fileData.do)의 업종과 상호를 기준으로 추렸습니다. 자료의 업종 분류와 영업 상태는 현장과 다를 수 있습니다. 가격 연결 매장은 참가격 지점명과 상가정보, 매장 안내 또는 가맹사업 자료의 주소를 대조했습니다. 상호가 변경된 매장은 조사 당시 이름을 상세 화면에 표시합니다.
- 도로망은 [OpenStreetMap 기여자](https://www.openstreetmap.org/copyright)의 데이터를 [Geofabrik](https://download.geofabrik.de/asia/south-korea.html)에서 받아 추출했습니다. 파생 도로망은 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 조건을 따릅니다.
- 주소를 검색하면 입력한 주소가 OpenStreetMap Nominatim에 전달됩니다. 지도 타일 요청에도 지도 영역이 노출됩니다. GPS 좌표는 앱의 계산에 사용하며 자체 서버에 보내거나 로컬 저장하지 않습니다.
- 장바구니, 이동 설정, 직접 확인한 매장 정보는 브라우저의 로컬 저장소에 남습니다. 출발지와 도착지는 저장하지 않습니다. PWA 설치 후 기본 화면과 가격·도로망 자료는 오프라인으로 사용할 수 있습니다. 외부 지도 타일과 주소 검색에는 연결이 필요합니다.
- 공개 서비스로 운영하기 전 가격·매장·유가 데이터의 재배포 및 상업 이용 조건과 지도 제공 정책을 확인하세요.

## 자료 갱신과 검증

~~~sh
python scripts/refresh_prices.py --dry-run
python scripts/refresh_prices.py
python scripts/validate_data.py
node scripts/measure-search.mjs
~~~

상가정보 ZIP을 새로 내려받았다면 지점 연결을 검토한 뒤 아래 명령으로 위치 목록을 다시 만듭니다. 위치 자료는 가격처럼 매일 자동 갱신되지 않습니다.

~~~sh
python scripts/build_places.py path/to/commercial.zip --source-month 2026-09
~~~

로컬 CSV는 --input 옵션으로 지정합니다. 유가는 환경 변수 OPINET_API_KEY로 갱신할 수 있습니다. 도로망 재생성에는 pyosmium이 필요하며 자세한 절차는 [데이터 문서](docs/architecture/data-model.md)에 있습니다.

## 문서

- [개발 결과와 측정](docs/test-plan.md)
- [구조](docs/architecture/module-architecture.md) · [데이터](docs/architecture/data-model.md) · [프로젝트 구조](docs/architecture/project-structure.md)
- [디자인 시스템](docs/design/design-system.md) · [선택한 방향](docs/design/design-references.md)
- [시장 조사](docs/research/market-research.md) · [API 조사](docs/research/api-research.md) · [데이터 조사](docs/research/data-feasibility.md)
- [오픈소스 조사](docs/research/open-source-research.md) · [의존성](docs/decisions/dependencies.md) · [개발 계획](docs/development-plan.md)

조사 문서는 2026년 12월 17일의 초기 판단을 보존합니다. 현재 구현 범위와 측정 결과는 이 README 및 검증 문서를 기준으로 봐 주세요.


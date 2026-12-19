# 매장 제공 자료 파일럿 실행

이 도구는 허가받은 CSV를 운영자가 로컬에서 가져와 앱에 표시하는 시험용 연결이다. 실제 매장 계약과 POS 계정은 연결하지 않았다. 운영자의 허용 목록은 법적 권한을 자동 확인하지 않는다. 공개 배포용 서버로 사용하지 않는다.

## 준비

1. 매장과 가격·재고 제공 범위, 활용 목적, 갱신 주기, 철회·삭제 조건을 합의한다. 담당자와 합의 근거는 비공개로 보관한다.
2. 매장과 상품의 내부 ID를 확인한다. 같은 상품명이라도 규격·수량·바코드가 일치하는지 별도로 확인한다. 미확인 매핑은 등록하지 않는다.
3. `config/partner-access.example.json`을 `.local/partner-access.json`으로 복사한다. `.local`은 Git에서 제외된다. 실제 허가 범위에만 다음 형태를 추가한다.

```json
{
  "schemaVersion": 1,
  "partners": [{
    "id": "partner-id",
    "publicName": "화면에 표시할 출처명",
    "authorizationRef": "비공개 합의 문서의 참조번호",
    "pairs": [{ "storeId": "확인한-매장-ID", "productId": "확인한-상품-ID" }]
  }]
}
```

위 ID는 설명용 자리표시자다. 실제 입력은 `public/data/catalog.json` 또는 `public/data/places.json`의 매장 ID와 카탈로그 상품 ID를 사용해야 한다. 허용 쌍은 최대 10,000개이며 같은 쌍을 여러 제공자에 중복 허용할 수 없다.

## CSV 가져오기

[CSV 양식](partner-feed-template.csv)의 열 순서를 유지한다. 시각은 `2026-12-18T19:00:00+09:00`처럼 시간대를 포함한다. 관측 시각과 실제 전송 시각은 구분한다.

- `event_id`는 제공자 안에서 고유하다. 같은 이벤트를 다시 가져오면 중복 반영하지 않는다.
- 가격은 원 단위 정수, `price_basis`는 `unconditional_unit`, `conditions`는 빈 값이어야 한다. 회원가·묶음가·할인 조건이 있는 가격은 이 파일럿의 비교 가격에서 제외한다.
- 재고는 `available`, `out`, `unknown` 중 하나와 별도 확인 시각을 기록한다. 재고를 제공하지 않는 변경은 상태와 시각을 모두 비운다.
- 가격 철회는 가격·기준·조건을 비우고 `price_observed_at`만 채운다. 재고 철회는 `unknown`과 확인 시각을 적는다. 같은 시각에 값이 충돌하면 파일 전체를 반영하지 않는다.

```powershell
python scripts/partner_feed.py import --partner partner-id --file .local/partner-events.csv
python scripts/partner_feed.py serve
```

두 번째 명령은 별도 터미널에서 실행한다. 개발 서버 터미널에서 다음과 같이 연결한다.

```powershell
$env:ALJJA_PARTNER_PORT = '4193'
$env:VITE_PARTNER_FEED_URL = '/partner-feed/snapshot'
npm run dev
```

가격은 24시간, 재고는 15분 안에 확인된 값만 유효하다. 재고 미확인은 기본 비교에서 허용되며 ‘최근 확인된 재고만 비교’를 켜면 제외된다. 화면은 60초마다 자료를 다시 확인한다. 연결 실패 시 제공 자료를 비교에서 제거한다. 이 기준은 현장 검증 전 임시값이다.

## 제공 중단과 삭제

허용 목록에서 해당 범위를 먼저 제거하면 서버의 다음 조회부터 제외된다. 저장된 이벤트까지 지우려면 범위와 백업 보존 조건을 확인한 뒤 명시적으로 삭제한다.

```powershell
python scripts/partner_feed.py purge --partner partner-id --store 매장ID --product 상품ID --confirm
```

제공자 전체를 철회한 경우 `--store`와 `--product`를 함께 생략할 수 있다. 아직 허용된 범위는 삭제하지 않는다. 실제 삭제는 복구가 어려우므로 실행 전에 대상을 확인한다.

## 시험

```sh
python -m unittest discover -s scripts -p 'test_*.py'
python scripts/benchmark_partner_feed.py
npm run e2e:partner
```

브라우저 시험은 임시 저장소에 합성 자료를 만든다. GitHub Pages는 정적 파일만 제공하므로 위 로컬 서버를 실행할 수 없다. 운영 시에는 별도의 인증된 HTTPS 백엔드, 전송 서명 검증, 접근 제어, 모니터링과 복구 체계가 필요하다. 인증키를 `VITE_` 변수나 공개 저장소에 넣지 않는다.

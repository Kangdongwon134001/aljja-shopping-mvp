# 데이터 모델

## 가격과 매장

catalog.json은 원본 URL, 파일 SHA-256, 조사일, 생성 시각을 포함한다. 각 상품은 상품명과 제조사의 해시를 ID로 사용하며 매장 ID별 조사 가격을 갖는다. 같은 이름·제조사라도 바코드 일치가 보장되지 않는다. 동일 매장·상품의 상충 가격은 제외한다. 행사·1+1 표기가 있으면 비교 가격에서 제외한다.

config/stores.json에는 참가격 지점명, 표시 이름, 주소, 위경도, 위치 출처와 기준일을 기록한다. 외부 지점명과 위치의 연결은 보조 자료에 기반한 후보 연결이다.

## 도로망

roads.json은 경계, 원본 기준일, 좌표 배율, 노드와 방향 플래그가 있는 간선을 갖는다. 좌표는 정수 백만분율로 저장한다. 자동차 정방향·역방향은 비트 1·2, 도보는 4·8이다. 최근접 노드가 300m 이내에 없거나 경로가 끊기면 이동비를 미확인으로 둔다. 도로망은 통행 제한, 교통과 주차 정보를 완전히 반영하지 않는다.

[2026-12-16 한국 PBF](https://download.geofabrik.de/asia/south-korea-261216.osm.pbf)에서 시흥 일부를 추출했다. 원본 MD5는 647e57a16bc4ca4e68ca979c335f1482다. 재생성에는 pyosmium 4.4.0이 필요하다.

~~~sh
python -m pip install osmium==4.4.0
python scripts/build_road_graph.py path/to/south-korea-261216.osm.pbf --source-date 2026-12-16
~~~

파생 도로망은 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)을 따른다. 원본은 [OpenStreetMap 기여자](https://www.openstreetmap.org/copyright) 자료다.

## 저장 정보

장바구니에는 상품 ID와 수량, 저장 목록에는 이름과 저장 시각을 둔다. 이동 설정에는 수단·유가·연비와 유가 선택 방식을 저장한다. GPS 위치와 주소 검색 결과는 로컬 저장소에 남기지 않는다.


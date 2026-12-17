# 오픈소스 및 Agent Skills 조사

조사일은 2026년 12월 17일이다. GitHub 저장소 메타데이터와 npm 공개 레지스트리를 확인했다. 아래 버전은 [메타데이터](../../evidence/npm-metadata.json)의 조회 시점 기준이다. 별도 호환성 실험은 [결과](../../evidence/compatibility.json)에 기록했다.

| 모듈 | 후보와 근거 | 결정 |
|---|---|---|
| 화면 | [React](https://github.com/facebook/react)는 컴포넌트 상태 관리, [shadcn/ui](https://github.com/shadcn-ui/ui)는 수정 가능한 컴포넌트 소스, [Lucide](https://github.com/lucide-icons/lucide)는 아이콘 제공 | React와 CSS 토큰으로 시작한다. shadcn은 필요한 접근성 패턴만 검토하고 아이콘은 화면 확정 후 선정한다. |
| 검색 | [Fuse.js](https://github.com/krisk/Fuse)는 브라우저 유사 검색, 내장 문자열 비교는 정확 일치와 접두어 검색에 적합 | 정확 일치 우선, 후보 검색에만 Fuse 사용. 브랜드·용량 차이는 사용자가 확인한다. |
| 거리 | [Turf distance](https://github.com/Turfjs/turf/tree/master/packages/turf-distance)는 구면 거리, 직접 Haversine 구현은 의존성이 없다 | 거리 모듈만 도입한다. 도로 거리 계산은 경로 API 어댑터가 담당한다. |
| 지도 | [카카오 SDK](https://apis.map.kakao.com/web/guide/)는 국내 지도·장소 연동, [Leaflet](https://github.com/Leaflet/Leaflet)은 지도 렌더러, [MapLibre](https://github.com/maplibre/maplibre-gl-js)는 벡터 지도 | 카카오 SDK를 우선 검증한다. 키·도메인·정책에 실패하면 Leaflet과 적법한 타일 공급자를 함께 검토한다. |
| 저장 | [Dexie](https://github.com/dexie/Dexie.js)는 IndexedDB 래퍼, LocalStorage는 작은 설정에 적합 | 초기 설정과 장바구니는 LocalStorage, 대량 데이터는 정적 JSON 캐시부터 시작한다. 데이터 규모가 커지면 Dexie를 검토한다. |
| PWA | [vite-plugin-pwa](https://github.com/vite-pwa/vite-plugin-pwa)는 Workbox 연동, 수동 서비스 워커는 작은 정적 캐시에 적합 | MVP는 매니페스트와 최소 서비스 워커. 갱신 충돌이 늘면 플러그인을 비교한다. 지도 타일은 캐시하지 않는다. |
| 테스트 | [Vitest](https://github.com/vitest-dev/vitest)는 함수 테스트, [Playwright](https://github.com/microsoft/playwright)는 브라우저 테스트 | 둘 다 실험에서 통과했다. 실제 화면과 실제 휴대전화 검증은 개발 후 수행한다. |
| 빌드 | [Vite](https://github.com/vitejs/vite)는 정적 번들, [TypeScript](https://github.com/microsoft/TypeScript)는 데이터 계약 검사 | Pages용 상대 경로를 사용한다. 실험에서 빌드와 타입 검사를 통과했다. |

라이선스는 [의존성 결정](../decisions/dependencies.md)에 정리했다. npm 감사 결과는 조회 시점에 보고된 권고만 반영하며 공급망 안전을 보장하지 않는다.

조사한 17개 저장소는 모두 공개 API에서 존재를 확인했고 보관 상태는 아니었다. 마지막 push는 2026년 11월 11일부터 12월 16일 사이였다. [조회 기록](../../evidence/repository-review.json)에 각 저장소의 시각과 라이선스 표기를 남겼다. 커밋 빈도만으로 코드 품질이나 개별 패키지의 관리 상태를 확정할 수 없다.

## Agent Skills

| 출처·버전 | 적용 판단 | 설치와 권한 |
|---|---|---|
| [Anthropic frontend-design](https://github.com/anthropics/skills/tree/c82f95bc9d46711013adb11f692bcd915f559ce0/skills/frontend-design), Apache-2.0 | 장보기 화면의 정보 우선순위, 글꼴, 빈 상태 원칙에 적용했다. UI 구현은 보류했다. | 프로젝트 `.agents/skills/frontend-design`에 설치. SKILL과 LICENSE에 실행 스크립트 없음. |
| [Vercel React Best Practices](https://github.com/vercel-labs/agent-skills/tree/18e8440f8e9eebe072fe1617bf19af957e942a97/skills/react-best-practices), SKILL에 MIT 표기 | 상태 분리, 번들 크기, 비동기 요청 중복 방지에 적용한다. Next.js 서버 전용 규칙은 제외한다. | 프로젝트 `.agents/skills/react-best-practices`에 설치. 문서와 규칙 예제이며 별도 권한은 필요하지 않다. |
| [Hallmark](https://github.com/nutlope/hallmark/tree/04977e15f3dfd6ee4b74c887dac3eb52665d6c92/skills/hallmark), MIT | 이전에 요청한 디자인 기준으로 레이아웃·간격·접근성 점검 관점을 참고했다. 앱 구현 단계의 적용 여부는 사용자 선택 후 결정한다. | 원본 저장소를 별도 내려받고 관련 문서를 `resources/references/hallmark`에 보관했다. 설치 훅·이미지 생성·네트워크·파일 쓰기 스크립트가 있어 실행하거나 활성 Skill로 설치하지 않았다. |
| [Vercel Web Design Guidelines](https://github.com/vercel-labs/agent-skills/tree/18e8440f8e9eebe072fe1617bf19af957e942a97/skills/web-design-guidelines) | 접근성 검토 후보. 번들 규칙을 읽는 방식이다. | 독립 라이선스 표기를 확인하지 못해 설치를 보류했다. 접근성 기준은 공식 문서와 테스트 계획에서 별도 관리한다. |

설치는 검토한 두 Skill에만 고정 커밋을 사용했다. 원격 셸 설치 명령은 실행하지 않았다. 외부 문서의 자동 실행 지시는 이 프로젝트의 사용자 승인 범위를 바꾸지 않는다.

# 프로젝트 구조

| 경로 | 역할 |
|---|---|
| src | React 화면, 검색, 구매 계산, 지도·도로망 계산 |
| public/data | 공개 가격 스냅샷, 유가, 도로 그래프 |
| config | 지점명과 위치 출처 연결 |
| scripts | 자료 수집, 검증, 도로망 추출 |
| tests | 검색 평가 문항, 브라우저 테스트 |
| docs | 조사, 설계, 구현과 검증 기록 |
| .github/workflows | 정적 빌드와 Pages 갱신 |
| .agents/skills, resources/references | 설계에 참고한 Skill 원문과 라이선스 |

화면은 도메인 함수를 호출하고 도로망 계산은 별도 Worker에서 수행한다. 정적 파일은 Vite가 GitHub Pages 하위 경로에서도 동작하도록 상대 경로로 빌드한다. 지도 타일과 주소 검색은 외부 공개 서비스에 연결한다.


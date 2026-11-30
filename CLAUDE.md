# 프로젝트 안내 (Claude Code용)

## 목적
ClinicalTrials.gov API v2 → 검증 → 시험 유형 분류·변경 감지 → Next.js 정적 페이지.
항체 의약품 성분 14개의 바이오시밀러 임상 등록·상태 변화를 매일 모아 보여 주는 개인 포트폴리오. GitHub Actions가 매일 확인해 바뀐 날에만 갱신.

## 지켜야 할 것
- 특정 기업 이름·로고·브랜드를 화면 주제로 쓰지 않음(성분명·오리지널 제품명만). "공개 데이터 기반 개인 포트폴리오" 문구 유지.
- 방문 시 API 호출 금지 (빌드 시 정적 JSON만). 파이프라인은 Node 내장 기능만.
- 디자인: bg-slate-50 배경, 카드는 bg-white border-slate-200 rounded-xl shadow-sm, Lucide 아이콘, 숫자는 tabular-nums. 포인트 색 teal-700(#0f766e) 하나.
- 이중 축 금지. 히트맵은 한 색 단계. UI 문구는 한국어, 담백한 톤.

## 상태
- 작업 환경에서 clinicaltrials.gov 접속 차단이라 필드 이름은 API v2 문서 기준. 첫 Actions 실행 로그로 확인.
- 다음 단계 후보: 식약처 의약품 제품 허가정보(공공데이터포털, 인증키 필요)로 국내 허가 현황 추가.

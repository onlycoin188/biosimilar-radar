# 바이오시밀러 임상 레이더

ClinicalTrials.gov 공개 데이터로 항체 의약품 성분 14개(인플릭시맙, 아달리무맙, 우스테키누맙, 데노수맙 등)의 바이오시밀러 임상을 매일 모아 보여 주는 개인 포트폴리오입니다.

## 화면
- 성분 × 등록 연도 히트맵: 어느 성분에 언제 임상이 몰렸는지
- 진행 중 시험이 많은 주관사, 시험 유형(PK 비교·효능 비교·교체 투여·실사용)
- 어제와 달라진 점: 새로 잡힌 시험, 상태가 바뀐 시험
- 시험 목록: 성분·상태·검색 필터, 개발 코드 자동 추출, 원문 링크

## 구조
```
pipeline/fetch.mjs      ClinicalTrials.gov API v2 수집 (인증키 없음, 페이지 토큰으로 전체 수신)
pipeline/aggregate.mjs  검증 → 유형 분류·개발 코드 추출 → 전날과 비교 → public/data/dashboard.json
data/state/seen.json    시험별 처음 본 날짜와 상태 (변경 감지용, 커밋함)
app/, components/       Next.js 정적 export (방문 시 API 호출 없음)
.github/workflows/      매일 10:11 KST 실행, 바뀐 날에만 커밋 → Vercel 재배포
```

검증 규칙: 형식 오류 행이 5%를 넘거나, 전체 건수가 전날보다 30% 넘게 줄거나, 5건 이상이던 성분이 0건이 되면 화면을 바꾸지 않고 실패로 끝냅니다.

## 로컬 실행
```
npm ci
npm run data   # 수집 + 집계
npm run dev
```

배포: Vercel (main 브랜치에 커밋이 올라오면 자동으로 다시 배포)

공개 데이터 기반 개인 포트폴리오이며 특정 기업과 관계가 없습니다.

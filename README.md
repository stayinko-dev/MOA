# MOA — 관심사 커뮤니티

한국인 중심 관심사 모임 커뮤니티. 모임·그룹·챌린지·피드·Shorts를
하나의 앱에서 쓴다. 라이브: https://stayinko-dev.github.io/MOA/

## 구성

- 웹 앱 (주력): `src/` — React 19 + Vite + TypeScript, Supabase
  Auth/Postgres/Storage. GitHub Pages로 배포한다
  (`.github/workflows/pages.yml`, main 푸시 시 자동).
- 네이티브 앱: `native/` — Expo / React Native. 웹과 기능
  동등성은 아직 맞추는 중이다.
- DB: `supabase/migrations/`가 구조의 기준이다. 이미 적용된
  마이그레이션은 고치지 않고 새 파일로만 바꾼다.
  `supabase/schema.sql`은 초기 초안이라 적용하면 안 된다.
- 옛 프로토타입(`outputs/index.html`, `public/moa-prototype.html`,
  `public/admin-demo.html`)은 참조용으로만 남아 있다.
  삭제 목록은 `docs/dead-code.md` 참고.

## 개발

```bash
npm ci
npm run dev        # 로컬 개발 서버
npm run typecheck  # 타입 검사
npm test -- --run  # 테스트
npm run build      # 타입 검사 + 프로덕션 빌드
npm run bundle:check  # 빌드 후 번들 예산 점검 (docs/performance.md)
npm run smoke      # 핵심 페이지 스모크 점검
```

디자인은 아이보리 럭셔리(아이보리 배경, 에스프레소 브라운,
골드 포인트, 세리프 헤드라인)를 유지하고, 문구는 EN/KO를
함께 추가한다. 기능을 만들 때는 관리자 대시보드 지표 연결을
함께 설계한다.

## Supabase 연결

- 앱은 `moa-development` 프로젝트를 본다. SQL을 실행하기 전에
  프로젝트 이름을 먼저 확인한다.
- 로컬에서는 `.env.local`에 `VITE_SUPABASE_URL`과
  `VITE_SUPABASE_PUBLISHABLE_KEY`를 넣는다. publishable 키는
  브라우저용 공개 키다. `service_role` 키는 코드·Actions
  변수·이 저장소에 절대 넣지 않는다.
- Supabase Authentication → URL Configuration에 라이브 주소
  `https://stayinko-dev.github.io/MOA/`를 Site URL과 Redirect
  URLs로 등록한다. 로컬 테스트에는 `http://localhost:5173/`도
  추가한다.
- 마이그레이션 적용은 운영 DB에 직접 하지 않고, 합본 SQL을
  SQL Editor에서 한 번 실행하는 방식으로 모아서 한다.

## 문서

- `docs/launch-checklist.md` — 출시 체크리스트와 현재 구현 상태
  (관리자 운영 탭 "출시 준비 상태" 패널과 같은 기준)
- `docs/performance.md` — 번들 목표·상한과 줄이는 순서
- `docs/accessibility.md` — 접근성 점검 기록
- `docs/pwa-seo.md` — PWA·공유 메타·robots/sitemap 한계
- `docs/theme-share-images.md` — 다크 모드·OG/아이콘 이미지
- `docs/e2e-smoke.md` — 스모크 점검 대상과 실행법
- `docs/test-environment.md` — 테스트 환경(Node 버전) 주의
- `docs/ops-backup.md` — 운영·백업 절차
- `docs/dead-code.md` — 삭제 대기 파일 목록과 이유
- `docs/explore-search.md`, `docs/social-growth.md`,
  `docs/monetization-launch.md` — 탐색·성장·수익화 설계 기록

## 출시 준비

- 기능 개발은 PR #245까지 병합됐고 자동 테스트 1746개가
  통과한다 (2026-12-20 기준). 마스터 합본 SQL 16개는
  moa-development에 적용 완료됐고 확인값 32개가 전부 true였다.
  남은 큰 항목은 실계정 E2E, 약관·개인정보 자리표시자
  (사업자 정보·고객지원 이메일·연령·보관 기간·환불 정책),
  시드 콘텐츠, 푸시 실수신(VAPID·발송 함수), 예약 글
  자동 발행 스케줄이다. 자세한 상태는
  `docs/launch-checklist.md` 0절을 본다.
- 결제와 소셜 로그인은 결정 전까지 보류 중이다. 버튼이 있어도
  제공자가 연결됐다는 뜻이 아니다.
- 병합과 배포는 별개다. 병합 후 Pages 배포 성공까지 확인한다.

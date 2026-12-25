# MOAFANS 죽은 코드 목록

> 2026-12-25 정리 완료. 참조가 없는 것을 grep으로 확인한 것만
> 지웠다.

## 2026-12-25 삭제한 것

- `src/components/AppShell.tsx` — import하는 곳 없음
- `src/features/demo/` 전체 (7개 파일) — 앱에서 import 없음,
  자체 테스트만 참조
- `public/moa-prototype.html` — 링크·iframe 없음
- `outputs/index.html` — 옛 프로토타입
- `supabase/schema.sql` — 초기 스키마 초안. 실제 구조는
  `supabase/migrations/`가 기준이며, 이 파일은 적용 금지였다

함께 정리한 참조: README 안내, `public/robots.txt`의
프로토타입 Disallow, CSS 분리 레지스트리의 데모 항목.

## 유지하는 것

- `public/admin-demo.html` + `public/assets/report-demo/`:
  사용자가 쓰는 관리자 데모 콘솔(샘플 데이터). 실제 관리자
  대시보드는 관리자 계정 로그인 후 MY에서 들어간다.
- `native/`: 앱스토어 출시 후보. 웹과 기능 동등성은 미완이지만
  죽은 코드가 아니다.
- `docs/superpowers/`: 옛 계획·설계 기록. 현재 구조와 다를 수
  있으니 실행 지시로 읽지 않는다.
- 이미 적용된 마이그레이션 파일: 수정·삭제 금지, 새 파일로만 변경.

## Supabase 감사 (삭제 안 함, 2026-12-25)

앱 코드가 직접 읽지 않는 테이블 후보: `brand_challenges`,
`premium_plans`(결제 보류 중이라 유지), `post_hashtags`,
`post_mentions`(관리자 카운트만 읽음), `referral_codes`
(초대 코드 함수 내부에서 사용), `reposts`(계정 삭제 함수
주석에만 언급). 트리거·헬퍼 함수는 앱이 직접 호출하지 않아도
동작 중이라 삭제 대상이 아니다. 테이블 삭제는 사용자 확인 후에만.

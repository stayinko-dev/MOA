# MOA 죽은 코드 목록

> 2026-12-15 점검. 참조가 없는 것을 grep으로 확인한 것만 적는다.
> 파일 삭제는 스냅샷 푸시로 할 수 없어(추가·수정만 가능) 아래
> 파일들은 삭제 전용 작업으로 한 번에 지운다. 지우기 전까지는
> 번들에 들어가지 않거나(트리 셰이킹) 정적 파일로만 남는다.

## 이번에 제거한 것

- `src/styles/global.css`의 미참조 클래스 규칙 89개
  (`.cloud-preview`, `.starter-card`, `.auth-story`, 옛 데모
  액세스 카드 등). TS/TSX 어디에서도 쓰지 않는 것을 확인했고,
  템플릿으로 만드는 `button--text`, `toast--error/success`는
  남겼다. CSS 136.4 → 128.6 KB.

## 삭제 대기 파일 (참조 없음 확인)

| 파일 | 크기 | 근거 |
| --- | --- | --- |
| `src/components/AppShell.tsx` | 4 KB | import하는 곳 없음 |
| `src/features/demo/` 전체 | 56 KB | 앱에서 import 없음, 자체 테스트만 참조. 삭제 시 테스트 3개 파일도 함께 삭제 |
| `public/moa-prototype.html` | 112 KB | 링크·iframe 없음 |
| `public/admin-demo.html` | 48 KB | 실제 관리자 대시보드로 대체됨, 주석에만 언급 |
| `outputs/index.html` | 44 KB | 옛 프로토타입. README·옛 계획 문서만 언급 |
| `supabase/schema.sql` | 24 KB | 초기 스키마 초안. 실제 구조는 `supabase/migrations/`가 기준이며, 이 파일 적용 금지 |

삭제할 때 함께 고칠 것:

- `src/App.tsx`, `src/features/admin/AdminScreen.tsx`의
  admin-demo 언급 주석
- `README.md`의 프로토타입 안내 (2026-12-15에 웹 앱 기준으로
  이미 고쳤고, 파일 삭제 후 한 줄만 지우면 된다)
- 데모 전용 CSS(`.demo-*` 중 DemoApp이 쓰는 규칙)는 데모 삭제와
  같은 작업에서 제거한다. 지금 지우면 데모 테스트는 통과해도
  파일이 반쯤 깨진 상태로 남는다.

## 지우면 안 되는 것

- `native/`: 앱스토어 출시 후보. 웹과 기능 동등성은 미완이지만
  죽은 코드가 아니다.
- `docs/superpowers/`: 옛 계획·설계 기록. 현재 구조와 다를 수
  있으니 실행 지시로 읽지 않는다.
- 이미 적용된 마이그레이션 파일: 수정·삭제 금지, 새 파일로만 변경.

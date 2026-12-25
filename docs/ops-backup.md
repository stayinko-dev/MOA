# MOAFANS 운영·백업 안내

## 배포 버전 확인

관리자 대시보드 **운영** 탭 맨 위에 배포 버전이 표시됩니다. 버전은
빌드 시 `VITE_APP_VERSION` 환경 변수(GitHub Actions 변수 또는
워크플로에서 커밋 SHA 주입)로 정해지며, 없으면 `dev`로 표시됩니다.

## 오류 모니터링

- 클라이언트 오류(전역 error, unhandledrejection, 화면 렌더 오류)는
  개인정보를 제거한 뒤 `client_errors` 테이블에 기록됩니다.
- 관리자 대시보드 운영 탭에서 최근 24시간 오류 수와 최근 오류
  목록을 확인합니다.
- 서버 오류는 아직 전용 수집이 없습니다. Supabase 대시보드의
  Logs(Auth, Postgres, Edge Functions)를 확인하세요. 나중에 Edge
  Function이 `kind='server'` 행을 같은 테이블에 쓰면 운영 탭에
  함께 표시됩니다.
- 오래된 오류 행 정리(예: 90일 지난 행 삭제)는 SQL Editor에서
  수동으로 실행합니다.

## 마이그레이션 상태

운영 탭의 체크리스트는 각 단위 마이그레이션이 적용됐는지 테이블
존재 여부로 확인합니다. "대기 중"인 항목은 해당 합본 SQL을
Supabase SQL Editor에서 실행하세요. 모든 마이그레이션은 재실행
안전하게 작성돼 있습니다.

## 백업

- 현재 Supabase 프로젝트(moa-development)는 Free 플랜이라 자동
  백업이 없습니다. 출시 전 Pro 플랜(일일 백업) 전환을 권장합니다.
- Pro 전환 전에는 주기적으로 수동 백업을 남기세요:
  `pg_dump`로 스키마+데이터를 내보내거나, Supabase 대시보드
  Database → Backups에서 가능한 옵션을 확인합니다.
- Storage(moa-media 버킷)의 사진·영상은 DB 백업에 포함되지
  않습니다. 버킷 파일도 별도로 보관하세요.
- 복구 연습: 백업 파일을 새 프로젝트에 복원해 로그인·피드가
  동작하는지 한 번은 확인한 뒤 출시하세요.
- 비밀 키(service role, VAPID 개인 키, 결제 키)는 백업 파일이나
  채팅, 코드에 넣지 마세요. Supabase/Vercel 등 각 서비스의
  시크릿 저장소에만 보관합니다.

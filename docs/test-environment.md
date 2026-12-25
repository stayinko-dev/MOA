# MOAFANS 테스트 환경

## 요구 버전

| 도구 | 버전 | Node 요구 |
| --- | --- | --- |
| Node | `.nvmrc` 기준 24 | `^22.22.2 \|\| ^24.15.0 \|\| >=26.0.0` (`package.json`의 `engines`) |
| jsdom | 31.0.1 | 위 범위 (도구 중 가장 엄격) |
| Vitest | 5.1.2 | `^22.12.0 \|\| ^24.0.0 \|\| >=26.0.0` |
| Vite | 8.4.0 | `^20.19.0 \|\| >=22.12.0` |

Node 23·25, 22.22.1 이하, 24.14 이하에서는 테스트가 깨질 수 있다.
`nvm use`로 `.nvmrc` 버전을 맞춘다.

## `resolve.hasResolvedStyle` 실패 (묶음 39 진단)

DOM 테스트 38개가 jsdom 내부 `resolve.hasResolvedStyle`에서
실패한 적이 있다. 확인 결과:

- `hasResolvedStyle`는 우리 코드가 아니라 jsdom 내부 함수
  (`node_modules/jsdom/lib/jsdom/living/css/resolve.js`)로,
  `getComputedStyle`과 jest-dom 가시성 매처 뒤에서 돈다.
  여기서 에러가 나면 설치된 jsdom 트리가 서로 맞지 않는다는
  뜻이다. 대표 원인은 버전이 바뀐 뒤에도 옛 `node_modules`를
  그대로 둔 경우(부분 설치·캐시 복사)와, 위 Node 범위를 벗어난
  경우다.
- main 최신을 새로 클론해 `npm ci` 후 전체 테스트를 돌리면
  전부 통과한다 (2026-12-16, Node v24.22.1, 746개 통과 확인).
  즉 코드 문제가 아니라 환경 문제다. 패키지 버전을 내리거나
  테스트를 건너뛰는 우회는 하지 않는다.

고치는 순서:

```bash
node -v                 # 위 범위인지 확인, 아니면 nvm use
rm -rf node_modules
npm ci                  # package-lock.json 그대로 재설치
npm test -- --run
```

`npm install`로 옛 트리 위에 덧씌우지 않는다. 그래도 실패하면
`npm ls jsdom vitest`로 실제 설치 버전을 확인하고, 실패한
테스트 이름·에러 전문·Node 버전을 함께 기록한다.

## 회귀 가드

`src/test/environment.test.tsx`가 Node 범위와
`getComputedStyle`/가시성 매처 경로를 먼저 검증한다. 환경이
깨지면 흩어진 38개 실패 대신 이 파일이 먼저 실패한다.
버전 범위 판정은 `src/features/batch/batch39Tools.ts`의
`satisfiesRequiredNode`가 맡고, `package.json`의 `engines`와
어긋나면 테스트가 잡는다.

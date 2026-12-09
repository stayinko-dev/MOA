# SDD ledger — plan: docs/superpowers/plans/2026-12-05-moa-demo-testing.md

Ruling: The active Codex workspace has no `.git` directory, so the task-start/task-done scripts and local commits cannot run here. Use this task-specific ledger and focused test commands; after validation, synchronize through the connected GitHub repository API. Cost if wrong: work cannot be rolled back via local git history, so preserve atomic GitHub commits and report every sync result.

Pre-flight: Task 1 defines DemoState, reducer, and storage interfaces consumed by Tasks 2 and 3; the plan signatures agree. Task 2 defines the independent demo-session provider and auth-screen callback consumed by Task 3; the plan signatures agree.

Task 1: complete
Task 2: complete
Task 3: complete
Task 4: in progress

Ruling: The repository-wide Vitest command initially collected Expo's `node:test` `.mjs` files and reported four false suite failures. Limit root Vitest discovery to `src/**/*.test.ts(x)` and run Expo's test script separately; cost if wrong: root tests could stop covering a web test path, mitigated by retaining explicit globs and a separate native test run.

Task 1: complete (focused store tests 8/8; root suite 25/25 after runner discovery fix)
Task 2: complete (demo provider + auth screen tests, root suite 29/29)
Task 3: complete (11 DemoApp interactions + route integration; root suite 41/41; run-all and single checks are isolated from saved demo data)
Task 4: complete (web suite 42/42, production build passed, Expo suite 9/9; PR #3 and navigation fix PR #4 merged; Pages workflow run #3 completed successfully; live Test Center ran all eight checks with Pass)
Ruling: Keep `App.tsx` integration with `DemoApp` in Task 3 rather than Task 2 because the app view does not exist before Task 3; this avoids a temporary missing-module stub. Cost if wrong: minimal, and the final integration test will verify demo vs real-auth routes.
Self-review: No critical implementation issues found. Media uploads, server auth, Supabase writes, notifications, and payments are not part of this browser-only test experience and are called out as unavailable.
Final verification: Public page shows the demo session and desktop sidebar. Run all checks produced eight visible Pass results without modifying saved demo data. No external browser credentials or real account data were used.

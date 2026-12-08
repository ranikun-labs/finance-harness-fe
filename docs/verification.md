# 실행 검증 절차 (Launch · Doctor · Drive · Evidence · Cleanup)

> 상태: **Desktop Chromium 경로 실증 완료** (RPL-384, 2026-12-08, 로컬 환경 한정).
> Mobile 375 프로젝트는 이번 실증에서 실행하지 않았으므로 해당 부분은 **초안**이다.

## 목적

AI 또는 사람이 앱을 실제로 띄워 핵심 기능을 조작하고, 그 결과를 나중에 다시 확인할 수 있는
증거로 남기는 절차다. 단위 테스트(`pnpm test`)와 빌드 검증(`pnpm verify`)으로는 확인되지 않는
"브라우저에서 화면이 실제로 뜨고 조작되는가"를 기록한다.

## 규칙 (3)

1. **실행해 보지 않은 절차는 초안이다.** 실행 기록이 없는 단계는 PASS로 쓰지 않고 초안으로 표시한다.
2. **약화해서 통과시키지 않는다.** 선행 조건(포트, Node/pnpm 버전, 빌드 산출물, 브라우저)이
   없으면 FAIL로 기록한다. 테스트를 skip하거나 기준을 낮춰 통과시키지 않는다.
3. **증거가 정리 때 사라지면 증명 실패다.** Cleanup은 증거 디렉터리를 지우지 않는다.
   증거 파일이 없으면 PASS를 주장하지 않는다.

## 공통 도구

- 보조 스크립트: `scripts/verification/finance-e2e-verify.sh` (`doctor` / `launch` / `cleanup` / `evidence <run-id>`)
- 증거 위치: `.artifacts/verification/<run-id>/` (`.gitignore` 대상, 커밋하지 않는다)
- 스크립트는 앱 소스를 바꾸지 않는다. 자기가 기록한 PID만 다루고, 프로세스 이름으로 kill하지 않는다.

## 1. Launch (사용 가능 상태까지 띄우기)

- 준비: `pnpm install --frozen-lockfile`, `pnpm run build` (preview 대상인 `dist/`가 필요하다)
- 실행: `bash scripts/verification/finance-e2e-verify.sh launch`
- 내부 동작: Doctor를 먼저 돌려 선행 조건이 맞을 때만 `node e2e/support/financeE2eServer.mjs`를 띄운다. E2E에서 쓰는 것과 같은 서버 명령이다.
- 준비 신호: **"사용 가능"** = 4173 포트의 리스너가 우리 프로세스(또는 그 자식)이고 `GET /app`이 200을 돌려줄 때. 60초 안에 안 되면 FAIL이고, 띄운 PID만 정리한다.
- PASS 예: `PASS launch: 사용 가능 - listener PID=...(우리 프로세스 계열), GET /app 200`
- FAIL 예: `FAIL launch: Doctor 선행 조건 미충족 -> 서버를 띄우지 않음`

> 주의: `vite preview`는 포트가 점유돼 있으면 다른 포트로 조용히 떠 버린다. HTTP 200만 보고 판정하면
> 다른 프로세스를 통과시키므로, 리스너 PID가 우리 것인지 함께 확인한다.

## 2. Doctor (읽기 전용 점검)

- 실행: `bash scripts/verification/finance-e2e-verify.sh doctor` (한 번만 실행한다. 읽기 전용이다.)
- 점검 항목:
  - 포트 4173 비어 있음 (`lsof`로 확인, `lsof`가 없으면 FAIL)
  - Node `22.22.0 <= v < 23` (`package.json` engines)
  - pnpm 버전이 `package.json`의 `packageManager`와 같음
  - `node_modules` 존재 (vite, @playwright/test)
  - `dist/index.html`과 `dist/ko/index.html` 존재
- 실행 순서: Doctor는 Launch 전에 필요하다. `launch` 명령은 Doctor를 내부에서 먼저 돌린다.
- FAIL이면 다음 단계로 넘어가지 않고 원인을 기록한다.

## 3. Drive (핵심 기능 조작)

기존 E2E spec을 가리킨다. 새 spec은 기존 spec이 덮지 않는 기능을 확인해야 할 때만 추가한다.

| 기능                                    | spec                           | 안정 핸들                                                      |
| --------------------------------------- | ------------------------------ | -------------------------------------------------------------- |
| 라우트 경계, Auth Entry, 검토/저널 헤딩 | `e2e/routes.spec.ts`           | heading role, `data-testid="auth-entry"`, `primary-navigation` |
| 화면 모드(시스템/라이트/다크)           | `e2e/theme.spec.ts`            | `data-testid="theme-trigger"`, radio role                      |
| 공개 웹 locale 전환                     | `e2e/locale.spec.ts`           | link 이름(`English`, `한국어`), `document.lang`                |
| 저널 List → Detail 적응형 화면          | `e2e/journal-adaptive.spec.ts` | link role, `main` landmark                                     |

실행 명령 (Desktop Chromium):

```bash
PLAYWRIGHT_HTML_OUTPUT_DIR=$PWD/.artifacts/verification/<run-id>/playwright-report \
PLAYWRIGHT_HTML_OPEN=never \
pnpm exec playwright test e2e/routes.spec.ts e2e/theme.spec.ts e2e/locale.spec.ts e2e/journal-adaptive.spec.ts \
  --project="Desktop Chromium" --reporter=line,html --trace retain-on-failure \
  --output=$PWD/.artifacts/verification/<run-id>/test-results
```

- Drive의 Playwright `webServer`가 같은 서버를 스스로 띄우고 `reuseExistingServer: false`로 설정돼 있다.
  따라서 Launch로 띄운 서버는 **Drive 전에 Cleanup**해야 한다. 포트가 점유돼 있으면 Playwright가 실패한다.
- 브라우저 버전이 맞지 않으면(예: `chromium_headless_shell-XXXX` 없음) 저장소 설정을 고치지 않고
  `.artifacts/verification/playwright.local-browser.config.ts`로 같은 spec을 돌린다. 이 파일은
  `executablePath`로 설치된 브라우저(`/opt/pw-browsers/chromium-1243/...`)를 지정하는 로컬 전용 설정이며, 커밋하지 않는다.
- 실행 결과가 FAIL이면 그대로 기록한다. 실패한 spec을 제외하거나 기준을 낮추지 않는다.

## 4. Evidence (증거 남기기)

- 위치: `.artifacts/verification/<run-id>/`
  - `playwright-report/index.html` (HTML 리포트)
  - `test-results/` (`--trace retain-on-failure`로 실패 시 trace)
  - `drive.log`, `doctor-launch.log` (명령 출력을 `tee`로 저장)
  - `MANIFEST.sha256` (각 파일의 해시)
- 매니페스트 생성: `bash scripts/verification/finance-e2e-verify.sh evidence <run-id>`
- 성공한 spec은 trace가 남지 않는다. HTML 리포트의 결과 표가 PASS 증거다.

## 5. Cleanup (자기 프로세스만 정리)

- 실행: `bash scripts/verification/finance-e2e-verify.sh cleanup`
- 동작: `launch.pid`에 기록된 PID의 명령행에 `financeE2eServer.mjs`가 있을 때만 SIGTERM을 보낸다.
  10초 안에 안 죽으면 **같은 PID**에 SIGKILL을 보낸다. 그 뒤 4173 포트가 비었는지 확인한다.
- 금지: `pkill`, `killall`, 프로세스 이름 기반 kill. 다른 세션의 서버를 죽일 수 있다.
- Cleanup은 pidfile만 지운다. 증거 디렉터리는 지우지 않는다.
- Drive가 띄운 서버는 Playwright가 종료한다. 종료 후 `lsof -nP -t -iTCP:4173 -sTCP:LISTEN`이 비어 있는지 확인한다.

## 알려진 한계

- **Mobile 375 프로젝트 미실행.** 이번 실증은 Desktop Chromium만 돌렸다.
- **Doctor는 빌드를 돌리지 않는다.** `dist/` 산출물 존재만 확인하며, 빌드 자체의 성공은 `pnpm run build`(또는 `pnpm verify`)로 따로 본다.
- **Launch와 Drive가 서버를 두 번 띄운다.** Launch는 "띄울 수 있는가"의 게이트이고, Drive는 Playwright가 자체 서버를 띄운다. 포트 충돌을 피하려고 순서를 나눴다.
- **브라우저 우회는 이 환경 한정이다.** 로컬 설정 파일은 `chromium-1243`이라는 특정 설치 경로에 의존한다. CI에서는 `playwright install`로 맞춘 기본 설정을 쓴다.
- **단일 실행이다.** 1회 PASS로 안정성(flaky)을 증명하지 않는다.
- **검증 결과는 CI를 대체하지 않는다.** `.github/workflows/dev-main-e2e.yml`의 E2E가 정본 게이트다.

## 실증 기록 (RPL-384)

- 날짜: 2026-12-08
- 실증 대상 앱 코드: `origin/dev` HEAD `41a98200daf5e814c12e9b44c430c382eb819e94` (앱 코드 변경 없음)
- 이 문서를 담은 커밋 SHA는 PR/보고에 따로 기록한다(문서가 자기 SHA를 적을 수 없다).

### 1단계: 나쁜 상태 재현 (포트 4173 점유) — FAIL 기록

- 재현: 테스트 프로세스가 `node -e "require('net').createServer().listen(4173)"`로 4173을 점유 (PID 13517).
- `doctor` 출력:
  - `FAIL port: 4173 이 이미 점유됨 -> 13517`
  - 나머지 항목은 PASS, 종료 코드 1
- `launch` 출력:
  - Doctor 선행 실패로 서버를 띄우지 않음, `FAIL launch: Doctor 선행 조건 미충족`, 종료 코드 1
- 원본 로그: `.artifacts/verification/rpl384-fail/doctor-launch.log`

### 2단계: 복구 후 같은 절차 — PASS

- 복구: 점유 프로세스를 자기 PID(13517)로 SIGTERM.
- `doctor`: 5개 항목 모두 PASS, 종료 코드 0.
- `launch`: `PASS launch: 사용 가능 - listener PID=16883(우리 프로세스 계열), GET /app 200`, 종료 코드 0.
- 프로브: `/app` 200, `/ko` 200, `/finance/journals`(프록시) 200.
- 원본 로그: `.artifacts/verification/rpl384-pass/doctor-launch.log`

### 3단계: 정리 (Cleanup) 후 상태

- `cleanup`(Drive 전): `INFO cleanup: PID=16869 종료 요청 완료`, `PASS cleanup: 포트 4173 비어 있음`.
- Drive 후 `cleanup`: pidfile 없음, 포트 4173 비어 있음, `financeE2eServer`/`vite preview` 잔존 프로세스 없음.
- 원본 로그: `.artifacts/verification/rpl384-pass/cleanup-before-drive.log`

### 4단계: Drive 1차 시도 — 환경 원인 FAIL 기록

- 명령: 저장소 기본 설정으로 4개 spec, Desktop Chromium.
- 결과: 108건 전부 실패. 오류는 `browserType.launch: Executable doesn't exist at /opt/pw-browsers/chromium_headless_shell-1228/...`.
- 원인: Playwright 1.61.1이 기대하는 `chromium_headless_shell-1228`이 없고, 설치된 것은 `chromium-1243`뿐이다.
- 조치: 저장소 설정은 건드리지 않고 로컬 전용 `executablePath` 설정으로 재실행.
- 요지 기록: `.artifacts/verification/rpl384-pass/drive-attempt1-summary.txt` (1차 로그 원본은 덮어써져 남지 않았다.)

### 5단계: Drive 2차 (로컬 브라우저 경로) — PASS

- 명령: `pnpm exec playwright test --config .artifacts/verification/playwright.local-browser.config.ts e2e/routes.spec.ts e2e/theme.spec.ts e2e/locale.spec.ts e2e/journal-adaptive.spec.ts --project="Desktop Chromium" --reporter=line,html`
- 결과: `108 passed`, 종료 코드 0.
- 리포트: `.artifacts/verification/rpl384-pass/playwright-report/index.html`, 로그: `.artifacts/verification/rpl384-pass/drive.log`
- Mobile 375: NOT_RUN (이번 실증 범위 밖).

### 증거 목록

- `.artifacts/verification/rpl384-fail/doctor-launch.log`
- `.artifacts/verification/rpl384-pass/doctor-launch.log`
- `.artifacts/verification/rpl384-pass/cleanup-before-drive.log`
- `.artifacts/verification/rpl384-pass/drive.log`
- `.artifacts/verification/rpl384-pass/drive-attempt1-summary.txt`
- `.artifacts/verification/rpl384-pass/playwright-report/`
- `.artifacts/verification/rpl384-pass/MANIFEST.sha256` (`evidence` 명령으로 생성)

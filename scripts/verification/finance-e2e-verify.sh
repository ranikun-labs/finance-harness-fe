#!/usr/bin/env bash
# Finance FE 실행 검증 보조 스크립트 (절차 정본: docs/verification.md).
# 앱 소스를 바꾸지 않는다. 자기가 띄운 프로세스의 PID만 다루고, 이름으로 kill하지 않는다.
#
# 사용법:
#   finance-e2e-verify.sh doctor              # 읽기 전용 점검 (포트·node·pnpm·의존성·빌드 산출물)
#   finance-e2e-verify.sh launch              # financeE2eServer.mjs 기동 후 "사용 가능" 신호까지 대기
#   finance-e2e-verify.sh cleanup             # 이 스크립트가 기록한 PID만 종료하고 포트 비었는지 확인
#   finance-e2e-verify.sh evidence <run-id>   # 증거 디렉터리 매니페스트(sha256) 작성
set -u

PORT=4173
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
ART="$ROOT/.artifacts/verification"
PIDFILE="$ART/launch.pid"
LOG="$ART/launch.log"
READY_TIMEOUT=60

mkdir -p "$ART"

# 포트를 LISTEN 중인 PID 목록(공백 구분). 이 환경에는 ss가 없어 lsof를 쓴다.
port_listeners() {
  lsof -nP -t -iTCP:"$PORT" -sTCP:LISTEN 2>/dev/null | tr '\n' ' ' | sed 's/ *$//'
}

listener_pid() {
  port_listeners | awk '{print $1}'
}

# 리스너 PID가 우리 PID이거나 그 자손인지 확인한다(vite preview 자식 프로세스 포함).
is_ours() {
  local p="$1"
  while [ -n "$p" ] && [ "$p" -gt 1 ] 2>/dev/null; do
    [ "$p" = "$PID" ] && return 0
    p="$(ps -o ppid= -p "$p" 2>/dev/null | tr -d ' ')"
  done
  return 1
}

doctor() {
  local fail=0
  # lsof가 없으면 포트 점유를 못 보고 빈 결과를 PASS로 오인하므로 도구 부재 자체를 FAIL로 본다.
  if ! command -v lsof >/dev/null 2>&1; then
    echo "FAIL tool: lsof 없음 - 포트 점유를 확인할 수 없어 PASS로 볼 수 없음"
    fail=1
  fi
  if [ -n "$(port_listeners)" ]; then
    echo "FAIL port: $PORT 이 이미 점유됨 -> $(port_listeners)"
    fail=1
  else
    echo "PASS port: $PORT 비어 있음"
  fi

  if node -e 'const v=process.versions.node.split(".").map(Number); process.exit(v[0]===22 && v[1]>=22 ? 0 : 1)'; then
    echo "PASS node: $(node -v) (engines >=22.22.0 <23)"
  else
    echo "FAIL node: $(node -v) (engines >=22.22.0 <23 필요)"
    fail=1
  fi

  local want got
  want="$(node -p "require('$ROOT/package.json').packageManager")"
  got="pnpm@$(pnpm -v 2>/dev/null)"
  if [ "$want" = "$got" ]; then
    echo "PASS pnpm: $got"
  else
    echo "FAIL pnpm: $got (package.json 요구: $want)"
    fail=1
  fi

  if [ -x "$ROOT/node_modules/.bin/vite" ] && [ -d "$ROOT/node_modules/@playwright/test" ]; then
    echo "PASS deps: node_modules 존재(vite, @playwright/test)"
  else
    echo "FAIL deps: node_modules 없음 -> pnpm install --frozen-lockfile 필요"
    fail=1
  fi

  if [ -f "$ROOT/dist/index.html" ] && [ -f "$ROOT/dist/ko/index.html" ]; then
    echo "PASS build: dist 산출물 존재 (preview 대상)"
  else
    echo "FAIL build: dist 없음 -> pnpm run build 필요(Launch 전 선행)"
    fail=1
  fi

  return $fail
}

launch() {
  if ! doctor >/dev/null; then
    # 포트 점유 등 Doctor FAIL 원인을 그대로 보여주고, 서버는 띄우지 않는다.
    doctor
    echo "FAIL launch: Doctor 선행 조건 미충족 -> 서버를 띄우지 않음"
    return 1
  fi

  cd "$ROOT" || return 1
  nohup node e2e/support/financeE2eServer.mjs >"$LOG" 2>&1 &
  PID=$!
  echo "$PID" >"$PIDFILE"
  echo "INFO launch: 기동 PID=$PID (pidfile: $PIDFILE)"

  local waited=0 code
  while [ "$waited" -lt "$READY_TIMEOUT" ]; do
    if ! kill -0 "$PID" 2>/dev/null; then
      echo "FAIL launch: 서버 프로세스가 종료됨 (로그: $LOG)"
      tail -5 "$LOG"
      return 1
    fi
    local lp
    lp="$(listener_pid)"
    if [ -n "$lp" ] && is_ours "$lp"; then
      code="$(curl -s -o /dev/null -w '%{http_code}' "http://localhost:$PORT/app")"
      if [ "$code" = "200" ]; then
        echo "PASS launch: 사용 가능 - listener PID=$lp(우리 프로세스 계열), GET /app 200"
        return 0
      fi
    fi
    if [ -n "$lp" ] && ! is_ours "$lp"; then
      echo "INFO launch: 포트 $PORT 리스너(PID=$lp)가 우리 프로세스가 아님 - 대기 중"
    fi
    sleep 1
    waited=$((waited + 1))
  done

  echo "FAIL launch: ${READY_TIMEOUT}s 안에 우리 서버가 $PORT에서 사용 가능 상태가 되지 않음"
  echo "INFO launch: 현재 리스너 -> $(port_listeners)"
  echo "INFO launch: 로그 tail -> $(tail -3 "$LOG" 2>/dev/null | tr '\n' ' ')"
  # 실패한 기동은 우리 PID만 정리한다.
  kill -TERM "$PID" 2>/dev/null
  return 1
}

cleanup() {
  if [ ! -f "$PIDFILE" ]; then
    echo "INFO cleanup: pidfile 없음 - 종료할 자기 프로세스 없음"
  else
    local pid cmd
    pid="$(cat "$PIDFILE")"
    cmd="$(tr '\0' ' ' <"/proc/$pid/cmdline" 2>/dev/null)"
    if [ -n "$cmd" ] && [[ "$cmd" == *financeE2eServer.mjs* ]]; then
      kill -TERM "$pid" 2>/dev/null
      for _ in 1 2 3 4 5 6 7 8 9 10; do
        kill -0 "$pid" 2>/dev/null || break
        sleep 1
      done
      if kill -0 "$pid" 2>/dev/null && tr '\0' ' ' <"/proc/$pid/cmdline" 2>/dev/null | grep -q financeE2eServer.mjs; then
        kill -KILL "$pid" 2>/dev/null
        echo "WARN cleanup: SIGTERM 무응답 -> 같은 PID에 SIGKILL"
      fi
      echo "INFO cleanup: PID=$pid 종료 요청 완료"
    else
      echo "INFO cleanup: PID=$pid 는 이미 없거나 financeE2eServer가 아님 - 건드리지 않음"
    fi
    rm -f "$PIDFILE"
  fi

  if [ -n "$(port_listeners)" ]; then
    echo "FAIL cleanup: 포트 $PORT 이 아직 점유됨 -> $(port_listeners)"
    return 1
  fi
  echo "PASS cleanup: 포트 $PORT 비어 있음"
  return 0
}

evidence() {
  local run="${1:-}"
  if [ -z "$run" ]; then
    echo "usage: $0 evidence <run-id>" >&2
    return 2
  fi
  local dir="$ART/$run"
  if [ ! -d "$dir" ]; then
    echo "FAIL evidence: $dir 없음" >&2
    return 1
  fi
  (cd "$dir" && find . -type f ! -name MANIFEST.sha256 -print0 | sort -z | xargs -0 sha256sum) >"$dir/MANIFEST.sha256"
  echo "PASS evidence: $dir/MANIFEST.sha256 ($(wc -l <"$dir/MANIFEST.sha256") files)"
}

case "${1:-}" in
  doctor) doctor ;;
  launch) launch ;;
  cleanup) cleanup ;;
  evidence) shift; evidence "$@" ;;
  *)
    echo "usage: $0 {doctor|launch|cleanup|evidence <run-id>}" >&2
    exit 2
    ;;
esac

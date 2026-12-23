# Finance FE Implementation Policy Guard

> Product/UX의 canonical source는 sibling repository인
> [`finance-harness-docs/service-policy/finance-product-policy.md`](../../finance-harness-docs/service-policy/finance-product-policy.md)와
> [`finance-ux-delta-auth-journal-handoff.md`](../../finance-harness-docs/service-policy/finance-ux-delta-auth-journal-handoff.md)다.
> 이 문서는 Finance FE의 route/navigation/accessibility/protected-contract 구현 guard만
> 소유하며 Product/UX 결정을 새로 만들거나 canonical contract를 복제하지 않는다.
> 새 화면이나 기능을 구현하기 전에 canonical source와 이 guard를 함께 확인한다.

## Primary IA

웹앱 P0의 Primary IA는 다음 두 개로 고정한다.

- 검토 (`/app` = 검토 시작, `/app/ask` = 내부 검토 결과)
- 저널

Home dashboard와 legacy three-destination navigation은 P0 Primary Surface로 복원하지
않는다. 사용자의 핵심 흐름은 `검토 → 판단 기록 → 복기 → 다음 검토 개선`이다.

## Adaptive Surface

- Phone은 단일 column과 검토/저널 2-item Bottom Navigation을 사용한다.
- Tablet Portrait는 phone frame으로 제한하지 않고 읽기 쉬운 단일 column을 사용한다.
- Tablet Landscape와 Desktop은 맥락이 필요한 화면에서만 최대 2개 major surface를 쓴다.
- 승인된 2-pane은 Journal List | Detail, Original Journal | Retrospective뿐이다.
- Review Question | Result 강제 2-pane, 3-pane, trading-terminal 밀도는 만들지 않는다.

## 시각 표기

사용자에게 보이는 날짜·시각 표기 규칙은 하나다. 규칙의 코드 소유자는 [`src/lib/date.ts`](../src/lib/date.ts)
한 곳이며, 화면 코드는 `Intl.DateTimeFormat`·`toLocale*`를 직접 부르지 않는다(`date.test.ts`가 소스를 대조한다).

| 항목        | 규칙                                                                                                                                                                                     |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 형태        | 정밀형과 기본형 두 가지다. 고르는 기준은 제품이 아니라 상황이다(Owner 2026-12-03, 디자인 규칙 Draft `docs/drafts/v1.1-date-display-tiers.md`)                                            |
| 정밀형      | ko `2026. 12. 03. 14:30`, 항상 연도를 붙인다. 날짜만이면 `2026. 12. 03.`                                                                                                                 |
| 기본형      | ko `12월 3일 (목) 14:30`, 기준 연도와 다르면 연도를 붙인다 `2025년 12월 3일 (수) 14:30`. 날짜만이면 `12월 3일 (목)`                                                                      |
| 시각        | ko는 두 형태 모두 24시간제 `HH:mm`(분까지, 초 없음). en은 locale 기본(AM/PM) 그대로 둔다                                                                                                 |
| 정밀형 적용 | 기록 시점 · 생성/수정 · 복기 저장 시각 · 검토 결과·맥락 시점(출처 기준일 포함) — 나중에 정확히 대조하는 곳                                                                               |
| 기본형 적용 | 저널 목록 행 · 최근 활동 — 빨리 훑고 넘기는 곳                                                                                                                                           |
| 형태 고르기 | 나중에 정확히 대조해야 하면 정밀형, 빨리 훑고 넘기는 곳이면 기본형. 두 기준에 다 걸리면 정밀형                                                                                           |
| 연도 판단   | 기본형에서 연도를 붙일지는 기준 연도와 비교해 정한다. 기준은 기록 시간대 우선, 기록 시간대가 없으면 서비스 기본 시간대(`DEFAULT_DISPLAY_TIME_ZONE`). 날짜만 있는 값은 서비스 기본 시간대 |
| 판단 필요   | en의 24시간 여부와 기본형 en 표기는 이번 결정 범위 밖이라 현행 유지                                                                                                                      |
| 읽는 시간대 | 기록 시점은 저장된 벽시계 그대로. instant(생성/수정·복기 저장)는 소속 기록의 시간대, 소속 기록이 없는 값(검토 결과·맥락 시점)은 서비스 기본 시간대(`DEFAULT_DISPLAY_TIME_ZONE`)          |
| 시간대 이름 | 화면에 노출하지 않는다(IANA·약어·오프셋 모두. F1-05 공통 AC 5)                                                                                                                           |
| 불변        | 저장 시각·도메인 값·`<time dateTime>` 원본은 바꾸지 않는다. 해석 불가 값은 던지지 않고 원문을 보인다                                                                                     |

## 화면 모드 (시스템/라이트/다크)

Product 정책에 화면 모드 규칙은 없다(무언급). 구현 guard는 다음 하나다.

- 기본은 시스템 설정(`prefers-color-scheme`) 추종이고, 앱 헤더의 화면 모드 선택(시스템/라이트/다크)이 이를 덮어쓴다.
- 선택은 이 브라우저의 `localStorage`(`finance-harness:theme`)에만 저장한다. 서버 API·계정 동기화를 만들지 않으며, 화면 문구도 "이 기기의 이 브라우저에만 저장"이라는 실제 동작만 말한다.
- 규칙의 코드 소유자는 [`src/theme/theme.ts`](../src/theme/theme.ts) 한 곳이고, `index.html`의 첫 페인트 인라인 스크립트가 같은 키·규칙을 복제한다(`theme.test.ts`가 대조).
- Dark 색 값은 Foundation v1.0.0 값을 그대로 쓴다.

## 금지 UI

다음과 같이 보이는 UI를 어떤 화면에서도 만들지 않는다:

- 매수 추천 UI
- 매도 추천 UI
- 목표가 추천 UI
- 손절가 추천 UI
- 수량 또는 비중 추천 UI
- 정책에 없는 투자 행동 CTA(정책에 명시되지 않은 임의의 실행 버튼)

`docs/nav-map.md`의 행동 라벨(관심/관망/매수/매도)은 **"기록용 선택"**이며, 실행
버튼처럼 강조하지 않는다.

## 감정 태그

감정 태그는 다음 5개로 고정한다. 추가/변경하지 않는다.

- FOMO
- 불안
- 확신
- 관망
- 혼란

코드에서는 `src/constants/policy.ts`의 `EMOTION_TAGS` 상수 하나만을 유일한 소스로
사용한다.

## Ask 답변 톤

검토 결과(`/app/ask`)의 AI 답변은 단정형("~입니다")이 아니라 **확인형**("~확인하세요")
톤을 유지한다.

## 디자인 판단 참조

디자인 판단의 출처와 빈칸을 모은 안내다. 값과 정책을 새로 정하지 않는다. 신규 기능과 제품 코드 반영 승인이 아니다.

| 항목                     | 정본                                                                                                                                                              | 비고                                               |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| 목적·사용자·업무 맥락    | `finance-harness-docs`의 `05-product-legal-ops/finance-product-marketing-context.md` §2~§8                                                                        | 위치만 안내한다                                    |
| 브랜드색·밀도 토큰       | `src/styles/globals.css`, design-system `docs/02-foundation.md` §2                                                                                                | 다시 고르지 않는다                                 |
| 정보 구조·주요 흐름      | 이 문서 "Primary IA", `docs/nav-map.md`                                                                                                                           | 메뉴 수를 바꾸려면 제품 결정이 먼저다              |
| 배치·반응형              | 이 문서 "Adaptive Surface", `src/constants/layout.ts`                                                                                                             | 두 면은 승인된 두 곳뿐이다                         |
| 문구                     | `finance-harness-docs`의 `05-product-legal-ops/finance-disclaimer-and-copy-guide.md`, design-system `docs/rules/ux-writing.md`                                    | 내부 운영 기준이니 지킨다. 법무 승인 문구는 아니다 |
| 피할 표현                | 이 문서 "금지 UI", `finance-harness-docs`의 `05-product-legal-ops/finance-disclaimer-and-copy-guide.md` §3·§9, `00-core/0-a-safety-core/00-service-policy.md` §11 | 거래 화면 같은 밀도도 만들지 않는다                |
| 움직임                   | design-system `docs/rules/motion.md` §1.12 "업무 화면"                                                                                                            | 이 제품만의 추가 기준은 기록 없음                  |
| 제품이 정할 수 있는 범위 | design-system `docs/11-integration-architecture.md` §1.3                                                                                                          | 공통 규칙은 옮기지 않는다                          |

### 채택과 기각의 근거

- 저널과 복기만 두 면을 쓰고 질문과 결과를 강제로 나누지 않는다. 기준은 "Adaptive Surface"다.
- 위 말고 여러 배치를 같은 조건에서 비교해 고른 기록은 없다(기록 없음).

### 결정 대기와 미검증

- 제품 Owner가 정할 것: 제품 성격, 제목 세기·그림·색 면적, 공간 리듬, 매매 권유 밖의 피할 인상. 근거가 없어 기록 없음으로 둔다.
- 지금 이름과 메뉴 2개를 유지한다.
- 확인할 불일치: 기록 이름은 `finance-harness-docs`의 `service-policy/finance-ux-delta-auth-journal-handoff.md` §2대로 "학습 노트"이고 화면도 같다. 같은 저장소의 문구 가이드에는 옛 표기 "공부 노트로 저장"이 남아 있다. 같은 표기가 `00-core/0-a-safety-core/00-service-policy.md` §11에도 남아 있다.
- 사용자 시험, 화면 낭독기, 실제 기기 확인은 하지 않았다(NOT_RUN).

## Capacitor / 배포 정책

- 공식 reverse-domain `appId`가 확정되기 전까지 `ios/`, `android/` 네이티브
  프로젝트를 생성하지 않는다. (`capacitor.config.ts` 참고)
- 프로덕션 빌드에서 로그가 항상 노출되지 않도록 `loggingBehavior`는 `'debug'`를
  유지한다 (`'production'` 금지 — 이름과 달리 빌드 타입과 무관하게 항상 로그를
  출력하는 옵션이기 때문).

## DEV 참조 인증·저널 생성 acceptance guard (STEP 11, DEV-only)

> Product/UX canonical은 `finance-harness-docs/service-policy/finance-product-policy.md`와
> `finance-ux-delta-auth-journal-handoff.md`다. Auth Entry는 OAuth-first이며 Login/Signup을
> 별도 primary journey로 나누지 않는다. 이 절은 DEV 검증용 구현 guard만 정의하고 canonical을
> 복제하지 않는다.

- 참조 패널(`VITE_FINANCE_REFERENCE_AUTH_ENABLED`), DEV 계정 생성
  (`VITE_FINANCE_REFERENCE_SIGNUP_ENABLED`), 저널 생성(`VITE_FINANCE_JOURNAL_CREATE_ENABLED`)은
  모두 기본 OFF다. 세 값은 `dev-acceptance` 빌드 모드(`pnpm build:dev-acceptance`)에서만 효력이 있다.
  분기 기준은 `import.meta.env.MODE`이며 `PROD`는 쓰지 않는다(acceptance 빌드도 `PROD=true`다).
  운영 빌드와 `pnpm dev`에서는 값과 무관하게 무효다.
- 계정 생성은 참조 패널 안에서만 노출되며 로그인 토큰을 발급하지 않는다. 운영 Auth Entry의
  OAuth-first 경로와 production 문구는 변하지 않는다.
- 액세스 토큰은 메모리에만 둔다(localStorage/sessionStorage 금지). 새로고침 후에는 재로그인한다.
- Finance API 기준 경로는 `VITE_FINANCE_API_BASE`로 정한다(기본 `/finance`, DEV `/api/finance`).
  same-origin 절대 경로만 허용하며 모든 빌드에 적용된다. 값이 잘못되면 `vite.config.ts`가 build를 실패시킨다.
  단일 원본은 `src/features/finance-api/financeApiBasePolicy.ts`(검증), `financeApiBase.ts`(상수)다.
- 가입 응답은 신규·기존 이메일 모두 202(접수 안내)다. 중복 가입 409 계약은 쓰지 않으며, FE는 409를
  일반 실패로 처리한다. 가입 429는 "요청이 많아요" 전용 안내를 쓰고 입력한 이메일을 유지한다.
- 열린 항목: 공개 DEV 배포 전에 workers.dev 가입·로그인 edge rate limit의 실제 적용을 확인한다
  ([ADR 0002](./adr/0002-finance-auth-rate-limit.md)). 상세는
  [`frontend-roadmap.md`](./frontend-roadmap.md)의 STEP 11 DEV-only acceptance slice를 본다.

# Finance Harness — 네비게이션 맵

> 현재 앱 화면·이동 관계의 canonical 문서다. 경로 문자열의 단일 원본은
> [`src/constants/routes.ts`](../src/constants/routes.ts), 제품 정책은
> [`finance-harness-docs/service-policy/finance-product-policy.md`](../../finance-harness-docs/service-policy/finance-product-policy.md),
> Auth·Journal·Review UX Delta는
> [`finance-ux-delta-auth-journal-handoff.md`](../../finance-harness-docs/service-policy/finance-ux-delta-auth-journal-handoff.md)가 소유한다.
> 이 문서는 FE route/navigation implementation guidance다.

## Primary IA

P0 Primary IA는 **검토 / 저널** 두 개다. `/app`은 Home dashboard가 아니라 검토 시작을
소유하고, `/app/ask`는 검토 결과를 유지하는 내부 route다. legacy three-destination
navigation은 current contract가 아니다.

`/app`의 최근 기록 영역은 로그인 사용자에게만 본인 Journal 최대 2건을 서버 순서대로
보여주는 **부분 개인화**다(RPL-455). 비로그인에는 예시 기록이 보이며, 예시 기록은 표시 전용이라
클릭해도 이동하지 않는다. 예시 질문 버튼은 검토 시작으로 그대로 동작한다. 인증 상태 확인 중·조회 중·0건·실패·인증 만료(401)는 각각 다른 상태다.
Home dashboard는 아직 아니다. 정본: finance-harness-docs
`service-policy/finance-ux-delta-auth-journal-handoff.md` 6A절.

```text
검토 → 판단 기록 → 복기 → 다음 검토 개선
```

## 화면과 라우트

| 화면 | 경로 | 역할 |
| --- | --- | --- |
| 검토 시작 | `/app` | 판단 전 질문을 시작하는 Primary Surface |
| 검토 결과 | `/app/ask?ref={opaque-ref}` | 질문은 현재 탭의 메모리에만 보관하는 내부 route. 새로고침 후에는 다시 시작 |
| 인증 진입 | `/auth` | App Bottom Navigation 없는 provider-neutral public Auth Entry. OAuth-first Product UX를 표현하지만 Shared Identity protocol/callback/session/Gateway는 소유하지 않음 |
| DEV 참조 로그인 | `/auth/login` | 개발 검증용 reference 로그인 화면. 이메일·비밀번호 입력, 하단에 가입 화면 링크. `/auth`는 이 화면으로 redirect (reference 모드에서만) |
| DEV 참조 가입 | `/auth/signup` | 개발 검증용 가입 화면. 이메일·비밀번호(규칙 상시 표시), 하단에 로그인 화면 링크. 가입 성공 시 로그인 화면으로 이동 |
| 온보딩 | `/app/onboarding` | 첫 진입 안내 |
| 저널 목록/빈 상태 | `/app/journal` | 판단·학습 기록 목록 |
| 판단 기록/학습 노트 작성 | `/app/journal/new?type=investment\|study` | Direct Entry에서 한 번 선택한 focused editor |
| 저널 상세 | `/app/journal/:id` | 저장된 원래 기록의 읽기 전용 view |
| 복기 | `/app/journal/:id/review` | 원래 기록을 바꾸지 않고 별도 복기를 작성하는 view |
| 기업 실적 조회 | `/app/analysis` | 종목코드·회계연도·기간으로 BE 실적 질의 결과(수치·출처·면책)를 확인하는 내부 route. Primary 탭이 아니며 메뉴 진입 링크는 아직 없다(직접 URL). RPL-300 1단계 |

공개 웹 `/:locale/*`와 루트 `/`→`/ko` 경계는
[`docs/route-architecture.md`](./route-architecture.md)를 따른다.

## Primary Navigation

`src/constants/navigation.ts`의 `BOTTOM_TABS`가 검토/저널 두 destination의 구조적 단일
원본이다. 표시 label은 ko/en dictionary에서 렌더 시점에 가져온다.

| Viewport | Primary navigation | Content contract |
| --- | --- | --- |
| Phone | 하단 검토/저널 | 단일 column. 검토 결과·작성·상세·복기는 context back navigation 사용 |
| Tablet Portrait | 상단 검토/저널 — 앱 헤더의 제품 이름·내비·로그인과 **한 줄** | 480px phone cap 없는 readable single column |
| Tablet Landscape | 좌측 rail 검토/저널 | 필요한 맥락에서만 2-pane |
| Desktop | 좌측 rail 검토/저널, Bottom Navigation 없음 | 최대 2 major surfaces |

Breakpoint·콘텐츠 폭 값은 [`src/constants/layout.ts`](../src/constants/layout.ts)가 명시한다
(768 / 1024 landscape / 1280, host 1360, 콘텐츠 660·760, 터치 44). Tablet 이상은 DOM도
내비가 본문 앞이고, Phone은 본문 뒤(하단)다. 모든 `/app` 화면 첫 포커스는 본문 건너뛰기 링크이고,
그 대상은 `<main id="main">`(`MAIN_LANDMARK_ID`)이다. 768 경계에서 내비가 다시 마운트돼도
직전에 내비 링크에 있던 포커스는 같은 탭으로 이어받는다.

상단 내비 viewport(`TOP_NAV_MEDIA_QUERY`: 768~1023, 1024~1279 세로)에서는 `TabLayout`이
내비를 앱 헤더 안(`HeaderNavSlotContext`)으로 옮겨 **제품 이름 → 내비 → 로그인** 한 줄을
만든다(DOM 순서 = 시각 순서). 내비는 자체 막대를 갖지 않고, 계약(`BOTTOM_TABS`·`aria-current`·
단일 `<nav>`·본문 건너뛰기)은 그대로다. 헤더 밖 내비는 Phone 하단과 rail(1024 가로·1280+)뿐이다.

2-pane 저널 상세 열은 pane이 넓어져도 최대 720(`JOURNAL_DETAIL_MAX_WIDTH_PX`, padding 포함)에서
가운데에 묶는다. 1280+ 검토 결과의 보조 열은 보이는 높이(100dvh − 헤더 − 여백)를 넘으면 열 안에서
스크롤하고, 뒤로·"검토" 머리 줄은 본문 열 기준으로 정렬한다.

Tablet Portrait·Landscape·Desktop에서는 저널 목록뿐 아니라 저널 신규·상세·복기 화면에도
동일한 `BOTTOM_TABS` 기반 검토/저널 primary navigation을 유지한다. Phone의 내부 결과·작성·
상세·복기 화면은 context navigation을 사용하고 Bottom Navigation을 노출하지 않는다.

승인된 2-pane은 Journal List | Detail과 Original Journal | Retrospective뿐이다. Review
Question | Result를 강제 2-pane으로 만들거나 3-pane을 만들지 않는다.

## 이동 관계

| 출발 | 트리거 | 도착 |
| --- | --- | --- |
| 온보딩 | 시작 CTA | 검토 시작 |
| 검토 시작 | 질문 제출 | 검토 결과 |
| 검토 시작 | Primary navigation `저널` | 저널 목록 |
| 검토 결과 | 다시 검토 | 검토 시작 |
| 검토 결과 | 판단/학습 기록으로 이어가기 | 기록 작성 |
| 기록 작성 | 저장 성공 | 생성된 저널 상세 |
| 기록 작성 | 뒤로 | 검토 결과 또는 이전 화면 |
| 저널 목록 | 기록 선택 | 저널 상세 |
| 저널 상세 | 복기하기 | 복기 |
| 복기 | 저장 성공 또는 뒤로 | 저널 상세 |
| 저널 Primary navigation | `검토` | 검토 시작 |

라우트 이동은 `src/constants/routes.ts`의 상수와 builder만 사용하며 component에 경로
문자열을 하드코딩하지 않는다.

## 정책 가드

- 추천·예측·목표가·손절가·수량·비중·position sizing UI를 만들지 않는다.
- 검토 결과는 확인형 문체를 유지한다.
- 행동 label은 관심/관망/매수/매도 기록용 선택이며 실행 CTA처럼 강조하지 않는다.
- 감정 tag는 FOMO/불안/확신/관망/혼란만 사용한다.
- AI 결과 전체 자동 저장 expectation을 만들지 않는다.
- 복기는 Original Journal을 덮어쓰지 않는다.

/**
 * RPL-300 DART 기업 실적 조회·해석 API v1의 프론트엔드 미러 타입.
 * 정본: finance-harness-be `docs/contracts/dart-earnings-interpretation-v1.md` (PR #39, HEAD 82e90f9).
 * 필드 이름과 의미를 그대로 따른다. 계약을 바꾸면 이 파일을 먼저 맞춘다.
 *
 * 규칙 (스키마 계약):
 * - `null`은 결측·실패다. 0이 아니며 화면에서는 "미확인"으로 표시한다.
 * - 기간 객체(`previousQuarter`, `priorYear`)가 `null`이면 그 기간은 조회되지 않은 것이다.
 * - `status`가 OK·PARTIAL이 아니면 그 기간의 수치는 전부 `null`이다. PARTIAL은 있는 값만 채우고 없는 값은 `null`이다.
 * - 최상위 `status`는 `current.status`와 같은 값으로 취급한다(FE 테스트 fixture도 같은 규칙).
 * - 기간 라벨은 `valueScope`·`fiscalQuarter`로 만든다. 예: H1 보고서 = QUARTER_3M + Q2 → "2026 Q2 (3개월)".
 * - 퍼센트 지표는 최상위가 아니라 `metrics` 객체 안에 있다.
 * - `basis`는 요청 필드이며 기간 객체에는 없다. 표시에는 호출부가 요청값을 넘긴다.
 * - 순이익 필드는 스키마에 없으므로 화면에 순이익 행을 만들지 않는다.
 */

/** 계약의 `status` 값 + `PARTIAL`. `UNKNOWN`은 계약에 없는 값을 받았을 때 FE가 쓰는 대체값이다. */
export type DartResultStatus =
  | 'OK'
  | 'PARTIAL'
  | 'NO_DATA'
  | 'LIMIT_EXCEEDED'
  | 'KEY_ERROR'
  | 'INVALID_REQUEST'
  | 'UNKNOWN_COMPANY'
  | 'UNSUPPORTED_CURRENCY'
  | 'UPSTREAM_MAINTENANCE'
  | 'UPSTREAM_ERROR'
  | 'DATA_SOURCE_NOT_CONFIGURED'
  | 'UNKNOWN';

export type DartPeriod = 'Q1' | 'H1' | 'Q3' | 'ANNUAL';

/** 금액이 덮는 기간 범위. QUARTER_3M은 3개월, ANNUAL_12M은 12개월 금액이다. */
export type DartValueScope = 'QUARTER_3M' | 'ANNUAL_12M';

/** 기간 라벨용 분기. 연간 보고서는 null이다. */
export type DartFiscalQuarter = 'Q1' | 'Q2' | 'Q3';

export type DartBasis = 'CONSOLIDATED' | 'SEPARATE';

/** 요청 본문. `basis`를 생략하면 서버가 CONSOLIDATED로 본다. */
export interface DartEarningsRequest {
  stockCode: string;
  bsnsYear: number;
  period: DartPeriod;
  basis?: DartBasis;
}

export interface DartPeriodFigures {
  status: DartResultStatus;
  /** 회계연도. */
  bsnsYear: number;
  period: DartPeriod;
  valueScope: DartValueScope;
  fiscalQuarter: DartFiscalQuarter | null;
  /** 보고서명(출처 메타, 40자 이하). 정제에 실패하면 null. 기간 라벨로 쓰지 않는다. */
  reportedPeriodLabel: string | null;
  /** 접수번호, 14자리. */
  rceptNo: string | null;
  /** 접수일, `YYYY-MM-DD`. */
  rceptDate: string | null;
  originalUrl: string | null;
  revenueKrw: number | null;
  /** 음수는 영업손실이다. */
  operatingProfitKrw: number | null;
  notes: string[];
}

/** 퍼센트 지표. 소수 둘째 자리. 결측은 null. */
export interface DartMetrics {
  operatingMarginPct: number | null;
  revenueQoqPct: number | null;
  operatingProfitQoqPct: number | null;
  revenueYoyPct: number | null;
  operatingProfitYoyPct: number | null;
}

export type DartInterpretationStatus =
  'GENERATED' | 'SKIPPED' | 'UNAVAILABLE' | 'OMITTED_NUMERIC_MISMATCH' | 'OMITTED_POLICY_VIOLATION';

/** 해석 문장. 계산 결과가 아니라 설명이다. `GENERATED`일 때만 `text`가 있다. */
export interface DartInterpretation {
  status: DartInterpretationStatus;
  text: string | null;
}

export interface DartEarningsAnalysis {
  status: DartResultStatus;
  /** 면책 문구. 모든 응답에 있으며 생략하지 않는다. */
  disclaimer: string;
  request: DartEarningsRequest;
  currency: 'KRW' | null;
  disclosureStatus: 'CONFIRMED' | null;
  current: DartPeriodFigures | null;
  previousQuarter: DartPeriodFigures | null;
  priorYear: DartPeriodFigures | null;
  metrics: DartMetrics | null;
  notes: string[];
  /** 조회 시각, KST ISO-8601 (`+09:00`). */
  retrievedAtKst: string | null;
  interpretation: DartInterpretation;
}

/** 화면 전용: 조회 단계 진행 UI. 스키마에는 단계 정보가 없어 화면 상태로만 쓴다. */
export type RetrievalStage = 'fetch' | 'normalize' | 'calculate';

export type RetrievalStageStatus = 'pending' | 'running' | 'done' | 'failed';

export interface RetrievalStep {
  stage: RetrievalStage;
  status: RetrievalStageStatus;
}

/** 화면 전용: 사실/계산/해석 구분 항목. 해석은 AI가 만들며 스키마 밖이다. */
export type ClaimKind = 'fact' | 'calculation' | 'interpretation';

export interface AnalysisClaim {
  kind: ClaimKind;
  text: string;
}

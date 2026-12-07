/**
 * RPL-298 DART 실적 분석 출력 스키마의 프론트엔드 미러 타입.
 * 원본: finance-harness-be#38 (HEAD e4eaf56). 필드 이름과 의미를 그대로 따른다.
 *
 * 규칙 (스키마 계약):
 * - `null`은 결측·실패다. 0이 아니며 화면에서는 "미확인"으로 표시한다.
 * - 기간 객체(`previousQuarter`, `priorYear`)가 `null`이면 그 기간은 조회되지 않은 것이다.
 * - `status`가 OK가 아니면 그 기간의 수치는 전부 `null`이다.
 * - 보고서의 `revenueKrw`·`operatingProfitKrw`는 해당 분기 3개월 금액이다(H1·Q3 포함).
 * - 순이익 필드는 스키마에 없으므로 화면에 순이익 행을 만들지 않는다.
 */

export type DartResultStatus =
  | 'OK'
  | 'NO_DATA'
  | 'LIMIT_EXCEEDED'
  | 'KEY_ERROR'
  | 'INVALID_REQUEST'
  | 'UNKNOWN_COMPANY'
  | 'UPSTREAM_ERROR'
  | 'UNKNOWN';

export type DartPeriod = 'Q1' | 'H1' | 'Q3' | 'ANNUAL';

export type DartBasis = 'CONSOLIDATED' | 'SEPARATE';

export interface DartPeriodFigures {
  status: DartResultStatus;
  bsnsYear: number;
  period: DartPeriod;
  basis: DartBasis;
  /** 보고서명(출처 메타). 기간 라벨로 쓰지 않는다. */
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

export interface DartEarningsAnalysis {
  status: DartResultStatus;
  corpCode: string | null;
  currency: 'KRW';
  disclosureStatus: 'CONFIRMED';
  current: DartPeriodFigures;
  previousQuarter: DartPeriodFigures | null;
  priorYear: DartPeriodFigures | null;
  /** 소수 둘째 자리. */
  operatingMarginPct: number | null;
  revenueQoqPct: number | null;
  operatingProfitQoqPct: number | null;
  revenueYoyPct: number | null;
  operatingProfitYoyPct: number | null;
  notes: string[];
  /** 조회 시각, KST ISO-8601 (`+09:00`). */
  retrievedAtKst: string;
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

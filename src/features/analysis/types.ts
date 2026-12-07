/**
 * RPL-298 DART 실적 분석 출력 스키마의 프론트엔드 미러 타입.
 * 원본: finance-harness-be#38 (HEAD e4eaf56). 필드 이름과 의미를 그대로 따른다.
 *
 * 규칙 (스키마 계약):
 * - `null`/누락은 결측·실패다. 0이 아니며 화면에서는 "미확인"으로 표시한다.
 * - `status`가 OK가 아니면 그 기간의 수치는 전부 null이다.
 * - 순이익 필드는 스키마에 없으므로 화면에 순이익 행을 만들지 않는다.
 * - 잠정 여부는 현재 스키마상 항상 CONFIRMED다.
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
  reportedPeriodLabel?: string;
  /** 접수번호, 14자리. */
  rceptNo?: string;
  /** 접수일, `YYYY-MM-DD`. */
  rceptDate?: string;
  originalUrl?: string;
  revenueKrw?: number;
  /** 음수는 영업손실이다. */
  operatingProfitKrw?: number;
  notes: string[];
}

export interface DartEarningsAnalysis {
  status: DartResultStatus;
  corpCode?: string;
  currency: 'KRW';
  disclosureStatus: 'CONFIRMED';
  current: DartPeriodFigures;
  previousQuarter?: DartPeriodFigures;
  priorYear?: DartPeriodFigures;
  /** 소수 둘째 자리. */
  operatingMarginPct?: number;
  revenueQoqPct?: number;
  operatingProfitQoqPct?: number;
  revenueYoyPct?: number;
  operatingProfitYoyPct?: number;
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

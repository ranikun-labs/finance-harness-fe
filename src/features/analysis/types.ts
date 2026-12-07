/**
 * 분석 결과 표시용 임시 타입.
 *
 * RPL-298(DART 조회·결정적 계산)의 출력 스키마가 확정되면 이 파일을 맞춘다.
 * 지금은 작업 오더(RPL-299)에 적힌 필드로만 정의했다. 값이 없을 때는 `value: null`로
 * 두며, 화면은 이를 0이나 추정값으로 바꿔 보여주지 않는다.
 */

/** 연결/별도 재무제표 구분. */
export type FinancialBasis = 'consolidated' | 'separate';

/** 잠정(공시 정정 가능) / 확정 구분. */
export type ReportStatus = 'preliminary' | 'confirmed';

/** 출처 블록에 필요한 공시 원문 정보. 조회 시각은 KST 기준 ISO-8601 instant다. */
export interface SourceRef {
  receiptNumber: string;
  /** 접수일, `YYYY-MM-DD`. */
  receiptDate: string;
  sourceUrl: string;
  /** 조회 시각, ISO-8601 instant (예: `2026-12-07T10:30:00+09:00`). */
  retrievedAt: string;
}

export type MetricUnit = 'KRW_EOK' | 'PERCENT';

export interface MetricValue {
  value: number | null;
  unit: MetricUnit;
}

export interface PeriodRow {
  /** 표시용 기간 라벨. 예: `2026 3Q`. */
  period: string;
  basis: FinancialBasis;
  status: ReportStatus;
  revenue: MetricValue;
  operatingIncome: MetricValue;
  operatingMargin: MetricValue;
  /** 전분기 대비 매출 변화율(계산값). */
  revenueQoq: MetricValue;
  /** 전년 동기 대비 매출 변화율(계산값). */
  revenueYoy: MetricValue;
  source: SourceRef;
}

export interface DisclosureItem {
  /** `YYYY-MM-DD` */
  receiptDate: string;
  title: string;
  receiptNumber: string;
  sourceUrl: string;
}

/** 사실은 공시 원문, 계산은 코드 산출값, 해석은 AI 설명이다. 구분 없이 섞지 않는다. */
export type ClaimKind = 'fact' | 'calculation' | 'interpretation';

export interface AnalysisClaim {
  kind: ClaimKind;
  text: string;
}

export interface AnalysisResult {
  companyName: string;
  periods: PeriodRow[];
  disclosures: DisclosureItem[];
  claims: AnalysisClaim[];
}

export type RetrievalStage = 'fetch' | 'normalize' | 'calculate';

export type RetrievalStageStatus = 'pending' | 'running' | 'done' | 'failed';

export interface RetrievalStep {
  stage: RetrievalStage;
  status: RetrievalStageStatus;
}

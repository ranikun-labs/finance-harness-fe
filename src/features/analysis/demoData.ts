import type {
  AnalysisClaim,
  DartEarningsAnalysis,
  DartPeriodFigures,
  RetrievalStep,
} from '@/features/analysis/types';

/**
 * 예시 데이터. 실제 기업·공시·수치가 아니다. 화면 구조와 표기 규칙을 검증하기 위한 값이다.
 * 실데이터 연결은 RPL-300에서 한다.
 */
const URL_BASE = 'https://example.invalid/disclosure';

const current: DartPeriodFigures = {
  status: 'OK',
  bsnsYear: 2026,
  period: 'Q3',
  basis: 'CONSOLIDATED',
  reportedPeriodLabel: '분기보고서 (2026.09)',
  rceptNo: '20261114000002',
  rceptDate: '2026-11-14',
  originalUrl: `${URL_BASE}/20261114000002`,
  revenueKrw: 118_020_000_000,
  operatingProfitKrw: -2_150_000_000,
  notes: [],
};

const previousQuarter: DartPeriodFigures = {
  status: 'OK',
  bsnsYear: 2026,
  period: 'H1',
  basis: 'CONSOLIDATED',
  reportedPeriodLabel: '반기보고서 (2026.06)',
  rceptNo: '20260814000001',
  rceptDate: '2026-08-14',
  originalUrl: `${URL_BASE}/20260814000001`,
  revenueKrw: 123_450_000_000,
  operatingProfitKrw: 21_040_000_000,
  notes: [],
};

const priorYear: DartPeriodFigures = {
  status: 'NO_DATA',
  bsnsYear: 2025,
  period: 'Q3',
  basis: 'CONSOLIDATED',
  notes: ['전년 동기 공시 데이터가 없습니다.'],
};

export const DEMO_ANALYSIS: DartEarningsAnalysis = {
  status: 'OK',
  corpCode: '00000000',
  currency: 'KRW',
  disclosureStatus: 'CONFIRMED',
  current,
  previousQuarter,
  priorYear,
  operatingMarginPct: -1.82,
  revenueQoqPct: -4.4,
  revenueYoyPct: 6.1,
  notes: ['예시 데이터입니다.'],
  retrievedAtKst: '2026-12-07T10:30:00+09:00',
};

export const DEMO_RETRIEVAL_STEPS: RetrievalStep[] = [
  { stage: 'fetch', status: 'done' },
  { stage: 'normalize', status: 'done' },
  { stage: 'calculate', status: 'failed' },
];

export const DEMO_CLAIMS: AnalysisClaim[] = [
  { kind: 'fact', text: '2026 Q3 매출액은 118.0억 원으로 공시되었습니다.' },
  { kind: 'calculation', text: '매출액의 전분기 대비 변화율은 -4.4%입니다(스키마 계산값).' },
  {
    kind: 'interpretation',
    text: '매출 감소가 일시적인지는 다음 분기 공시를 함께 보고 확인하세요.',
  },
];

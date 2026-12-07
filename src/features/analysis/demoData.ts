import type { AnalysisResult, RetrievalStep } from '@/features/analysis/types';

/**
 * 예시 데이터. 실제 기업·공시·수치가 아니다. 화면 구조와 표기 규칙을 검증하기 위한 값이다.
 * 실데이터 연결은 RPL-298(조회)·RPL-300(연결) 이후에 한다.
 */
const SOURCE_BASE = 'https://example.invalid/disclosure';

export const DEMO_ANALYSIS: AnalysisResult = {
  companyName: '예시 기업 A',
  periods: [
    {
      period: '2026 2Q',
      basis: 'consolidated',
      status: 'confirmed',
      revenue: { value: 1234.5, unit: 'KRW_EOK' },
      operatingIncome: { value: 210.4, unit: 'KRW_EOK' },
      operatingMargin: { value: 17, unit: 'PERCENT' },
      revenueQoq: { value: 4.2, unit: 'PERCENT' },
      revenueYoy: { value: 11.8, unit: 'PERCENT' },
      source: {
        receiptNumber: '20260814000001',
        receiptDate: '2026-08-14',
        sourceUrl: `${SOURCE_BASE}/20260814000001`,
        retrievedAt: '2026-12-07T10:30:00+09:00',
      },
    },
    {
      period: '2026 3Q',
      basis: 'consolidated',
      status: 'preliminary',
      revenue: { value: 1180.2, unit: 'KRW_EOK' },
      operatingIncome: { value: null, unit: 'KRW_EOK' },
      operatingMargin: { value: null, unit: 'PERCENT' },
      revenueQoq: { value: -4.4, unit: 'PERCENT' },
      revenueYoy: { value: 6.1, unit: 'PERCENT' },
      source: {
        receiptNumber: '20261114000002',
        receiptDate: '2026-11-14',
        sourceUrl: `${SOURCE_BASE}/20261114000002`,
        retrievedAt: '2026-12-07T10:31:00+09:00',
      },
    },
  ],
  disclosures: [
    {
      receiptDate: '2026-11-14',
      title: '분기보고서 (2026.09)',
      receiptNumber: '20261114000002',
      sourceUrl: `${SOURCE_BASE}/20261114000002`,
    },
    {
      receiptDate: '2026-08-14',
      title: '분기보고서 (2026.06)',
      receiptNumber: '20260814000001',
      sourceUrl: `${SOURCE_BASE}/20260814000001`,
    },
  ],
  claims: [
    { kind: 'fact', text: '2026년 3분기 매출액은 1,180.2억 원으로 공시되었습니다.' },
    {
      kind: 'calculation',
      text: '3분기 매출액의 전분기 대비 변화율은 -4.4%입니다(2분기 1,234.5억 원 기준).',
    },
    {
      kind: 'interpretation',
      text: '매출 감소가 일시적인지 확인하려면 3분기 영업이익이 공시될 때까지 기다려 보세요.',
    },
  ],
};

export const DEMO_RETRIEVAL_STEPS: RetrievalStep[] = [
  { stage: 'fetch', status: 'done' },
  { stage: 'normalize', status: 'done' },
  { stage: 'calculate', status: 'failed' },
];

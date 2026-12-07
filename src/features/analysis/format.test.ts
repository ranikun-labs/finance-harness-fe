import { describe, expect, it } from 'vitest';

import { DEMO_ANALYSIS } from '@/features/analysis/demoData';
import {
  figureKrw,
  formatEok,
  formatPct,
  krwToEok,
  periodParts,
  safeSourceUrl,
} from '@/features/analysis/format';

describe('원 → 억 원 변환 (표시 변환만)', () => {
  it('리터럴 값으로 단언한다', () => {
    expect(formatEok(krwToEok(118_020_000_000) ?? NaN)).toBe('1,180.2');
    expect(formatEok(krwToEok(-2_150_000_000) ?? NaN)).toBe('-21.5');
    expect(formatEok(krwToEok(123_450_000_000) ?? NaN)).toBe('1,234.5');
  });

  it('결측은 null이며 0으로 바뀌지 않는다', () => {
    expect(krwToEok(null)).toBeNull();
    expect(figureKrw({ ...DEMO_ANALYSIS.current, revenueKrw: null }, 'revenueKrw')).toBeNull();
  });

  it('status가 OK가 아니면 값이 있어도 null이다', () => {
    expect(DEMO_ANALYSIS.priorYear).not.toBeNull();
    expect(figureKrw(DEMO_ANALYSIS.priorYear, 'revenueKrw')).toBeNull();
    expect(figureKrw(null, 'revenueKrw')).toBeNull();
  });
});

describe('퍼센트 기준 기간', () => {
  it('기준 기간이 모두 OK일 때만 표시한다', () => {
    expect(formatPct(-4.4, DEMO_ANALYSIS.current, DEMO_ANALYSIS.previousQuarter)).toBe('-4.4%');
  });

  it('전년 동기가 NO_DATA면 전년 대비 수치는 null이다', () => {
    expect(formatPct(6.1, DEMO_ANALYSIS.current, DEMO_ANALYSIS.priorYear)).toBeNull();
  });

  it('기준 기간이 null(조회되지 않음)이면 null이다', () => {
    expect(formatPct(-4.4, DEMO_ANALYSIS.current, null)).toBeNull();
  });
});

describe('기간 라벨', () => {
  it('H1은 2분기, Q3는 3분기이며 3개월 금액으로 표시한다', () => {
    expect(periodParts(DEMO_ANALYSIS.previousQuarter!)).toEqual({
      year: '2026',
      quarter: 'Q2',
      months: '3',
    });
    expect(periodParts(DEMO_ANALYSIS.current)).toEqual({
      year: '2026',
      quarter: 'Q3',
      months: '3',
    });
  });
});

describe('출처 링크 허용 목록', () => {
  it('https + dart.fss.or.kr만 통과한다', () => {
    expect(safeSourceUrl('https://dart.fss.or.kr/dsaf001/main.do?rcpNo=1')).toBe(
      'https://dart.fss.or.kr/dsaf001/main.do?rcpNo=1',
    );
    expect(safeSourceUrl('https://dart.fss.or.kr.example.com/x')).toBeNull();
    expect(safeSourceUrl('http://dart.fss.or.kr/x')).toBeNull();
    expect(safeSourceUrl('javascript:alert(1)')).toBeNull();
    expect(safeSourceUrl(null)).toBeNull();
  });
});

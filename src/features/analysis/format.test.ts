import { describe, expect, it } from 'vitest';

import { DEMO_CURRENT, DEMO_PREVIOUS_QUARTER, DEMO_PRIOR_YEAR } from '@/features/analysis/demoData';
import {
  figureKrw,
  formatEok,
  formatPct,
  krwToEok,
  periodLabelParts,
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
    expect(figureKrw({ ...DEMO_CURRENT, revenueKrw: null }, 'revenueKrw')).toBeNull();
  });

  it('status가 OK가 아니면 값이 있어도 null이다', () => {
    expect(DEMO_PRIOR_YEAR).not.toBeNull();
    expect(figureKrw(DEMO_PRIOR_YEAR, 'revenueKrw')).toBeNull();
    expect(figureKrw(null, 'revenueKrw')).toBeNull();
  });
});

describe('퍼센트 기준 기간', () => {
  it('기준 기간이 모두 OK일 때만 표시한다', () => {
    expect(formatPct(-4.4, DEMO_CURRENT, DEMO_PREVIOUS_QUARTER)).toBe('-4.4%');
  });

  it('전년 동기가 NO_DATA면 전년 대비 수치는 null이다', () => {
    expect(formatPct(6.1, DEMO_CURRENT, DEMO_PRIOR_YEAR)).toBeNull();
  });

  it('기준 기간이 null(조회되지 않음)이면 null이다', () => {
    expect(formatPct(-4.4, DEMO_CURRENT, null)).toBeNull();
  });
});

describe('기간 라벨 (valueScope·fiscalQuarter 기준)', () => {
  it('H1 보고서는 Q2 3개월 금액이다', () => {
    expect(periodLabelParts(DEMO_PREVIOUS_QUARTER!)).toEqual({
      kind: 'quarter',
      year: '2026',
      quarter: 'Q2',
      months: '3',
    });
  });

  it('연간 금액은 연간 라벨이다', () => {
    const annual = {
      ...DEMO_CURRENT,
      valueScope: 'ANNUAL_12M' as const,
      fiscalQuarter: null,
    };
    expect(periodLabelParts(annual)).toEqual({ kind: 'annual', year: '2026' });
  });

  it('fiscalQuarter가 null인 분기 금액은 분기 미확인이다', () => {
    expect(periodLabelParts({ ...DEMO_CURRENT, fiscalQuarter: null })).toEqual({
      kind: 'unknown',
      year: '2026',
    });
  });
});

describe('PARTIAL 상태', () => {
  it('PARTIAL은 있는 값만 채우고 없는 값은 null이다', () => {
    const partial = {
      ...DEMO_CURRENT,
      status: 'PARTIAL' as const,
      operatingProfitKrw: null,
    };
    expect(figureKrw(partial, 'revenueKrw')).toBe(118_020_000_000);
    expect(figureKrw(partial, 'operatingProfitKrw')).toBeNull();
  });

  it('PARTIAL 기간은 퍼센트 기준이 되지 않는다(전 기간 OK 필요)', () => {
    const partial = { ...DEMO_PREVIOUS_QUARTER!, status: 'PARTIAL' as const };
    expect(formatPct(-4.4, DEMO_CURRENT, partial)).toBeNull();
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

  it('userinfo와 명시 포트가 있으면 거부하고, 통과한 값은 정규화된 href다', () => {
    expect(safeSourceUrl('https://user:pw@dart.fss.or.kr/x')).toBeNull();
    expect(safeSourceUrl('https://user@dart.fss.or.kr/x')).toBeNull();
    expect(safeSourceUrl('https://dart.fss.or.kr:8443/x')).toBeNull();
    expect(safeSourceUrl('https://DART.fss.or.kr/x')).toBe('https://dart.fss.or.kr/x');
  });

  // URL 파서는 기본 포트(443)와 빈 포트(`:`)를 port `''`로 정규화해 버린다.
  // 입력에 포트를 명시했으면 기본 포트여도 거부해야 한다(RPL-308 N4).
  it('기본 포트(:443)나 빈 포트(:)를 명시한 URL도 거부한다', () => {
    expect(safeSourceUrl('https://dart.fss.or.kr:443/x')).toBeNull();
    expect(safeSourceUrl('https://dart.fss.or.kr:/x')).toBeNull();
    expect(safeSourceUrl('https://dart.fss.or.kr:443?rcpNo=1')).toBeNull();
  });

  it('통과한 값은 입력 문자열이 아니라 정규화된 href를 돌려준다', () => {
    expect(safeSourceUrl('https://DART.fss.or.kr/dsaf001/main.do?rcpNo=1#top')).toBe(
      'https://dart.fss.or.kr/dsaf001/main.do?rcpNo=1#top',
    );
  });
});

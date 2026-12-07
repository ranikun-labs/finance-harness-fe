import type { DartPeriod, DartPeriodFigures } from '@/features/analysis/types';

const EOK_FORMAT = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 });
const PCT_FORMAT = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 });
const DART_HOST = 'dart.fss.or.kr';

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/**
 * 결측 처리의 단일 원본. 값이 없거나 기간이 조회되지 않았거나 status가 OK가 아니면 `null`을 돌려준다.
 * 호출부는 `null`을 "미확인"으로 표시하며 0으로 바꾸지 않는다.
 */
export function figureKrw(
  figures: DartPeriodFigures | null | undefined,
  field: 'revenueKrw' | 'operatingProfitKrw',
): number | null {
  if (!figures || figures.status !== 'OK') return null;
  const value = figures[field];
  return isNumber(value) ? value : null;
}

/** 원 단위 → 억 원 숫자(표시 변환만). 결측이면 `null`. */
export function krwToEok(krw: number | null): number | null {
  return krw === null ? null : krw / 100_000_000;
}

/** 억 원 숫자 → 표시 문자열(`1,180.2`). 단위 텍스트는 호출부가 헤더·제목에 붙인다. */
export function formatEok(eok: number): string {
  return EOK_FORMAT.format(eok);
}

/**
 * 퍼센트 표시. 기준 기간(anchors)이 모두 조회되고 OK일 때만 보인다. 하나라도 아니면 `null`(미확인).
 * 예: 전년 동기 대비는 현재 기간과 전년 동기 기간 둘 다 OK여야 한다.
 */
export function formatPct(
  pct: number | null,
  ...anchors: (DartPeriodFigures | null)[]
): string | null {
  if (!isNumber(pct)) return null;
  if (anchors.some((anchor) => !anchor || anchor.status !== 'OK')) return null;
  return `${PCT_FORMAT.format(pct)}%`;
}

const QUARTER_NAME: Record<DartPeriod, string> = { Q1: 'Q1', H1: 'Q2', Q3: 'Q3', ANNUAL: 'FY' };

/**
 * 기간 라벨용 부분값. DART 분기 보고서 금액은 3개월 금액이므로 H1은 2분기, Q3는 3분기다.
 * 보고서명(`reportedPeriodLabel`)은 기간 라벨이 아니라 출처 메타로만 쓴다.
 */
export function periodParts(figures: DartPeriodFigures): {
  year: string;
  quarter: string;
  months: string;
} {
  return {
    year: String(figures.bsnsYear),
    quarter: QUARTER_NAME[figures.period],
    months: figures.period === 'ANNUAL' ? '12' : '3',
  };
}

/**
 * 출처 링크 허용 목록. https이고 호스트가 dart.fss.or.kr인 URL만 그대로 돌려준다. 그 밖은 `null`(링크 없음).
 */
export function safeSourceUrl(url: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname === DART_HOST ? url : null;
  } catch {
    return null;
  }
}

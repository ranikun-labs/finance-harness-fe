import type { DartPeriodFigures } from '@/features/analysis/types';

const EOK_FORMAT = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 });
const PCT_FORMAT = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 });
const DART_HOST = 'dart.fss.or.kr';

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/**
 * 결측 처리의 단일 원본. 기간이 없거나 status가 OK·PARTIAL이 아니거나 값이 없으면 `null`을 돌려준다.
 * PARTIAL은 있는 값만 채운다. 호출부는 `null`을 "미확인"으로 표시하며 0으로 바꾸지 않는다.
 */
export function figureKrw(
  figures: DartPeriodFigures | null | undefined,
  field: 'revenueKrw' | 'operatingProfitKrw',
): number | null {
  if (!figures || (figures.status !== 'OK' && figures.status !== 'PARTIAL')) return null;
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

/**
 * 기간 라벨 부분값. `valueScope`·`fiscalQuarter`로만 만든다(보고서명·period 코드 아님).
 * 분기 금액은 `{ quarter: "Q2", months: "3" }`, 연간 금액은 `{ annual: true }`다.
 */
export type PeriodLabelParts =
  | { kind: 'quarter'; year: string; quarter: string; months: '3' }
  | { kind: 'annual'; year: string }
  | { kind: 'unknown'; year: string };

export function periodLabelParts(figures: DartPeriodFigures): PeriodLabelParts {
  const year = String(figures.bsnsYear);
  if (figures.valueScope === 'ANNUAL_12M') return { kind: 'annual', year };
  if (figures.fiscalQuarter === null) return { kind: 'unknown', year };
  return { kind: 'quarter', year, quarter: figures.fiscalQuarter, months: '3' };
}

/**
 * 출처 링크 허용 목록. https이고 호스트가 dart.fss.or.kr인 URL만 돌려준다(정규화된 `href`).
 * userinfo(`user@`)와 명시 포트는 거부한다. 그 밖은 `null`(링크 없음).
 */
export function safeSourceUrl(url: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    // `URL.port`는 기본 포트(:443)와 빈 포트(:)를 ''로 정규화한다. 입력 authority를 직접 본다.
    const authority = /^https:\/\/([^/?#\s]*)/i.exec(url.trim())?.[1] ?? '';
    const explicitPort = /:\d*$/.test(authority);
    const allowed =
      parsed.protocol === 'https:' &&
      parsed.hostname === DART_HOST &&
      parsed.username === '' &&
      parsed.password === '' &&
      parsed.port === '' &&
      !explicitPort &&
      !authority.includes('@');
    return allowed ? parsed.href : null;
  } catch {
    return null;
  }
}

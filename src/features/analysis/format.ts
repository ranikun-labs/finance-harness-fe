const KRW_EOK_FORMAT = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 });
const PLAIN_FORMAT = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 });

/**
 * 원 단위 금액을 억 원 표시 문자열로 바꾼다. 표시 변환이며 저장·계산 값은 바꾸지 않는다.
 * 결측(null/undefined)이면 `null`을 돌려주고, 호출부는 "미확인"으로 표시한다. 0으로 바꾸지 않는다.
 */
export function formatKrwEok(krw: number | null | undefined): string | null {
  if (krw === null || krw === undefined || !Number.isFinite(krw)) return null;
  return KRW_EOK_FORMAT.format(krw / 100_000_000);
}

/** 퍼센트 값(스키마의 `*Pct`). 결측이면 `null`. */
export function formatPct(pct: number | null | undefined): string | null {
  if (pct === null || pct === undefined || !Number.isFinite(pct)) return null;
  return `${PLAIN_FORMAT.format(pct)}%`;
}

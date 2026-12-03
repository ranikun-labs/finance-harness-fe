import type { Locale } from '@/constants/routes';

/**
 * 화면에 보이는 날짜·시각 표기는 이 파일 하나가 소유한다(규칙 문서: `docs/product-policy.md` "시각 표기").
 *
 * 형태는 두 가지이며, 고르는 기준은 제품이 아니라 상황이다.
 * - 정밀형(기본 export): 나중에 정확히 대조하는 곳(기록·생성/수정 시점, 복기 저장 시각, 검토·맥락 시점).
 *   ko `2026. 12. 03. 14:30`
 * - 기본형(`…Brief`): 빨리 훑고 넘기는 곳(목록 행, 최근 활동). ko `12월 3일 (목) 14:30`.
 *   올해가 아니면 연도를 붙인다: `2025년 12월 3일 (수) 14:30`.
 *   날짜만 있는 값은 시각 없이 `12월 3일 (목)`.
 *
 * 공통: ko 시각은 두 형태 모두 24시간제 `HH:mm`이다. en 표기는 이번 결정 범위 밖이라 바꾸지 않는다
 * (기본형도 en에서는 정밀형과 같다). 시간대 이름은 화면에 나오지 않는다.
 * 저장 시각·도메인 값은 바꾸지 않는다. 원본 값은 호출부가 `<time dateTime>`에 둔다.
 * 화면은 `Intl.DateTimeFormat`·`toLocale*`를 직접 부르지 않고 아래 함수만 쓴다.
 */
const DATE_PARTS = { year: 'numeric', month: '2-digit', day: '2-digit' } as const;
const DATE_TIME_PARTS = { ...DATE_PARTS, hour: '2-digit', minute: '2-digit' } as const;
const BRIEF_KO_PARTS = {
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
} as const;

/**
 * 서버 instant를 시간대 정보 없이 표시해야 하지만 소속 기록의 시간대가 없는 값(검토 결과·맥락 시점 등)의
 * 읽기 기준. 제품의 서비스 시간대이며 화면에는 이름이 나오지 않는다.
 */
export const DEFAULT_DISPLAY_TIME_ZONE = 'Asia/Seoul';

const ISO_DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
const JOURNAL_LOCAL_DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})\.(\d{3})$/;

/**
 * Returns the current local wall-clock value accepted by a `datetime-local`
 * input. No UTC conversion is performed; the journal transport maps this
 * value together with the runtime IANA timezone.
 */
export function getCurrentLocalDateTimeInput(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return [
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    `${pad(date.getHours())}:${pad(date.getMinutes())}`,
  ].join('T');
}

/** ko는 24시간제를 명시한다. en은 locale 기본(AM/PM)을 그대로 둔다. */
function hourCycleOptions(locale: Locale): Intl.DateTimeFormatOptions {
  return locale === 'ko' ? { hourCycle: 'h23' } : {};
}

function readParts(formatter: Intl.DateTimeFormat, date: Date): Record<string, string> {
  const values: Record<string, string> = {};
  for (const part of formatter.formatToParts(date)) values[part.type] = part.value;
  return values;
}

function yearIn(timeZone: string, date: Date): string {
  return readParts(new Intl.DateTimeFormat('en-US', { year: 'numeric', timeZone }), date).year;
}

/** 기본형 ko 문자열. 기준 연도와 다르면 연도를 붙인다. */
function briefKo(values: Record<string, string>, referenceYear: string, withTime: boolean): string {
  const yearPrefix = values.year !== referenceYear ? `${values.year}년 ` : '';
  const base = `${yearPrefix}${Number(values.month)}월 ${Number(values.day)}일 (${values.weekday})`;
  return withTime ? `${base} ${values.hour}:${values.minute}` : base;
}

/** `YYYY-MM-DD`를 local Date로 옮긴다. 형식이 틀리거나 달력에 없는 날짜(2/30)면 null. */
function parseDateOnly(dateOnly: string): Date | null {
  const match = ISO_DATE_ONLY.exec(dateOnly);
  if (!match) return null;
  const [, yearStr, monthStr, dayStr] = match;
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const localDate = new Date(year, month - 1, day);
  const isSameCalendarDate =
    localDate.getFullYear() === year &&
    localDate.getMonth() === month - 1 &&
    localDate.getDate() === day;
  return isSameCalendarDate ? localDate : null;
}

/** 시간대 이름이 IANA로 유효한지 확인한다. */
function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone }).format();
    return true;
  } catch {
    return false;
  }
}

/**
 * LocalDateTime을 시간대 변환 없이 UTC surrogate Date로 옮긴다. 원본 시간대는 값으로만 검증한다.
 * 형식이 틀리거나, 달력에 없는 날짜·시각(2/30, 25:00)이거나, 시간대가 유효하지 않으면 null이다.
 */
function wallClockSurrogate(occurredAt: string, timeZone: string): Date | null {
  const match = JOURNAL_LOCAL_DATE_TIME.exec(occurredAt);
  if (!match) return null;
  const [, year, month, day, hour, minute, second, millisecond] = match;
  const surrogate = new Date(0);
  surrogate.setUTCFullYear(Number(year), Number(month) - 1, Number(day));
  surrogate.setUTCHours(Number(hour), Number(minute), Number(second), Number(millisecond));
  // setUTC*는 없는 날짜를 다음 달로 넘기므로, 되읽은 값이 입력과 같은지로 달력 유효성을 확인한다.
  const roundTrips =
    surrogate.getUTCFullYear() === Number(year) &&
    surrogate.getUTCMonth() === Number(month) - 1 &&
    surrogate.getUTCDate() === Number(day) &&
    surrogate.getUTCHours() === Number(hour) &&
    surrogate.getUTCMinutes() === Number(minute) &&
    surrogate.getUTCSeconds() === Number(second) &&
    surrogate.getUTCMilliseconds() === Number(millisecond);
  if (!roundTrips || !isValidTimeZone(timeZone)) return null;
  return surrogate;
}

/**
 * ISO date-only 문자열(`YYYY-MM-DD`)을 locale-aware 정밀형 날짜로 포맷한다(ko `2026. 12. 03.`).
 * `new Date(dateOnly)`를 직접 쓰지 않는 이유: 그 형태는 UTC 자정으로 해석되어
 * 음수 timezone에서 실제보다 하루 전날로 표시될 수 있기 때문이다 — 대신 연·월·일을
 * 분해해 local Date를 만들고, `Intl.DateTimeFormat`도 기본적으로 local timezone
 * 기준으로 포맷하므로 두 값이 항상 같은 달력 날짜를 가리킨다.
 * 해석할 수 없는 값(형식 오류·없는 날짜)은 예외 없이 원문을 돌려준다.
 */
export function formatLocalizedDate(dateOnly: string, locale: Locale): string {
  const date = parseDateOnly(dateOnly);
  if (!date) return dateOnly;
  try {
    return new Intl.DateTimeFormat(locale, DATE_PARTS).format(date);
  } catch {
    return dateOnly;
  }
}

/**
 * 기본형 날짜(ko `12월 3일 (목)`, 기준 연도와 다르면 `2025년 12월 3일 (수)`). en은 정밀형과 같다.
 * "올해" 판단은 날짜에 시간대가 없으므로 서비스 기본 시간대 기준이다. `referenceDate`는 테스트용 주입이다.
 * 해석할 수 없는 값은 원문을 돌려준다.
 */
export function formatLocalizedDateBrief(
  dateOnly: string,
  locale: Locale,
  referenceDate: Date = new Date(),
): string {
  const date = parseDateOnly(dateOnly);
  if (!date) return dateOnly;
  if (locale !== 'ko') return formatLocalizedDate(dateOnly, locale);
  try {
    const values = readParts(
      new Intl.DateTimeFormat('ko-KR', {
        ...BRIEF_KO_PARTS,
        hour: undefined,
        minute: undefined,
        hourCycle: undefined,
      }),
      date,
    );
    return briefKo(values, yearIn(DEFAULT_DISPLAY_TIME_ZONE, referenceDate), false);
  } catch {
    return dateOnly;
  }
}

/**
 * Formats the journal's original local wall-clock value without interpreting it as an
 * instant (정밀형). The original `timeZone` remains a separate product value in the ViewModel.
 */
export function formatJournalOccurredAt(
  occurredAt: string,
  timeZone: string,
  locale: Locale,
): string {
  const surrogate = wallClockSurrogate(occurredAt, timeZone);
  if (!surrogate) return occurredAt;
  try {
    return new Intl.DateTimeFormat(locale, {
      ...DATE_TIME_PARTS,
      ...hourCycleOptions(locale),
      timeZone: 'UTC',
    }).format(surrogate);
  } catch {
    return occurredAt;
  }
}

/** 기본형 기록 시점(벽시계 그대로). 연도 판단은 기록의 시간대 기준 "올해"로 한다. */
export function formatJournalOccurredAtBrief(
  occurredAt: string,
  timeZone: string,
  locale: Locale,
  referenceDate: Date = new Date(),
): string {
  const surrogate = wallClockSurrogate(occurredAt, timeZone);
  if (!surrogate) return occurredAt;
  if (locale !== 'ko') return formatJournalOccurredAt(occurredAt, timeZone, locale);
  try {
    const values = readParts(
      new Intl.DateTimeFormat('ko-KR', { ...BRIEF_KO_PARTS, timeZone: 'UTC' }),
      surrogate,
    );
    return briefKo(values, yearIn(timeZone, referenceDate), true);
  } catch {
    return occurredAt;
  }
}

/**
 * 서버가 준 instant(ISO-8601, `Z`·오프셋 포함: createdAt·updatedAt·복기 저장 시각 등)를 지정한 IANA 시간대
 * 기준 벽시계로 표시한다(정밀형). 시간대는 소속 기록의 `timeZone`을 넘기고, 소속 기록이 없는 값은 생략해
 * `DEFAULT_DISPLAY_TIME_ZONE`을 쓴다. 표시용이며 값은 바꾸지 않는다. 해석할 수 없는 값은 던지지 않고
 * 원문을 돌려준다.
 */
export function formatJournalInstant(
  instant: string,
  timeZone: string | undefined,
  locale: Locale,
): string {
  const parsed = new Date(instant);
  if (Number.isNaN(parsed.getTime())) return instant;
  try {
    return new Intl.DateTimeFormat(locale, {
      ...DATE_TIME_PARTS,
      ...hourCycleOptions(locale),
      timeZone: timeZone ?? DEFAULT_DISPLAY_TIME_ZONE,
    }).format(parsed);
  } catch {
    return instant;
  }
}

/** 기본형 instant 표시. 같은 시간대 규칙을 따르고, en은 정밀형과 같다. 해석 불가 값은 원문을 돌려준다. */
export function formatJournalInstantBrief(
  instant: string,
  timeZone: string | undefined,
  locale: Locale,
  referenceDate: Date = new Date(),
): string {
  const parsed = new Date(instant);
  if (Number.isNaN(parsed.getTime())) return instant;
  if (locale !== 'ko') return formatJournalInstant(instant, timeZone, locale);
  const zone = timeZone ?? DEFAULT_DISPLAY_TIME_ZONE;
  try {
    const values = readParts(
      new Intl.DateTimeFormat('ko-KR', { ...BRIEF_KO_PARTS, timeZone: zone }),
      parsed,
    );
    return briefKo(values, yearIn(zone, referenceDate), true);
  } catch {
    return instant;
  }
}

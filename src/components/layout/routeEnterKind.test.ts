import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { APP_ROUTE_PATHS } from '@/constants/routes';
import {
  classifyRouteEnter,
  routeEnterGroupOf,
  usePreviousPathname,
} from '@/components/layout/routeEnterKind';

const LIST = APP_ROUTE_PATHS.journalList;
const DETAIL = `${APP_ROUTE_PATHS.journalList}/abc`;
const DETAIL_B = `${APP_ROUTE_PATHS.journalList}/def`;
const REVIEW_TAB = APP_ROUTE_PATHS.appHome;
const RESULT = APP_ROUTE_PATHS.ask;

describe('classifyRouteEnter', () => {
  it('tab: 하단 탭 전환은 제자리 fade(tab)', () => {
    expect(classifyRouteEnter({ fromPathname: REVIEW_TAB, toPathname: LIST, reduced: false })).toBe(
      'tab',
    );
    expect(classifyRouteEnter({ fromPathname: LIST, toPathname: REVIEW_TAB, reduced: false })).toBe(
      'tab',
    );
  });

  it('forward: 목록→상세는 앞으로(forward)', () => {
    expect(classifyRouteEnter({ fromPathname: LIST, toPathname: DETAIL, reduced: false })).toBe(
      'forward',
    );
  });

  it('back: 상세→목록은 뒤로(back), 상세에서 review 탭은 탭 전환', () => {
    expect(classifyRouteEnter({ fromPathname: DETAIL, toPathname: LIST, reduced: false })).toBe(
      'back',
    );
    expect(
      classifyRouteEnter({ fromPathname: DETAIL, toPathname: REVIEW_TAB, reduced: false }),
    ).toBe('tab');
  });

  it('first entry: 첫 진입(이전 화면 없음)은 어떤 경로든 움직이지 않는다(RPL-378 회귀 방지)', () => {
    expect(classifyRouteEnter({ fromPathname: null, toPathname: DETAIL, reduced: false })).toBe(
      'none',
    );
    expect(classifyRouteEnter({ fromPathname: null, toPathname: LIST, reduced: false })).toBe(
      'none',
    );
    expect(classifyRouteEnter({ fromPathname: null, toPathname: LIST, reduced: true })).toBe(
      'none',
    );
  });

  it('reduced: 감소 모드는 움직임 없이 fade 120ms(reduced)', () => {
    expect(classifyRouteEnter({ fromPathname: LIST, toPathname: DETAIL, reduced: true })).toBe(
      'reduced',
    );
    expect(classifyRouteEnter({ fromPathname: DETAIL, toPathname: LIST, reduced: true })).toBe(
      'reduced',
    );
    expect(classifyRouteEnter({ fromPathname: REVIEW_TAB, toPathname: LIST, reduced: true })).toBe(
      'reduced',
    );
  });

  it('none: 같은 경로, 상세 A→B, 범위 밖 화면 전환은 움직이지 않는다', () => {
    expect(classifyRouteEnter({ fromPathname: DETAIL, toPathname: DETAIL_B, reduced: false })).toBe(
      'none',
    );
    expect(classifyRouteEnter({ fromPathname: LIST, toPathname: LIST, reduced: false })).toBe(
      'none',
    );
    expect(
      classifyRouteEnter({ fromPathname: REVIEW_TAB, toPathname: RESULT, reduced: false }),
    ).toBe('none');
    expect(classifyRouteEnter({ fromPathname: DETAIL, toPathname: RESULT, reduced: false })).toBe(
      'none',
    );
  });
});

describe('routeEnterGroupOf', () => {
  it('상세 A와 B는 같은 그룹이라 래퍼가 remount되지 않는다', () => {
    expect(routeEnterGroupOf(DETAIL)).toBe(routeEnterGroupOf(DETAIL_B));
  });

  it('목록과 상세, 탭 루트는 서로 다른 그룹이다', () => {
    expect(routeEnterGroupOf(LIST)).not.toBe(routeEnterGroupOf(DETAIL));
    expect(routeEnterGroupOf(REVIEW_TAB)).not.toBe(routeEnterGroupOf(LIST));
  });
});

describe('usePreviousPathname', () => {
  it('첫 렌더는 null, pathname이 바뀌면 직전 값을 돌려준다', () => {
    const { result, rerender } = renderHook(
      ({ path }: { path: string }) => usePreviousPathname(path),
      {
        initialProps: { path: LIST as string },
      },
    );
    expect(result.current).toBeNull();
    rerender({ path: DETAIL });
    expect(result.current).toBe(LIST);
    rerender({ path: DETAIL });
    expect(result.current).toBe(LIST);
  });
});

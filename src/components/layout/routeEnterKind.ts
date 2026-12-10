import { useState } from 'react';

import { useMediaQuery } from '@/lib/useMediaQuery';
import { BOTTOM_TABS } from '@/constants/navigation';
import { getAppJournalRouteKind } from '@/constants/routes';

/**
 * 들어오는 화면의 움직임 종류 (design-system docs/rules/motion.md §1.10).
 * - none: 움직이지 않는다. 첫 진입, 같은 종류 안의 이동(상세 A→B), 정의되지 않은 전환.
 * - tab: 하단 탭 전환. 제자리 fade, 200ms ease-out.
 * - forward: 목록→상세. 오른쪽 8px에서 제자리로 오며 fade, 200ms ease-out.
 * - back: 상세→목록. 왼쪽 8px에서 제자리로 오며 fade, 120ms ease-in.
 * - reduced: 감소 모드. 이동 없이 fade만 120ms.
 */
export type RouteEnterKind = 'none' | 'tab' | 'forward' | 'back' | 'reduced';

/** CSS 클래스 이름은 globals.css의 `.route-enter-*` 규칙과 1:1이다. */
export const ROUTE_ENTER_CLASS: Record<RouteEnterKind, string> = {
  none: '',
  tab: 'route-enter-tab',
  forward: 'route-enter-forward',
  back: 'route-enter-back',
  reduced: 'route-enter-reduced',
};

/** 화면 종류. 경로 문자열은 routes.ts·navigation.ts의 단일 원본을 통해서만 본다. */
type RouteScreen = { type: 'tab' } | { type: 'detail' } | { type: 'other' };

function routeScreenOf(pathname: string): RouteScreen {
  if (getAppJournalRouteKind(pathname) === 'detail') return { type: 'detail' };
  if (BOTTOM_TABS.some((tab) => tab.path === pathname)) return { type: 'tab' };
  return { type: 'other' };
}

/**
 * 화면이 바뀔 때 React 트리에서 같은 그룹이면 래퍼를 유지하고(상세 A→B 등 remount 방지),
 * 그룹이 바뀔 때만 래퍼를 다시 마운트해 애니메이션을 한 번 돌린다.
 * 넓은 화면 2열 여부는 호출부가 따로 정한다.
 */
export function routeEnterGroupOf(pathname: string): string {
  const screen = routeScreenOf(pathname);
  if (screen.type === 'detail') return 'journal-detail';
  if (screen.type === 'tab') return `tab:${getAppJournalRouteKind(pathname) ?? 'root'}`;
  return 'other';
}

export interface RouteEnterInput {
  /**
   * 직전 화면의 pathname. 이 호스트에서 처음 그리는 것이면 null(첫 진입).
   * 첫 진입을 뒤로(POP)로 보면 딥링크·새로고침 직후 화면이 뒤로 밀린다(RPL-378 원인). 그래서 첫 진입은 움직이지 않는다.
   */
  fromPathname: string | null;
  toPathname: string;
  reduced: boolean;
}

/** 움직임 종류를 고른다. 순수 함수라 단위 테스트로 전 분기를 고정한다. */
export function classifyRouteEnter({
  fromPathname,
  toPathname,
  reduced,
}: RouteEnterInput): RouteEnterKind {
  if (fromPathname === null) return 'none';
  const base = baseKind(fromPathname, toPathname);
  if (base === 'none') return 'none';
  return reduced ? 'reduced' : base;
}

function baseKind(fromPathname: string, toPathname: string): Exclude<RouteEnterKind, 'reduced'> {
  // 같은 경로(쿼리만 바뀌거나 같은 탭을 다시 누름)는 움직이지 않는다.
  if (fromPathname === toPathname) return 'none';
  const from = routeScreenOf(fromPathname);
  const to = routeScreenOf(toPathname);
  if (to.type === 'detail') return from.type === 'detail' ? 'none' : 'forward';
  if (from.type === 'detail') {
    // 상세에서 하단 탭으로 나갈 때: 목록 탭(journal 목록)은 뒤로, 다른 탭은 탭 전환.
    if (to.type === 'tab') return getAppJournalRouteKind(toPathname) === 'list' ? 'back' : 'tab';
    return 'none';
  }
  if (to.type === 'tab') return 'tab';
  return 'none';
}

/**
 * 직전 pathname을 기억한다. 값이 바뀌는 렌더에서 이전 값을 돌려주고, 그 뒤 렌더에선 바뀐 값을 기억한다.
 * 호스트(TabLayout, JournalWorkspace)가 살아 있는 동안만 기억하므로, 호스트가 처음 마운트되면 null이다.
 */
export function usePreviousPathname(pathname: string): string | null {
  const [tracked, setTracked] = useState<{ current: string; previous: string | null }>({
    current: pathname,
    previous: null,
  });
  if (tracked.current !== pathname) {
    setTracked({ current: pathname, previous: tracked.current });
    return tracked.current;
  }
  return tracked.previous;
}

/** 화면 전환 종류를 정한다. 감소 모드 설정을 여기서 읽는다. */
export function useRouteEnterKind(pathname: string): RouteEnterKind {
  const fromPathname = usePreviousPathname(pathname);
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  return classifyRouteEnter({ fromPathname, toPathname: pathname, reduced });
}

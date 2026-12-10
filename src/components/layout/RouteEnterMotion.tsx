import { useLayoutEffect, useRef, type ReactNode } from 'react';

import { type RouteEnterKind, ROUTE_ENTER_CLASS } from '@/components/layout/routeEnterKind';

/**
 * 화면 전환 래퍼. `playKey`(화면 그룹)가 바뀔 때마다 애니메이션을 처음부터 다시 돌린다.
 *
 * 자식을 다시 마운트하지 않는다(`key`로 remount하면 화면 안의 포커스·스크롤 초기화가 겹쳐
 * 보조 열 스크롤이 0으로 되돌아간다, RPL-388 e2e 회귀). 대신 래퍼 DOM은 유지하고 애니메이션만 끊었다 다시 붙인다.
 *
 * 래퍼는 자식이 부모 flex 체인에서 받던 역할을 그대로 이어받는다(flex 열 + min-h-0 + flex-1 + h-full).
 * 그래야 자식의 `flex: 1`·`h-full` 높이 체인이 끊기지 않는다.
 * 애니메이션은 `backwards` fill이라 끝나면 transform이 남지 않는다.
 * 입력·포커스·스크롤 위치는 막지 않는다(inert·pointer-events 없음).
 */
export function RouteEnterMotion({
  kind,
  playKey,
  children,
}: {
  kind: RouteEnterKind;
  /** 화면 그룹. 바뀔 때만 같은 종류의 애니메이션도 다시 돈다. */
  playKey: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    // 같은 클래스가 연속으로 와도(탭→탭) 다시 돌도록, 애니메이션을 끊었다가 다음 프레임 전에 되돌린다.
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
  }, [playKey]);
  return (
    <div
      ref={ref}
      data-route-enter={kind}
      className={`${ROUTE_ENTER_CLASS[kind]} flex h-full min-h-0 min-w-0 flex-1 flex-col`}
    >
      {children}
    </div>
  );
}

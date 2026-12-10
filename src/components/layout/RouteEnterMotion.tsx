import type { ReactNode } from 'react';

import { type RouteEnterKind, ROUTE_ENTER_CLASS } from '@/components/layout/routeEnterKind';

/**
 * 화면 전환 래퍼. 호출하는 쪽이 `key`로 화면 그룹을 넘기면, 그룹이 바뀔 때만 다시 마운트되어 애니메이션이 한 번 돈다.
 * 래퍼는 높이를 그대로 물려받아 자식의 h-full 체인을 유지한다.
 * 애니메이션은 `backwards` fill이라 끝나면 transform이 남지 않는다.
 * 입력·포커스·스크롤 위치는 막지 않는다(inert·pointer-events 없음).
 */
export function RouteEnterMotion({
  kind,
  children,
}: {
  kind: RouteEnterKind;
  children: ReactNode;
}) {
  return (
    <div data-route-enter={kind} className={`${ROUTE_ENTER_CLASS[kind]} h-full min-h-0 min-w-0`}>
      {children}
    </div>
  );
}

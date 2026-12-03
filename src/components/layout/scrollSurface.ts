import { createContext, useContext, type RefCallback } from 'react';

import { WIDE_JOURNAL_MEDIA_QUERY } from '@/constants/layout';
import { useMediaQuery } from '@/lib/useMediaQuery';

export const ScrollSurfaceContext = createContext<RefCallback<HTMLElement> | undefined>(undefined);

const SCROLL_SURFACE_ATTRIBUTE = 'data-scroll-surface';

export function createScrollSurfaceRegistry(): RefCallback<HTMLElement> {
  const surfaces = new Set<HTMLElement>();
  let active: HTMLElement | undefined;

  // A mounted pane takes over from main, which takes over from the app host.
  // Ref cleanup returns the marker to the ancestor when a route or pane unmounts.
  function updateMarker() {
    let next: HTMLElement | undefined;
    for (const surface of surfaces) {
      if (!next || next.contains(surface)) next = surface;
    }
    if (active === next) return;
    active?.removeAttribute(SCROLL_SURFACE_ATTRIBUTE);
    next?.setAttribute(SCROLL_SURFACE_ATTRIBUTE, '');
    active = next;
  }

  return (node) => {
    if (!node) return;
    surfaces.add(node);
    updateMarker();
    return () => {
      surfaces.delete(node);
      updateMarker();
    };
  };
}

export function useWideScrollSurfaceRef() {
  const register = useContext(ScrollSurfaceContext);
  return useMediaQuery(WIDE_JOURNAL_MEDIA_QUERY) ? register : undefined;
}

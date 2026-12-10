import { describe, expect, it } from 'vitest';

import globalsCss from '@/styles/globals.css?raw';

// 감소 모드(docs/rules/motion.md §1.2): 반복 로딩 표시는 감소 모드에서 멈추고 정지된 가시 상태로 남아야 한다.
// 전역 규칙으로 반복 횟수나 시간을 깎으면 무한 로딩이 한 번만 돌고 멈추거나, 짧게 깜빡이므로 금지한다.
const sources = import.meta.glob<string>(['/src/**/*.{ts,tsx}', '!/src/**/*.test.{ts,tsx}'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

describe('reduced motion contract', () => {
  it('does not cap animation count or duration globally', () => {
    expect(globalsCss).not.toMatch(/animation-iteration-count\s*:\s*1\b/);
    expect(globalsCss).not.toMatch(/prefers-reduced-motion[\s\S]*animation-duration/);
  });

  it('defines the motion duration tokens and the 120ms default transition', () => {
    expect(globalsCss).toMatch(/--motion-duration-short:\s*120ms/);
    expect(globalsCss).toMatch(/--motion-duration-medium:\s*200ms/);
    expect(globalsCss).toMatch(/--motion-duration-long:\s*280ms/);
    expect(globalsCss).toMatch(/--default-transition-duration:\s*120ms/);
  });

  it.each(Object.entries(sources))(
    '%s guards looping animations with motion-safe',
    (_path, source) => {
      // 반복 애니메이션 유틸리티는 항상 motion-safe: 접두사를 달아야 한다(감소 모드에서는 정지 표시).
      expect(source).not.toMatch(/(?<!motion-safe:)\banimate-(pulse|spin|ping|bounce)\b/);
    },
  );
});

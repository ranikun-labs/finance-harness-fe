import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(__dirname, '../../styles/globals.css'), 'utf8');
const routeEnterRules = css.slice(css.indexOf('@keyframes route-enter-fade'));

describe('route-enter CSS (motion.md §1.10)', () => {
  it('움직임은 transform·opacity만 쓰고 화면 전체 너비 슬라이드가 없다', () => {
    expect(routeEnterRules).not.toMatch(/translateX\((?!8px|0\)|-8px)/);
    expect(routeEnterRules).not.toMatch(/100%/);
    expect(routeEnterRules).toContain('translateX(8px)');
    expect(routeEnterRules).toContain('translateX(-8px)');
  });

  it('시간은 motion 토큰을 쓰고 기본 전환 시간 토큰은 건드리지 않는다', () => {
    expect(routeEnterRules).toContain('var(--motion-duration-medium) ease-out');
    expect(routeEnterRules).toContain('var(--motion-duration-short) ease-in');
    expect(css).toContain('--default-transition-duration: 120ms;');
  });
});

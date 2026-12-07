import globalsCss from '@/styles/globals.css?raw';
import { describe, expect, it } from 'vitest';

/**
 * 차트 막대(`--primary`)는 비텍스트 요소라 3:1 이상이어야 한다(WCAG 1.4.11).
 * 토큰은 globals.css에서 읽어 값을 하드코딩하지 않는다.
 */
function block(theme: 'light' | 'dark'): string {
  const re = theme === 'light' ? /:root\s*\{([\s\S]*?)\n\}/ : /\n\.dark\s*\{([\s\S]*?)\n\}/;
  return globalsCss.match(re)?.[1] ?? '';
}

function token(theme: 'light' | 'dark', name: string, depth = 0): string {
  if (depth > 5) return '';
  for (const source of theme === 'dark' ? [block('dark'), block('light')] : [block('light')]) {
    const value = source.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1]?.trim();
    if (!value) continue;
    const alias = value.match(/^var\(--([a-z-]+)\)$/);
    if (alias) return token(theme, alias[1], depth + 1);
    return value;
  }
  return '';
}

function luminance(hex: string): number {
  const [r, g, b] = [0, 2, 4].map((o) => parseInt(hex.slice(1 + o, 3 + o), 16) / 255);
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function ratio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe.each(['light', 'dark'] as const)('차트 막대 대비 (%s)', (theme) => {
  it('primary on card >= 3:1', () => {
    const fg = token(theme, 'primary');
    const bg = token(theme, 'card');
    expect(fg).toMatch(/^#[0-9a-fA-F]{6}$/);
    expect(bg).toMatch(/^#[0-9a-fA-F]{6}$/);
    expect(ratio(fg, bg)).toBeGreaterThanOrEqual(3);
  });
});

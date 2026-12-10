import { createHash } from 'node:crypto';
import { render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';

import { APP_ROUTE_PATHS } from '@/constants/routes';
import { AuthPresentationProvider } from '@/features/auth/AuthPresentationContext';
import { JournalReadPortProvider } from '@/features/journal-read/JournalReadPortContext';
import type { JournalReadPort } from '@/features/journal-read/model/journalReadPort';
import { I18nProvider } from '@/i18n/I18nContext';
import { HomePage } from '@/pages/HomePage';

import manifest from './decoration-assets.json';
import originalSvg from './decor-home-empty-stack.svg?raw';
import {
  checkDecorSources,
  checkDecorations,
  fingerprint,
  type DecorAsset,
} from './decorationGate';

/**
 * 장식 게이트 D1-c (RPL-497). 규칙: design-system docs/rules/decoration.md, 승인 목록 고정 사본:
 * ./decoration-assets.json (출처 커밋 SHA 기록). 승인 목록에 있는 장식만, 지정 화면의 빈 상태에서만,
 * aria-hidden·focusable 포함, 원본과 의미(요소·속성·값) 동일, 한 화면 1개 이하.
 */
const assets = manifest.assets as DecorAsset[];
const asset = assets[0];
const HOME = 'src/pages/HomePage.tsx';

function parseOriginal(): Element {
  return new DOMParser().parseFromString(originalSvg, 'image/svg+xml').documentElement;
}

/** 원본 svg를 래퍼·상태 블록으로 감싼 DOM 조각. 옵션으로 위반을 만든다. */
function fixture(opts: { id?: string; state?: string; svg?: string; count?: number } = {}) {
  const host = document.createElement('div');
  const state = opts.state ?? asset.allowed_state;
  const svg = opts.svg ?? originalSvg;
  const wrapper = `<span data-ds-decor="${opts.id ?? asset.id}">${svg}</span>`;
  host.innerHTML = `<div data-ds-state="${state}">${wrapper.repeat(opts.count ?? 1)}</div>`;
  return host;
}

function gate(host: ParentNode, screen = HOME) {
  return checkDecorations({ root: host, screen, assets });
}

const emptyPort: JournalReadPort = {
  list: async () => ({ ok: true, data: { items: [], nextCursor: null } }),
  detail: async () => ({ ok: false as const, error: { code: 'read_failed' as const } }),
};

describe('장식 게이트 D1-c / 고정 사본 무결성', () => {
  it('출처 커밋 SHA와 원본 svg sha256이 기록값과 같다', () => {
    expect(manifest.source_commit).toMatch(/^[0-9a-f]{40}$/);
    expect(createHash('sha256').update(originalSvg).digest('hex')).toBe(asset.sha256);
  });

  it('원본 svg의 지문이 승인 목록의 지문과 같다', () => {
    expect(fingerprint(parseOriginal())).toBe(asset.fingerprint);
  });
});

describe('장식 게이트 D1-c / 실제 화면', () => {
  it('HomePage 로그인 빈 상태의 장식 1개가 모든 조건을 통과한다', async () => {
    const { container } = render(
      <MemoryRouter initialEntries={[APP_ROUTE_PATHS.appHome]}>
        <I18nProvider locale="ko">
          <AuthPresentationProvider value={{ state: 'authenticated', generation: 1 }}>
            <JournalReadPortProvider port={emptyPort}>
              <HomePage />
            </JournalReadPortProvider>
          </AuthPresentationProvider>
        </I18nProvider>
      </MemoryRouter>,
    );
    await waitFor(() => expect(container.querySelector('[data-ds-state="empty"]')).not.toBeNull());

    expect(container.querySelectorAll('[data-ds-decor]')).toHaveLength(1);
    expect(gate(container)).toEqual([]);
  });

  it('소스 전체에서 data-ds-decor는 승인된 화면 파일 1곳(HomePage)뿐이다', () => {
    const modules = import.meta.glob(
      ['/src/**/*.{ts,tsx}', '!/src/**/*.test.{ts,tsx}', '!/src/test/**'],
      {
        query: '?raw',
        import: 'default',
        eager: true,
      },
    ) as Record<string, string>;
    const files = Object.fromEntries(
      Object.entries(modules).map(([path, source]) => [path.replace(/^\//, ''), source]),
    );
    expect(Object.keys(files)).toContain(HOME);
    expect(checkDecorSources(files, assets)).toEqual([]);
    const users = Object.entries(files)
      .filter(([, source]) => source.includes('data-ds-decor'))
      .map(([path]) => path);
    expect(users).toEqual([HOME]);
  });
});

describe('장식 게이트 D1-c / 음성 테스트(검사가 실제로 실패해야 한다)', () => {
  it('기준선: 올바른 조각은 통과한다', () => {
    expect(gate(fixture())).toEqual([]);
  });

  it('승인 목록에 없는 장식은 실패한다', () => {
    expect(gate(fixture({ id: 'unapproved-decor' }))).toEqual([
      '승인 목록에 없는 장식이다: "unapproved-decor"',
    ]);
  });

  it('aria-hidden이 없으면 실패한다', () => {
    const svg = originalSvg.replace(' aria-hidden="true"', '');
    expect(gate(fixture({ svg }))).toEqual(
      expect.arrayContaining([expect.stringContaining('aria-hidden')]),
    );
  });

  it('focusable="false"가 없으면 실패한다', () => {
    const svg = originalSvg.replace(' focusable="false"', '');
    expect(gate(fixture({ svg }))).toEqual(
      expect.arrayContaining([expect.stringContaining('focusable')]),
    );
  });

  it('같은 화면에 2개면 실패한다', () => {
    expect(gate(fixture({ count: 2 }))).toEqual(
      expect.arrayContaining([expect.stringContaining('장식이 2개')]),
    );
  });

  it('지정 화면이 아닌 곳에서 쓰면 실패한다', () => {
    expect(gate(fixture(), 'src/pages/JournalListPage.tsx')).toEqual([
      `${asset.id}: 지정 화면이 아닌 src/pages/JournalListPage.tsx에서 사용했다`,
    ]);
  });

  it('빈 상태 블록 밖(예: 오류 상태)이면 실패한다', () => {
    expect(gate(fixture({ state: 'error' }))).toEqual([
      `${asset.id}: ${asset.allowed_state} 상태 블록 밖에 있다`,
    ]);
  });

  it.each([
    ['크기 변경', originalSvg.replace('width="96"', 'width="120"')],
    ['색 변경', originalSvg.replace('var(--color-surface-inset)', '#ff0000')],
    ['요소 추가', originalSvg.replace('</svg>', '<circle cx="1" cy="1" r="1"/></svg>')],
    ['투명도 추가', originalSvg.replace('<rect ', '<rect opacity="0.5" ')],
    ['변형 추가', originalSvg.replace('<rect ', '<rect transform="rotate(5)" ')],
  ])('원본과 내용이 다르면 실패한다: %s', (_name, svg) => {
    expect(gate(fixture({ svg }))).toEqual([
      `${asset.id}: svg 내용이 승인 원본과 다르다(지문 불일치)`,
    ]);
  });

  it('소스 정적 검사: 지정 화면이 아닌 파일의 data-ds-decor는 실패한다', () => {
    const source = `<span data-ds-decor="${asset.id}" />`;
    expect(checkDecorSources({ 'src/pages/OtherPage.tsx': source }, assets)).toEqual([
      'src/pages/OtherPage.tsx: 지정 화면이 아닌 파일에서 data-ds-decor를 쓴다',
    ]);
  });

  it('소스 정적 검사: 승인 목록에 없는 id는 실패한다', () => {
    expect(checkDecorSources({ [HOME]: '<span data-ds-decor="made-up" />' }, assets)).toEqual([
      `${HOME}: 승인 목록에 없는 장식 id "made-up"`,
    ]);
  });

  it('소스 정적 검사: 한 화면 파일에 2곳이면 실패한다', () => {
    const one = `<span data-ds-decor="${asset.id}" />`;
    expect(checkDecorSources({ [HOME]: one + one }, assets)).toEqual([
      `${HOME}: 한 화면 파일에 장식이 2곳이다(최대 1)`,
    ]);
  });
});

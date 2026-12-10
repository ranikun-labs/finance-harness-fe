/**
 * 장식 그래픽 승인 게이트(D1-c, RPL-497).
 * 규칙 원문: design-system docs/rules/decoration.md, verification/decoration-assets.json.
 * 같은 폴더의 decoration-assets.json(출처 커밋 SHA 기록)이 승인 목록의 고정 사본이다.
 */

export interface DecorAsset {
  id: string;
  allowed_state: string;
  fingerprint: string;
  fe_screens: string[];
  local_svg: string;
  sha256: string;
}

const STYLE_PROPS = new Set(['fill']);

function norm(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

/**
 * 지문 = 요소·속성·값의 의미 비교용 직렬화. JSX 렌더 결과와 원본 파일은 바이트가 달라
 * sha256 대신 쓴다. xmlns는 제외하고, fill은 속성이든 style이든 같은 값으로 본다.
 * 두 곳에 동시에 있으면 `fill@attr`로 구분해 남긴다. 허용 차이는 없다.
 */
export function fingerprint(node: Element): string {
  const attrs = Array.from(node.attributes)
    .filter((a) => a.name !== 'xmlns' && !a.name.startsWith('xmlns:'))
    .map((a) => [a.name, norm(a.value)] as const);
  const style = new Map<string, string>();
  const plain: Array<readonly [string, string]> = [];
  const styleAttr = attrs.find(([n]) => n === 'style')?.[1] ?? '';
  const styleHasFill = /(^|;)\s*fill\s*:/i.test(styleAttr);
  for (const decl of styleAttr.split(';')) {
    const idx = decl.indexOf(':');
    if (idx > 0) style.set(decl.slice(0, idx).trim().toLowerCase(), norm(decl.slice(idx + 1)));
  }
  for (const [name, value] of attrs) {
    if (name === 'style') continue;
    if (STYLE_PROPS.has(name)) {
      if (styleHasFill) plain.push([`${name}@attr`, value]);
      else style.set(name, value);
    } else plain.push([name, value]);
  }
  plain.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const attrText = plain.map(([n, v]) => `${n}="${v}"`).join(' ');
  const styleText = `{${[...style.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([n, v]) => `${n}:${v}`)
    .join(';')}}`;
  const children = Array.from(node.childNodes)
    .map((child) => {
      if (child.nodeType === 1) return fingerprint(child as Element);
      if (child.nodeType === 3) {
        const text = norm(child.textContent ?? '');
        return text ? `#text(${text})` : '';
      }
      return '';
    })
    .join('');
  const tag = node.localName;
  return `<${tag}${attrText ? ` ${attrText}` : ''} ${styleText}>${children}</${tag}>`;
}

export interface GateInput {
  /** 검사할 렌더 결과(또는 DOM 조각) */
  root: ParentNode;
  /** 이 화면의 소스 파일 경로(예: src/pages/HomePage.tsx) */
  screen: string;
  assets: DecorAsset[];
}

/** 위반 사유 목록을 돌려준다. 비어 있으면 통과다. */
export function checkDecorations({ root, screen, assets }: GateInput): string[] {
  const violations: string[] = [];
  const wrappers = Array.from(root.querySelectorAll('[data-ds-decor]'));

  if (wrappers.length > 1) {
    violations.push(`한 화면에 장식이 ${wrappers.length}개다(최대 1개)`);
  }

  for (const wrapper of wrappers) {
    const id = wrapper.getAttribute('data-ds-decor') ?? '';
    const asset = assets.find((a) => a.id === id);
    if (!asset) {
      violations.push(`승인 목록에 없는 장식이다: "${id}"`);
      continue;
    }
    if (!asset.fe_screens.includes(screen)) {
      violations.push(`${id}: 지정 화면이 아닌 ${screen}에서 사용했다`);
    }
    if (!wrapper.closest(`[data-ds-state="${asset.allowed_state}"]`)) {
      violations.push(`${id}: ${asset.allowed_state} 상태 블록 밖에 있다`);
    }
    const svgs = wrapper.querySelectorAll('svg');
    if (svgs.length !== 1) {
      violations.push(`${id}: 래퍼 안 svg가 ${svgs.length}개다(정확히 1개)`);
      continue;
    }
    const svg = svgs[0];
    if (svg.getAttribute('aria-hidden') !== 'true') {
      violations.push(`${id}: svg에 aria-hidden="true"가 없다`);
    }
    if (svg.getAttribute('focusable') !== 'false') {
      violations.push(`${id}: svg에 focusable="false"가 없다`);
    }
    if (fingerprint(svg) !== asset.fingerprint) {
      violations.push(`${id}: svg 내용이 승인 원본과 다르다(지문 불일치)`);
    }
  }
  return violations;
}

/**
 * 소스 정적 검사: `data-ds-decor`를 쓰는 파일은 승인 목록의 지정 화면이어야 한다.
 * 렌더 검사가 닿지 않는 상태·화면에 장식이 몰래 들어오는 것을 막는다.
 */
export function checkDecorSources(files: Record<string, string>, assets: DecorAsset[]): string[] {
  const violations: string[] = [];
  for (const [path, source] of Object.entries(files)) {
    const uses = source.match(/data-ds-decor\b/g)?.length ?? 0;
    if (uses === 0) continue;
    const allowed = assets.some((a) => a.fe_screens.includes(path));
    if (!allowed) violations.push(`${path}: 지정 화면이 아닌 파일에서 data-ds-decor를 쓴다`);
    else if (uses > 1) violations.push(`${path}: 한 화면 파일에 장식이 ${uses}곳이다(최대 1)`);
    for (const m of source.matchAll(/data-ds-decor=(?:"([^"]*)"|\{[^}]*\})/g)) {
      const id = m[1];
      if (id === undefined) violations.push(`${path}: data-ds-decor 값이 문자열 리터럴이 아니다`);
      else if (!assets.some((a) => a.id === id)) {
        violations.push(`${path}: 승인 목록에 없는 장식 id "${id}"`);
      }
    }
  }
  return violations;
}

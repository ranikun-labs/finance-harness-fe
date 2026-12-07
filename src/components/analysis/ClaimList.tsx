import { Badge } from '@/components/ui/badge';
import type { AnalysisClaim, ClaimKind } from '@/features/analysis/types';
import { useTranslation } from '@/i18n/I18nContext';

const KIND_TONE: Record<ClaimKind, 'neutral' | 'information' | 'conflict'> = {
  fact: 'neutral',
  calculation: 'information',
  interpretation: 'conflict',
};

/**
 * 사실 / 계산 / 해석을 라벨 텍스트로 구분해 보여준다. 색은 보조 수단이다.
 * 해석 항목은 AI 설명이며 투자 권유가 아니다(제품 정책: 매수·매도 추천 UI 금지).
 */
export function ClaimList({ claims }: { claims: AnalysisClaim[] }) {
  const { t } = useTranslation();
  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {claims.map((claim, index) => (
        <li key={index} className="type-reading text-text-body flex gap-2">
          <span className="shrink-0 pt-1">
            <Badge tone={KIND_TONE[claim.kind]}>{t(`analysis.claimKind.${claim.kind}`)}</Badge>
          </span>
          <span className="min-w-0 break-words">{claim.text}</span>
        </li>
      ))}
    </ul>
  );
}

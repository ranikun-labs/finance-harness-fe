import { Badge } from '@/components/ui/badge';
import type { RetrievalStep, RetrievalStageStatus } from '@/features/analysis/types';
import { useTranslation } from '@/i18n/I18nContext';

const STATUS_TONE: Record<RetrievalStageStatus, 'neutral' | 'information' | 'success' | 'danger'> =
  {
    pending: 'neutral',
    running: 'information',
    done: 'success',
    failed: 'danger',
  };

interface RetrievalProgressProps {
  steps: RetrievalStep[];
  /** 실패한 단계만 다시 시도한다. 전체를 처음부터 다시 돌리지 않는다. */
  onRetry: (step: RetrievalStep) => void;
}

/**
 * 조회 단계 진행 표시. 상태는 라벨 텍스트로 보여주고, 실패 단계에만 단계별 재시도를 둔다.
 */
export function RetrievalProgress({ steps, onRetry }: RetrievalProgressProps) {
  const { t } = useTranslation();
  return (
    <div>
      <h3 className="type-content-title m-0 mb-3">{t('analysis.progressTitle')}</h3>
      <ol className="m-0 flex list-none flex-col gap-2 p-0">
        {steps.map((step) => (
          <li
            key={step.stage}
            className="bg-inset rounded-inset flex flex-wrap items-center justify-between gap-2 px-4 py-3"
          >
            <span className="type-body text-text-body font-semibold">
              {t(`analysis.stage.${step.stage}`)}
            </span>
            <span className="flex items-center gap-2">
              <Badge tone={STATUS_TONE[step.status]}>
                {t(`analysis.stageStatus.${step.status}`)}
              </Badge>
              {step.status === 'failed' ? (
                <button
                  type="button"
                  onClick={() => onRetry(step)}
                  className="text-primary type-supporting min-h-[44px] px-2 font-semibold underline underline-offset-2"
                >
                  {t('analysis.retry', { stage: t(`analysis.stage.${step.stage}`) })}
                </button>
              ) : null}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

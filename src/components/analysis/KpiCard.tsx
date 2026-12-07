import { Card } from '@/components/ui/card';

interface KpiCardProps {
  label: string;
  /** 표시용 문자열. 결측이면 `null`이며 "미확인"으로 표시한다. */
  value: string | null;
  caption: string;
  unavailableLabel: string;
}

export function KpiCard({ label, value, caption, unavailableLabel }: KpiCardProps) {
  return (
    <Card className="p-4">
      <p className="type-meta text-text-secondary m-0">{label}</p>
      <p className="type-key-value text-foreground m-0 mt-1 tabular-nums">
        {value ?? <span className="text-text-tertiary">{unavailableLabel}</span>}
      </p>
      <p className="type-meta text-text-tertiary m-0 mt-1">{caption}</p>
    </Card>
  );
}

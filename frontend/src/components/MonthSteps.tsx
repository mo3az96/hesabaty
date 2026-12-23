import { ChevronLeft, ChevronRight } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { ar } from '@/i18n/ar';
import type { MonthRef } from '@/lib/types';

export function Step({
  label,
  back,
  disabled,
  onClick,
}: {
  label: string;
  back?: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <Button variant="ghost" size="icon" aria-label={label} disabled={disabled} onClick={onClick}>
      {back ? <ChevronRight /> : <ChevronLeft />}
    </Button>
  );
}

/** The month on screen, with the ones before and after it. */
export function MonthSteps({ month, onGo }: { month: MonthRef; onGo: (id: number) => void }) {
  return (
    <div className="flex items-center justify-between">
      <Step
        back
        label={ar.house.previousMonth}
        disabled={!month.previous}
        onClick={() => onGo(month.previous!)}
      />
      <p className="font-bold">{month.label}</p>
      <Step label={ar.house.nextMonth} disabled={!month.next} onClick={() => onGo(month.next!)} />
    </div>
  );
}

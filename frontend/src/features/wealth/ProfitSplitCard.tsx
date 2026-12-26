import { Money } from '@/components/Money';
import { Row } from '@/components/Row';
import { Card, CardTitle } from '@/components/ui/card';
import { ar } from '@/i18n/ar';
import { fullDate } from '@/lib/dates';
import { formatAmount, isPositive } from '@/lib/money';
import type { Wealth } from '@/lib/types';

/** Where the next profit will go. The server works it out the same way it will pay it. */
export function ProfitSplitCard({ project }: { project: Wealth['project'] }) {
  const { split, next_profit, next_date } = project;
  if (split.lines.length === 0 || !isPositive(next_profit)) return null;

  return (
    <Card className="space-y-3">
      <CardTitle>{ar.project.split}</CardTitle>
      <dl className="space-y-2">
        <Row label={`${ar.project.nextProfit}، ${fullDate(next_date)}`}>
          <Money value={next_profit} />
        </Row>
        {split.lines.map((line) => (
          <div key={line.kind + line.id}>
            <Row label={line.name}>
              <Money value={line.needed} />
            </Row>
            {line.paid !== line.needed && (
              <p className="text-sm font-semibold text-warning">
                {isPositive(line.paid)
                  ? ar.project.partlyCovered(formatAmount(line.paid))
                  : line.kind === 'fixed'
                    ? ar.project.leftToMe
                    : ar.project.notCovered}
              </p>
            )}
          </div>
        ))}
        <Row label={ar.project.splitLeft} className="border-t pt-2">
          <Money value={split.left} className="text-lg" />
        </Row>
      </dl>
      {isPositive(split.over) && (
        <p
          role="alert"
          className="rounded-lg border border-warning/40 bg-warning/10 p-3 font-semibold"
        >
          {ar.project.over(formatAmount(split.over))}
        </p>
      )}
    </Card>
  );
}

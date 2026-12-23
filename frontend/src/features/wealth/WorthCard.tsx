import { Money } from '@/components/Money';
import { Card } from '@/components/ui/card';
import { ar } from '@/i18n/ar';
import type { Summary } from '@/lib/types';

/** Net worth and what it is made of. */
export function WorthCard({ worth }: { worth: Summary['net_worth'] }) {
  const lines = Object.entries(worth.lines).filter(([, value]) => /[1-9]/.test(value));

  return (
    <Card className="bg-primary text-primary-foreground">
      <p className="font-semibold">{ar.wealth.total}</p>
      <Money value={worth.total} className="text-3xl [&>span]:text-primary-foreground/80" />
      {worth.missing_prices.length > 0 && (
        <p className="mt-1 text-sm font-semibold">{ar.home.missingPrices}</p>
      )}
      {lines.length > 0 && (
        <dl className="mt-3 space-y-1 border-t border-primary-foreground/25 pt-3">
          {lines.map(([key, value]) => (
            <div key={key} className="flex justify-between gap-3">
              <dt>{ar.wealth.lines[key as keyof typeof ar.wealth.lines]}</dt>
              <dd>
                <Money value={value} className="[&>span]:text-primary-foreground/80" />
              </dd>
            </div>
          ))}
        </dl>
      )}
    </Card>
  );
}

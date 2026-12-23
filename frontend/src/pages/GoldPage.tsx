import { useState } from 'react';
import { Link } from 'react-router-dom';

import { Money } from '@/components/Money';
import { Row } from '@/components/Row';
import { Failed, Loading } from '@/components/States';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { WithData } from '@/components/WithData';
import { GoldPriceCard } from '@/features/prices/PriceCards';
import { GainRow, GoldLots } from '@/features/wealth/GoldSection';
import { SellSheet } from '@/features/wealth/SellSheet';
import { ar } from '@/i18n/ar';
import { useWealth } from '@/lib/data';
import { dayName } from '@/lib/dates';
import { formatPlain } from '@/lib/money';

export function GoldPage() {
  const wealth = useWealth();
  const [selling, setSelling] = useState(false);
  if (wealth.isPending) return <Loading />;
  if (wealth.isLoadingError)
    return <Failed error={wealth.error} onRetry={() => void wealth.refetch()} />;
  const { lots, total, sales } = wealth.data.gold;

  return (
    <WithData>
      {({ accounts }) => (
        <div className="space-y-4">
          {lots.length > 0 && (
            <Card className="space-y-3">
              <dl className="space-y-1.5">
                {total.value && (
                  <Row label={ar.gold.value}>
                    <Money value={total.value} className="text-2xl" />
                  </Row>
                )}
                <Row label={ar.gold.cost}>
                  <Money value={total.cost} />
                </Row>
                {total.gain && <GainRow gain={total.gain} />}
                <Row label={ar.gold.fine}>
                  <span className="font-bold">
                    {formatPlain(total.fine)} {ar.gold.gram}
                  </span>
                </Row>
              </dl>
              <Button variant="outline" className="w-full" onClick={() => setSelling(true)}>
                {ar.gold.sell}
              </Button>
            </Card>
          )}
          <GoldLots lots={lots} accounts={accounts} />
          <GoldPriceCard />
          {sales.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-bold text-muted-foreground">{ar.gold.sales}</h2>
              <div className="divide-y rounded-xl border bg-card">
                {sales.map((sale) => (
                  <Link
                    key={sale.operation_id}
                    to={`/edit/${sale.operation_id}`}
                    className="block space-y-1 p-4 hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  >
                    <span className="flex justify-between font-bold">
                      {formatPlain(sale.weight)} {ar.gold.gram}
                      <Money value={sale.proceeds} />
                    </span>
                    <dl>
                      <GainRow gain={sale.gain} />
                    </dl>
                    <span className="text-sm text-muted-foreground">{dayName(sale.date)}</span>
                  </Link>
                ))}
              </div>
            </section>
          )}
          {selling && (
            <SellSheet lots={lots} accounts={accounts} onClose={() => setSelling(false)} />
          )}
        </div>
      )}
    </WithData>
  );
}

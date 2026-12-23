import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import { Money } from '@/components/Money';
import { Row } from '@/components/Row';
import { Failed, Loading } from '@/components/States';
import { Button } from '@/components/ui/button';
import { Card, CardTitle } from '@/components/ui/card';
import { WithData } from '@/components/WithData';
import { PaySheet, YearSheet } from '@/features/zakat/ZakatSheets';
import { ar } from '@/i18n/ar';
import { useAct } from '@/lib/act';
import { http } from '@/lib/api';
import { confirm } from '@/lib/confirm';
import { dayName } from '@/lib/dates';
import { formatPlain, isPositive, shortPrice } from '@/lib/money';
import type { ZakatRecord } from '@/lib/types';

function Snapshot({ snapshot }: { snapshot: NonNullable<ZakatRecord['snapshot']> }) {
  const { prices, nisab } = snapshot;
  return (
    <Card>
      <CardTitle>{ar.zakat.asItWas}</CardTitle>
      <dl className="space-y-1.5">
        <Row label={ar.zakat.total}>
          <Money value={snapshot.total} />
        </Row>
        <Row label={`${ar.zakat.nisab} (${formatPlain(nisab.grams)} ${ar.zakat.gramOfGold})`}>
          <Money value={nisab.value ?? '0'} />
        </Row>
        <Row label={ar.zakat.rate}>
          <span className="font-bold">{formatPlain(snapshot.rate)}%</span>
        </Row>
        {prices.gold_24k && (
          <Row label={ar.zakat.goldPrice}>
            <Money value={shortPrice(prices.gold_24k)} />
          </Row>
        )}
        {prices.usd_egp && (
          <Row label={ar.manage.dollar}>
            <Money value={shortPrice(prices.usd_egp)} />
          </Row>
        )}
      </dl>
      <ul className="mt-3 divide-y border-t">
        {snapshot.lines.map((line) => (
          <li key={line.key} className="flex items-start justify-between gap-3 py-2">
            <span className="min-w-0">
              <span className="block font-semibold">{line.name}</span>
              <span className="text-sm text-muted-foreground">
                {line.included === null
                  ? ar.zakat.open
                  : line.included
                    ? `${ar.zakat.countedAt} ${formatPlain(line.percent)}%`
                    : ar.zakat.excluded}
              </span>
            </span>
            {line.value && <Money value={line.value} />}
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function ZakatYearPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { act, busy } = useAct();
  const [sheet, setSheet] = useState<'pay' | 'edit' | null>(null);
  const query = useQuery({
    queryKey: ['zakat', 'record', id],
    queryFn: async () => (await http.get<{ data: ZakatRecord }>(`/zakat/records/${id}`)).data.data,
  });
  if (query.isPending) return <Loading />;
  if (query.isLoadingError)
    return <Failed error={query.error} onRetry={() => void query.refetch()} />;
  const record = query.data;

  const remove = async () => {
    const yes = await confirm({
      title: `${ar.zakat.deleteTitle} ${record.hijri_year}؟`,
      lines: [ar.zakat.deleteBody],
      action: ar.common.delete,
    });
    if (!yes) return;
    await act(async () => {
      await http.delete(`/zakat/records/${record.id}`);
      // Before everything reloads, so that this page does not ask for what is gone.
      navigate('/wealth/zakat', { replace: true });
    });
  };

  return (
    <WithData>
      {({ accounts }) => (
        <div className="space-y-4">
          <Card className="space-y-3">
            <h2 className="text-lg font-extrabold">
              {ar.zakat.title} {record.hijri_year}
              {record.date && (
                <span className="block text-sm font-normal text-muted-foreground">
                  {dayName(record.date)}
                </span>
              )}
            </h2>
            <dl className="space-y-1.5">
              <Row label={ar.zakat.due}>
                <Money value={record.due} className="text-2xl" />
              </Row>
              <Row label={ar.zakat.paid}>
                <Money value={record.paid} />
              </Row>
              <Row label={ar.zakat.left}>
                <Money
                  value={record.left}
                  className={isPositive(record.left) ? 'text-warning' : ''}
                />
              </Row>
            </dl>
            <Button
              variant={isPositive(record.left) ? 'default' : 'outline'}
              className="w-full"
              onClick={() => setSheet('pay')}
            >
              {ar.zakat.pay}
            </Button>
          </Card>

          {record.payments.length > 0 && (
            <Card>
              <CardTitle>{ar.zakat.payments}</CardTitle>
              <ul className="-mx-2">
                {record.payments.map((p) => (
                  <li key={p.id}>
                    <Link
                      to={`/edit/${p.id}`}
                      className="flex min-h-11 items-center justify-between rounded-lg px-2 hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {dayName(p.date)}
                      <Money value={p.amount} />
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {record.snapshot && <Snapshot snapshot={record.snapshot} />}

          <div className="flex gap-2">
            {record.by_hand && (
              <Button variant="outline" className="flex-1" onClick={() => setSheet('edit')}>
                {ar.common.edit}
              </Button>
            )}
            <Button
              variant="destructive"
              className="flex-1"
              disabled={busy}
              onClick={() => void remove()}
            >
              {ar.common.delete}
            </Button>
          </div>

          {sheet === 'pay' && (
            <PaySheet record={record} accounts={accounts} onClose={() => setSheet(null)} />
          )}
          {sheet === 'edit' && <YearSheet record={record} onClose={() => setSheet(null)} />}
        </div>
      )}
    </WithData>
  );
}

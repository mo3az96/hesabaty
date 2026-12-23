import { ChevronLeft, Plus, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

import { Money } from '@/components/Money';
import { Row } from '@/components/Row';
import { Failed, Loading } from '@/components/States';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { WithData } from '@/components/WithData';
import { DecidedLine, OpenLine } from '@/features/zakat/ZakatLines';
import { FreezeSheet, RulesSheet, YearSheet } from '@/features/zakat/ZakatSheets';
import { ar } from '@/i18n/ar';
import { useZakat } from '@/lib/data';
import { dayName } from '@/lib/dates';
import { formatPlain, isPositive } from '@/lib/money';
import type { Zakat } from '@/lib/types';

function Ramadan({ hijri }: { hijri: Zakat['hijri'] }) {
  const { days, date } = hijri.ramadan;
  return (
    <p className="text-sm text-muted-foreground">
      {ar.zakat.today} {hijri.label}.{' '}
      {days === 0
        ? ar.zakat.inRamadan
        : `${ar.zakat.ramadanIn} ${days} ${ar.zakat.day}، ${dayName(date)}`}
    </p>
  );
}

export function ZakatPage() {
  const query = useZakat();
  const [sheet, setSheet] = useState<'freeze' | 'year' | 'rules' | null>(null);
  if (query.isPending) return <Loading />;
  if (query.isLoadingError)
    return <Failed error={query.error} onRetry={() => void query.refetch()} />;
  const zakat = query.data;
  const open = zakat.lines.filter((l) => l.included === null);
  const decided = zakat.lines.filter((l) => l.included !== null);
  const saved = zakat.records.find((r) => r.hijri_year === zakat.hijri.year);
  const close = () => setSheet(null);

  return (
    <WithData>
      {({ accounts }) => (
        <div className="space-y-4">
          <Ramadan hijri={zakat.hijri} />

          {saved && (
            <Card>
              <Link
                to={`/wealth/zakat/${saved.id}`}
                className="flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="flex-1 font-bold">
                  {ar.zakat.title} {saved.hijri_year} {ar.zakat.isSaved}
                  <span className="block text-sm font-normal text-muted-foreground">
                    {isPositive(saved.left) ? (
                      <>
                        {ar.zakat.left} <Money value={saved.left} />
                      </>
                    ) : (
                      ar.zakat.allPaid
                    )}
                  </span>
                </span>
                <ChevronLeft className="size-5 text-muted-foreground" />
              </Link>
            </Card>
          )}

          <Card className="space-y-3">
            {(open.length > 0 || zakat.unpriced > 0) && (
              <p className="flex items-start gap-2 font-semibold text-warning">
                <TriangleAlert className="mt-0.5 size-5 shrink-0" />
                {open.length > 0 ? ar.zakat.incomplete : ar.home.missingPrices}
              </p>
            )}
            <div>
              <p className="text-muted-foreground">{saved ? ar.zakat.dueNow : ar.zakat.due}</p>
              {zakat.due === null ? (
                <Link to="/settings/prices" className="font-bold text-primary">
                  {ar.zakat.needsGold}
                </Link>
              ) : (
                <Money value={zakat.due} className="text-4xl" />
              )}
              {zakat.reaches === false && (
                <p className="text-sm font-semibold text-muted-foreground">{ar.zakat.below}</p>
              )}
            </div>
            <dl className="space-y-1.5 border-t pt-3">
              <Row label={ar.zakat.total}>
                <Money value={zakat.total} />
              </Row>
              {zakat.nisab.value && (
                <Row
                  label={`${ar.zakat.nisab} (${formatPlain(zakat.nisab.grams)} ${ar.zakat.gramOfGold})`}
                >
                  <Money value={zakat.nisab.value} />
                </Row>
              )}
              <Row label={ar.zakat.rate}>
                <span className="font-bold">{formatPlain(zakat.rate)}%</span>
              </Row>
            </dl>
            {!saved && zakat.due !== null && (
              <Button size="lg" className="w-full" onClick={() => setSheet('freeze')}>
                {ar.zakat.freeze}
              </Button>
            )}
            <Button variant="ghost" className="w-full" onClick={() => setSheet('rules')}>
              {ar.zakat.rules}
            </Button>
            <p className="text-sm text-muted-foreground">{ar.zakat.note}</p>
          </Card>

          {open.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-bold text-warning">{ar.zakat.open}</h2>
              <ul className="divide-y rounded-xl border border-warning/40 bg-card">
                {open.map((line) => (
                  <OpenLine key={line.key} line={line} />
                ))}
              </ul>
            </section>
          )}
          {decided.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-bold text-muted-foreground">{ar.zakat.decided}</h2>
              <ul className="divide-y rounded-xl border bg-card">
                {decided.map((line) => (
                  <DecidedLine key={line.key} line={line} />
                ))}
              </ul>
            </section>
          )}

          <section className="space-y-2">
            <h2 className="text-sm font-bold text-muted-foreground">{ar.zakat.history}</h2>
            {zakat.records.length > 0 && (
              <div className="divide-y overflow-hidden rounded-xl border bg-card">
                {zakat.records.map((r) => (
                  <Link
                    key={r.id}
                    to={`/wealth/zakat/${r.id}`}
                    className="flex min-h-14 items-center gap-3 px-4 py-2 hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  >
                    <span className="flex-1">
                      <span className="block font-bold">{r.hijri_year}</span>
                      <span className="text-sm text-muted-foreground">
                        {isPositive(r.left) ? (
                          <>
                            {ar.zakat.left} <Money value={r.left} />
                          </>
                        ) : (
                          ar.zakat.allPaid
                        )}
                      </span>
                    </span>
                    <Money value={r.due} />
                    <ChevronLeft className="size-5 text-muted-foreground" />
                  </Link>
                ))}
              </div>
            )}
            <Button variant="soft" className="w-full" onClick={() => setSheet('year')}>
              <Plus />
              {ar.zakat.addYear}
            </Button>
          </section>

          {sheet === 'freeze' && <FreezeSheet zakat={zakat} accounts={accounts} onClose={close} />}
          {sheet === 'year' && <YearSheet onClose={close} />}
          {sheet === 'rules' && <RulesSheet zakat={zakat} onClose={close} />}
        </div>
      )}
    </WithData>
  );
}

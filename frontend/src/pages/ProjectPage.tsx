import { useState } from 'react';

import { ActionLink } from '@/components/ActionLink';
import { AmountInput } from '@/components/AmountInput';
import { DateInput } from '@/components/DateInput';
import { Field } from '@/components/Field';
import { Money } from '@/components/Money';
import { Row } from '@/components/Row';
import { Failed, Loading } from '@/components/States';
import { Button } from '@/components/ui/button';
import { Card, CardTitle } from '@/components/ui/card';
import { Sheet } from '@/components/ui/sheet';
import { WalletSelect } from '@/components/WalletSelect';
import { WithData } from '@/components/WithData';
import { Statement } from '@/features/operations/Statement';
import { AddToProject } from '@/features/wealth/AddToProject';
import { ProfitSplitCard } from '@/features/wealth/ProfitSplitCard';
import { ar } from '@/i18n/ar';
import { useAct } from '@/lib/act';
import { http } from '@/lib/api';
import { saveOperation, useWealth } from '@/lib/data';
import { dayName, fullDate, today } from '@/lib/dates';
import { finished, formatPlain, isPositive } from '@/lib/money';
import { usualWallet } from '@/lib/wallets';
import type { Account } from '@/lib/types';
import { newUuid } from '@/lib/uuid';

function RateSheet({ rate, onClose }: { rate: string | null; onClose: () => void }) {
  const { act, busy, errors } = useAct();
  const [value, setValue] = useState(formatPlain(rate));

  return (
    <Sheet title={ar.setup.rate} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void act(() => http.put('/setup', { profit_rate: value ? finished(value) : null })).then(
            (saved) => saved && onClose(),
          );
        }}
      >
        <Field id="rate" label={ar.setup.rate} error={errors.profit_rate?.[0]}>
          <AmountInput id="rate" big places={4} value={value} onChange={setValue} />
        </Field>
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {ar.common.save}
        </Button>
      </form>
    </Sheet>
  );
}

function DistributionSheet({ accounts, onClose }: { accounts: Account[]; onClose: () => void }) {
  const { act, busy, errors } = useAct();
  const [uuid] = useState(newUuid);
  const [amount, setAmount] = useState('');
  const [reinvested, setReinvested] = useState('');
  const [walletId, setWalletId] = useState(() => usualWallet(accounts));
  const [date, setDate] = useState(today());

  const save = async () => {
    const saved = await act(() =>
      saveOperation({
        uuid,
        type: 'distribution',
        amount: finished(amount),
        reinvested: isPositive(reinvested) ? finished(reinvested) : null,
        account_id: walletId,
        date,
      }),
    );
    if (saved) onClose();
  };

  return (
    <Sheet title={ar.project.distribute} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (isPositive(amount) && !busy) void save();
        }}
      >
        <Field id="distributed" label={ar.project.distributed} error={errors.amount?.[0]}>
          <AmountInput id="distributed" big value={amount} onChange={setAmount} />
        </Field>
        <Field id="reinvested" label={ar.project.reinvested} error={errors.reinvested?.[0]}>
          <AmountInput id="reinvested" value={reinvested} onChange={setReinvested} />
        </Field>
        <Field id="cash-into" label={ar.project.cashInto} error={errors.account_id?.[0]}>
          <WalletSelect
            id="cash-into"
            accounts={accounts}
            value={walletId}
            onChange={setWalletId}
          />
        </Field>
        <Field id="distribution-date" label={ar.entry.date} error={errors.date?.[0]}>
          <DateInput id="distribution-date" value={date} onChange={setDate} />
        </Field>
        <Button type="submit" size="lg" className="w-full" disabled={!isPositive(amount) || busy}>
          {ar.common.save}
        </Button>
      </form>
    </Sheet>
  );
}

export function ProjectPage() {
  const wealth = useWealth();
  const [sheet, setSheet] = useState<'rate' | 'distribution' | 'add' | null>(null);
  if (wealth.isPending) return <Loading />;
  if (wealth.isLoadingError)
    return <Failed error={wealth.error} onRetry={() => void wealth.refetch()} />;
  const { rate, earning, this_year, next_profit, next_date, deposits } = wealth.data.project;

  return (
    <WithData>
      {({ accounts }) => {
        const project = accounts.find((a) => a.key === 'project')!;
        const due = accounts.find((a) => a.key === 'profit_due')!;
        return (
          <div className="space-y-4">
            <Card className="space-y-3">
              <dl className="space-y-1.5">
                <Row label={ar.project.stake}>
                  <Money value={project.balance} className="text-2xl" />
                </Row>
                {earning !== project.balance && (
                  <Row label={ar.project.earning}>
                    <Money value={earning} />
                  </Row>
                )}
                {isPositive(next_profit) && (
                  <Row label={`${ar.project.nextProfit}، ${dayName(next_date)}`}>
                    <Money value={next_profit} />
                  </Row>
                )}
                <Row label={ar.project.thisYear}>
                  <Money value={this_year} />
                </Row>
              </dl>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">
                  {ar.project.rate}:{' '}
                  <b className="text-foreground">
                    {rate ? `${formatPlain(rate)}%` : ar.project.noRate}
                  </b>
                </span>
                <Button variant="ghost" onClick={() => setSheet('rate')}>
                  {ar.common.edit}
                </Button>
              </div>
              <div className="flex gap-2">
                <Button variant="soft" className="min-w-0 flex-1" onClick={() => setSheet('add')}>
                  {ar.project.add}
                </Button>
                <ActionLink to={`/transfer?from=${project.id}`}>{ar.project.withdraw}</ActionLink>
              </div>
              <Button variant="outline" className="w-full" onClick={() => setSheet('distribution')}>
                {ar.project.distribute}
              </Button>
            </Card>

            <ProfitSplitCard project={wealth.data.project} />

            {isPositive(due.balance) && (
              <Card className="space-y-3">
                <dl>
                  <Row label={ar.project.due}>
                    <Money value={due.balance} className="text-xl" />
                  </Row>
                </dl>
                <div className="flex gap-2">
                  <ActionLink to={`/transfer?from=${due.id}`}>{ar.project.receive}</ActionLink>
                  <ActionLink to={`/transfer?from=${due.id}&to=${project.id}`}>
                    {ar.project.reinvest}
                  </ActionLink>
                </div>
              </Card>
            )}

            {deposits.length > 0 && (
              <Card>
                <CardTitle>{ar.project.deposits}</CardTitle>
                <ul className="divide-y">
                  {deposits.map((d, i) => (
                    <li key={i} className="flex justify-between gap-3 py-2">
                      <span>
                        <span className="block font-semibold">{fullDate(d.date)}</span>
                        <span className="text-sm text-muted-foreground">
                          {d.earns_from <= today() ? ar.project.earnsSince : ar.project.earnsFrom}{' '}
                          {fullDate(d.earns_from)}
                        </span>
                      </span>
                      <Money value={d.amount} />
                    </li>
                  ))}
                </ul>
              </Card>
            )}

            <Statement accountId={project.id} />
            {sheet === 'rate' && <RateSheet rate={rate} onClose={() => setSheet(null)} />}
            {sheet === 'add' && (
              <AddToProject
                projectId={project.id}
                hasProfit={wealth.data.project.has_profit}
                onClose={() => setSheet(null)}
              />
            )}
            {sheet === 'distribution' && (
              <DistributionSheet accounts={accounts} onClose={() => setSheet(null)} />
            )}
          </div>
        );
      }}
    </WithData>
  );
}

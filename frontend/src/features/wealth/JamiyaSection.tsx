import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

import { ActionLink } from '@/components/ActionLink';
import { AmountInput } from '@/components/AmountInput';
import { Check } from '@/components/Check';
import { Field } from '@/components/Field';
import { Nothing } from '@/components/ItemButton';
import { Money } from '@/components/Money';
import { Row } from '@/components/Row';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Sheet } from '@/components/ui/sheet';
import { ar } from '@/i18n/ar';
import { useAct } from '@/lib/act';
import { http } from '@/lib/api';
import { useSetup } from '@/lib/data';
import { monthName, today } from '@/lib/dates';
import { finished, formatPlain, isNegative, isPositive } from '@/lib/money';
import type { Account, Jamiya } from '@/lib/types';

import { openingInstalment, recordsOpeningMonth } from './openingMonth';
import { payInstalment } from './payInstalment';

/** `like`: a new share of the same circle. What differs between shares is left to fill in. */
function JamiyaSheet({
  jamiya,
  like,
  onClose,
}: {
  jamiya?: Jamiya;
  like?: Jamiya;
  onClose: () => void;
}) {
  const { act, busy, errors } = useAct();
  const same = jamiya ?? like;
  const [form, setForm] = useState({
    name: jamiya?.name ?? '',
    instalment: formatPlain(jamiya?.instalment),
    months: String(same?.months ?? ''),
    start: (same?.start_month ?? today()).slice(0, 7),
    my_turn: String(jamiya?.my_turn ?? ''),
    payout: formatPlain(jamiya?.payout),
    paid_before: String(same?.paid_before ?? ''),
    received_before: same?.received_before ?? false,
    fed_by_profit: same?.fed_by_profit ?? false,
  });
  const set = (changes: Partial<typeof form>) => setForm({ ...form, ...changes });
  const ready =
    form.name.trim() !== '' &&
    isPositive(form.instalment) &&
    isPositive(form.months) &&
    isPositive(form.my_turn) &&
    /^\d{4}-\d{2}$/.test(form.start);

  const setup = useSetup().data;
  // A jam'iya added later on is outside the opening month: its profit has been and gone.
  const opening =
    setup && (jamiya || !setup.done || setup.opening_date > today()) ? setup.opening_date : null;
  const instalment = opening && openingInstalment(form.start, form.months, opening);
  const recorded = !!opening && form.fed_by_profit && recordsOpeningMonth(opening);

  const save = async () => {
    const { start, ...rest } = form;
    const body = {
      ...rest,
      name: form.name.trim(),
      instalment: finished(form.instalment),
      payout: isPositive(form.payout) ? finished(form.payout) : null,
      paid_before: form.paid_before || '0',
      start_month: `${start}-01`,
    };
    const saved = await act(() =>
      jamiya ? http.put(`/jamiyas/${jamiya.id}`, body) : http.post('/jamiyas', body),
    );
    if (saved) onClose();
  };

  const number = (
    name: 'instalment' | 'months' | 'my_turn' | 'payout' | 'paid_before',
    label: string,
    places = 0,
  ) => (
    <Field id={`jamiya-${name}`} label={label} error={errors[name]?.[0]}>
      <AmountInput
        id={`jamiya-${name}`}
        places={places}
        value={form[name]}
        onChange={(value) => set({ [name]: places ? value : value.replace('.', '') })}
      />
    </Field>
  );

  return (
    <Sheet title={jamiya?.name ?? (like ? ar.jamiya.addShare : ar.jamiya.add)} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (ready && !busy) void save();
        }}
      >
        <Field id="jamiya-name" label={ar.jamiya.name} error={errors.name?.[0]}>
          <Input
            id="jamiya-name"
            maxLength={60}
            value={form.name}
            onChange={(event) => set({ name: event.target.value })}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          {number('instalment', ar.jamiya.instalment, 2)}
          {number('months', ar.jamiya.months)}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field id="jamiya-start" label={ar.jamiya.start} error={errors.start_month?.[0]}>
            <Input
              id="jamiya-start"
              type="month"
              className="px-2"
              placeholder="2027-01"
              value={form.start}
              onChange={(event) => set({ start: event.target.value })}
            />
          </Field>
          {number('my_turn', ar.jamiya.turn)}
        </div>
        <Check
          label={ar.jamiya.fed}
          checked={form.fed_by_profit}
          onChange={(fed_by_profit) => set({ fed_by_profit })}
        />
        <div className="space-y-1.5">
          {number('paid_before', ar.jamiya.paidBefore)}
          {opening && instalment && (
            <p className="text-sm text-muted-foreground">
              {(recorded ? ar.setup.monthRecorded : ar.jamiya.notRecorded)(monthName(opening))}
            </p>
          )}
        </div>
        <Check
          label={ar.jamiya.receivedBefore}
          checked={form.received_before}
          onChange={(received_before) => set({ received_before })}
        />
        <Field id="jamiya-payout" label={ar.jamiya.payout} error={errors.payout?.[0]}>
          <AmountInput
            id="jamiya-payout"
            value={form.payout}
            onChange={(payout) => set({ payout })}
            placeholder={
              isPositive(form.instalment) && isPositive(form.months)
                ? formatPlain((Number(form.instalment) * Number(form.months)).toFixed(2))
                : '0'
            }
          />
        </Field>
        {recorded && instalment && Number(form.paid_before) >= instalment && (
          <p
            role="alert"
            className="rounded-lg border border-warning/40 bg-warning/10 p-3 font-semibold"
          >
            {ar.jamiya.countedTwice(monthName(opening), instalment - 1)}
          </p>
        )}
        <Button type="submit" size="lg" className="w-full" disabled={!ready || busy}>
          {ar.common.save}
        </Button>
      </form>
    </Sheet>
  );
}

export function Jamiyas({ jamiyas, accounts }: { jamiyas: Jamiya[]; accounts: Account[] }) {
  const [editing, setEditing] = useState<Jamiya | 'new' | null>(null);
  const [like, setLike] = useState<Jamiya | null>(null);
  const { act, busy } = useAct();

  return (
    <div className="space-y-2">
      {jamiyas.length === 0 && <Nothing>{ar.jamiya.empty}</Nothing>}
      {jamiyas.map((jamiya) => {
        const balance = accounts.find((a) => a.id === jamiya.account_id)?.balance ?? '0';
        return (
          <Card key={jamiya.id} className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold">{jamiya.name}</h3>
              <Button variant="ghost" className="-my-2" onClick={() => setEditing(jamiya)}>
                {ar.common.edit}
              </Button>
            </div>
            <dl className="space-y-1">
              <Row label={isNegative(balance) ? ar.jamiya.owed : ar.jamiya.saved}>
                <Money
                  value={balance.replace('-', '')}
                  className={isNegative(balance) ? 'text-expense' : ''}
                />
              </Row>
              <Row label={ar.jamiya.paid}>
                <Money value={jamiya.paid} />
              </Row>
              {isPositive(jamiya.remaining) && (
                <Row label={ar.jamiya.remaining} className="text-warning">
                  <Money value={jamiya.remaining} className="text-warning" />
                </Row>
              )}
              {isPositive(jamiya.received) ? (
                <Row label={ar.jamiya.received}>
                  <Money value={jamiya.received} />
                </Row>
              ) : (
                <Row label={`${ar.jamiya.payoutMonth} ${monthName(jamiya.payout_month)}`}>
                  <Money value={jamiya.total_payout} />
                </Row>
              )}
              <Row label={ar.jamiya.monthsLeft}>
                <span className="font-bold">{jamiya.months_left}</span>
              </Row>
            </dl>
            <div className="flex gap-2">
              <Link
                to={`/log?account_id=${jamiya.account_id}`}
                className="flex h-11 items-center font-bold text-primary"
              >
                {ar.jamiya.history}
              </Link>
              {jamiya.months_left > 0 && (
                <Button variant="ghost" className="ms-auto" onClick={() => setLike(jamiya)}>
                  <Plus />
                  {ar.jamiya.addShare}
                </Button>
              )}
              {jamiya.months_left === 0 && !/[1-9]/.test(balance) && (
                <Button
                  variant="outline"
                  className="flex-1"
                  disabled={busy}
                  onClick={() =>
                    void act(() => http.put(`/accounts/${jamiya.account_id}`, { archived: true }))
                  }
                >
                  {ar.jamiya.done}
                </Button>
              )}
            </div>
            {(isPositive(jamiya.remaining) || jamiya.payout_due) && (
              <div className="flex gap-2">
                {isPositive(jamiya.remaining) && (
                  <ActionLink to={payInstalment(accounts, jamiya.account_id, jamiya.remaining)}>
                    {ar.jamiya.pay}
                  </ActionLink>
                )}
                {jamiya.payout_due && (
                  <ActionLink to={`/transfer?from=${jamiya.account_id}`}>
                    {ar.jamiya.collect}
                  </ActionLink>
                )}
              </div>
            )}
          </Card>
        );
      })}
      <Button variant="soft" className="w-full" onClick={() => setEditing('new')}>
        <Plus />
        {ar.jamiya.add}
      </Button>
      {editing && (
        <JamiyaSheet
          jamiya={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
      {like && <JamiyaSheet like={like} onClose={() => setLike(null)} />}
    </div>
  );
}

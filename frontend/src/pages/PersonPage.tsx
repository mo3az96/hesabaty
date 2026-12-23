import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';

import { ActionLink } from '@/components/ActionLink';
import { AmountInput } from '@/components/AmountInput';
import { Segmented } from '@/components/Choice';
import { Field } from '@/components/Field';
import { Money } from '@/components/Money';
import { Failed, Loading } from '@/components/States';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Sheet } from '@/components/ui/sheet';
import { WithData } from '@/components/WithData';
import { Statement } from '@/features/operations/Statement';
import { NetLine } from '@/features/wealth/PeopleSection';
import { ar } from '@/i18n/ar';
import { useAct } from '@/lib/act';
import { http } from '@/lib/api';
import { saveOperation, useWealth } from '@/lib/data';
import { dayName, today } from '@/lib/dates';
import { finished, formatPlain, isNegative, isPositive } from '@/lib/money';
import type { PersonAccount } from '@/lib/types';
import { newUuid } from '@/lib/uuid';

function EditSheet({ person, onClose }: { person: PersonAccount; onClose: () => void }) {
  const { act, busy, errors } = useAct();
  const [name, setName] = useState(person.name);
  const [kind, setKind] = useState<'loan' | 'current'>(person.is_loan ? 'loan' : 'current');
  const [due, setDue] = useState(person.due_date ?? '');
  const loan = kind === 'loan';

  return (
    <Sheet title={person.name} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!name.trim() || busy) return;
          void act(() =>
            http.put(`/person-accounts/${person.id}`, {
              name: name.trim(),
              is_loan: loan,
              due_date: (loan && due) || null,
            }),
          ).then((saved) => saved && onClose());
        }}
      >
        <Field id="person-name" label={ar.manage.name} error={errors.name?.[0]}>
          <Input
            id="person-name"
            maxLength={50}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <Segmented
          label={ar.people.kind}
          options={[
            ['loan', ar.people.loan],
            ['current', ar.people.current],
          ]}
          value={kind}
          onChange={setKind}
        />
        {loan && (
          <Field id="person-due" label={ar.people.due}>
            <Input
              id="person-due"
              type="date"
              value={due}
              onChange={(event) => setDue(event.target.value)}
            />
          </Field>
        )}
        <Button type="submit" size="lg" className="w-full" disabled={!name.trim() || busy}>
          {ar.common.save}
        </Button>
      </form>
    </Sheet>
  );
}

/** What will never be paid back, by them or by me. */
function WriteOffSheet({ person, onClose }: { person: PersonAccount; onClose: () => void }) {
  const { act, busy, errors } = useAct();
  const [uuid] = useState(newUuid);
  const owe = isNegative(person.balance);
  const [amount, setAmount] = useState(formatPlain(person.balance.replace('-', '')));

  return (
    <Sheet title={owe ? ar.people.writeOffMine : ar.people.writeOff} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!isPositive(amount) || busy) return;
          void act(() =>
            saveOperation({
              uuid,
              type: 'write_off',
              account_id: person.id,
              amount: (owe ? '-' : '') + finished(amount),
              date: today(),
            }),
          ).then((saved) => saved && onClose());
        }}
      >
        <p className="text-muted-foreground">
          {owe ? ar.people.forgivenHint : ar.people.writeOffHint}
        </p>
        <Field id="write-off" label={ar.entry.amount} error={errors.amount?.[0]}>
          <AmountInput id="write-off" big value={amount} onChange={setAmount} />
        </Field>
        <Button type="submit" size="lg" className="w-full" disabled={!isPositive(amount) || busy}>
          {ar.common.save}
        </Button>
      </form>
    </Sheet>
  );
}

export function PersonPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const wealth = useWealth();
  const { act, busy } = useAct();
  const [sheet, setSheet] = useState<'edit' | 'writeOff' | null>(null);
  if (wealth.isPending) return <Loading />;
  if (wealth.isLoadingError)
    return <Failed error={wealth.error} onRetry={() => void wealth.refetch()} />;
  const person = wealth.data.people.find((p) => p.id === id);

  if (!person)
    return (
      <WithData>
        {({ accounts }) => {
          const fund = accounts.find((a) => a.id === id && a.kind === 'fund_loan');
          if (!fund) return <Navigate to="/wealth" replace />;
          return (
            <div className="space-y-4">
              <Card className="space-y-2">
                <h2 className="text-lg font-extrabold">{ar.people.fund}</h2>
                <NetLine balance={fund.balance} currency={fund.currency} className="text-3xl" />
                <p className="text-sm text-muted-foreground">{ar.people.fundHint}</p>
              </Card>
              <Statement accountId={id} />
            </div>
          );
        }}
      </WithData>
    );

  const open = /[1-9]/.test(person.balance);
  const { loan } = person;
  const done = loan ? Math.min(100, (Number(loan.repaid) / Number(loan.amount)) * 100) : 0;

  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="min-w-0 truncate text-lg font-extrabold">{person.name}</h2>
          <Button variant="ghost" className="-my-2" onClick={() => setSheet('edit')}>
            {ar.common.edit}
          </Button>
        </div>
        <NetLine balance={person.balance} currency={person.currency} className="text-3xl" />
        {loan && (
          <div className="space-y-1">
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary" style={{ width: `${done}%` }} />
            </div>
            <p className="text-sm text-muted-foreground">
              {ar.people.repaid} <Money value={loan.repaid} currency={person.currency} />{' '}
              {ar.people.of} <Money value={loan.amount} currency={person.currency} />
            </p>
          </div>
        )}
        {person.due_date && open && (
          <p className={person.due_date <= today() ? 'font-semibold text-warning' : ''}>
            {ar.people.dueOn}: {dayName(person.due_date)}
            {person.due_date < today() && ` (${ar.people.late})`}
          </p>
        )}
        <div className="flex gap-2">
          <ActionLink to={`/transfer?to=${id}`}>{ar.people.give}</ActionLink>
          <ActionLink to={`/transfer?from=${id}`}>{ar.people.take}</ActionLink>
          <ActionLink to={`/add?account=${id}`}>{ar.people.paidForMe}</ActionLink>
        </div>
        {open ? (
          <Button variant="outline" className="w-full" onClick={() => setSheet('writeOff')}>
            {isNegative(person.balance) ? ar.people.writeOffMine : ar.people.writeOff}
          </Button>
        ) : (
          <Button
            variant="outline"
            className="w-full"
            disabled={busy}
            onClick={() =>
              void act(() => http.put(`/accounts/${id}`, { archived: true })).then(
                (saved) => saved && navigate('/wealth', { replace: true }),
              )
            }
          >
            {ar.people.archive}
          </Button>
        )}
      </Card>
      <Statement accountId={id} currency={person.currency} />
      {sheet === 'edit' && <EditSheet person={person} onClose={() => setSheet(null)} />}
      {sheet === 'writeOff' && <WriteOffSheet person={person} onClose={() => setSheet(null)} />}
    </div>
  );
}

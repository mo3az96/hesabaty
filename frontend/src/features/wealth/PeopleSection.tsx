import { ChevronLeft, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { AmountInput } from '@/components/AmountInput';
import { Segmented } from '@/components/Choice';
import { DateInput } from '@/components/DateInput';
import { Field } from '@/components/Field';
import { Nothing } from '@/components/ItemButton';
import { Money } from '@/components/Money';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet } from '@/components/ui/sheet';
import { WalletSelect } from '@/components/WalletSelect';
import { ar } from '@/i18n/ar';
import { useAct } from '@/lib/act';
import { http } from '@/lib/api';
import { askingFirst } from '@/lib/data';
import { today } from '@/lib/dates';
import { finished, isNegative, isPositive } from '@/lib/money';
import { usualWallet } from '@/lib/wallets';
import type { Bootstrap, Currency, PersonAccount } from '@/lib/types';
import { newUuid } from '@/lib/uuid';

/** "ليك 1,550", "عليك 1,550" or "خالصين". */
export function NetLine({
  balance,
  currency,
  className,
}: {
  balance: string;
  currency: Currency;
  className?: string;
}) {
  if (!/[1-9]/.test(balance))
    return <span className="font-bold text-muted-foreground">{ar.people.even}</span>;
  const owe = isNegative(balance);
  return (
    <span className="whitespace-nowrap">
      <span className="me-1.5 text-sm text-muted-foreground">
        {owe ? ar.people.onMe : ar.people.forMe}
      </span>
      <Money
        value={balance.replace('-', '')}
        currency={currency}
        className={`${owe ? 'text-expense' : 'text-income'} ${className ?? ''}`}
      />
    </span>
  );
}

function NewSheet({ data, onClose }: { data: Bootstrap; onClose: () => void }) {
  const navigate = useNavigate();
  const { act, busy, errors } = useAct();
  const [uuid] = useState(newUuid);
  const [kind, setKind] = useState<'loan' | 'current'>('loan');
  const [name, setName] = useState('');
  const [currency, setCurrency] = useState<Currency>('EGP');
  const [side, setSide] = useState<'lent' | 'borrowed'>('lent');
  const [amount, setAmount] = useState('');
  const [walletId, setWalletId] = useState(() => usualWallet(data.accounts));
  const [date, setDate] = useState(today());
  const [due, setDue] = useState('');
  const loan = kind === 'loan';
  const ready = name.trim() !== '' && (!loan || isPositive(amount));

  const save = async () => {
    let id = 0;
    const saved = await act(() =>
      askingFirst(async (accept_negative) => {
        const { data: made } = await http.post<{ data: { id: number } }>('/person-accounts', {
          uuid,
          name: name.trim(),
          currency,
          is_loan: loan,
          amount: isPositive(amount) ? finished(amount) : null,
          i_owe: side === 'borrowed',
          account_id: walletId,
          date,
          due_date: (loan && due) || null,
          accept_negative,
        });
        id = made.data.id;
        return id;
      }),
    );
    if (saved) navigate(`/wealth/people/${id}`);
  };

  return (
    <Sheet title={ar.people.new} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (ready && !busy) void save();
        }}
      >
        <div className="space-y-1.5">
          <Segmented
            label={ar.people.kind}
            options={[
              ['loan', ar.people.loan],
              ['current', ar.people.current],
            ]}
            value={kind}
            onChange={setKind}
          />
          <p className="text-sm text-muted-foreground">
            {loan ? ar.people.loanHint : ar.people.currentHint}
          </p>
        </div>
        <Field id="who" label={ar.people.who} error={errors.name?.[0]}>
          <Input
            id="who"
            list="known-people"
            maxLength={50}
            autoComplete="off"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <datalist id="known-people">
            {data.people
              .filter((p) => !p.archived)
              .map((p) => (
                <option key={p.id} value={p.name} />
              ))}
          </datalist>
        </Field>
        <Segmented
          label={ar.people.kind}
          options={[
            ['lent', ar.people.lent],
            ['borrowed', ar.people.borrowed],
          ]}
          value={side}
          onChange={setSide}
        />
        <Segmented
          label={ar.manage.currency}
          options={[
            ['EGP', ar.manage.pounds],
            ['USD', ar.manage.dollars],
          ]}
          value={currency}
          onChange={(next) => {
            setCurrency(next);
            setWalletId(usualWallet(data.accounts, next));
          }}
        />
        <Field id="loan-amount" label={ar.entry.amount} error={errors.amount?.[0]}>
          <AmountInput id="loan-amount" big value={amount} onChange={setAmount} />
        </Field>
        {(loan || isPositive(amount)) && (
          <>
            <Field
              id="loan-wallet"
              label={side === 'lent' ? ar.people.from : ar.people.into}
              error={errors.account_id?.[0]}
            >
              <WalletSelect
                id="loan-wallet"
                accounts={data.accounts}
                currency={currency}
                value={walletId}
                onChange={setWalletId}
                none={ar.people.before}
              />
            </Field>
            {walletId && (
              <Field id="loan-date" label={ar.entry.date} error={errors.date?.[0]}>
                <DateInput id="loan-date" value={date} onChange={setDate} />
              </Field>
            )}
          </>
        )}
        {loan && (
          <Field id="loan-due" label={ar.people.due} error={errors.due_date?.[0]}>
            <Input
              id="loan-due"
              type="date"
              value={due}
              onChange={(event) => setDue(event.target.value)}
            />
          </Field>
        )}
        <Button type="submit" size="lg" className="w-full" disabled={!ready || busy}>
          {ar.common.save}
        </Button>
      </form>
    </Sheet>
  );
}

export function PeopleList({ people, data }: { people: PersonAccount[]; data: Bootstrap }) {
  const [adding, setAdding] = useState(false);
  const fund = data.accounts.find((a) => a.kind === 'fund_loan' && /[1-9]/.test(a.balance));
  const rows = [
    ...people.map((p) => ({ ...p, detail: p.is_loan ? ar.people.loan : ar.people.current })),
    ...(fund ? [{ ...fund, name: ar.people.fund, detail: ar.people.loan }] : []),
  ];

  return (
    <div className="space-y-2">
      {rows.length === 0 ? (
        <Nothing>{ar.people.empty}</Nothing>
      ) : (
        <div className="divide-y overflow-hidden rounded-xl border bg-card">
          {rows.map((p) => (
            <Link
              key={p.id}
              to={`/wealth/people/${p.id}`}
              className="flex min-h-14 items-center gap-3 px-4 py-2 hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold">{p.name}</span>
                <span className="text-sm text-muted-foreground">{p.detail}</span>
              </span>
              <NetLine balance={p.balance} currency={p.currency} />
              <ChevronLeft className="size-5 text-muted-foreground" />
            </Link>
          ))}
        </div>
      )}
      <Button variant="soft" className="w-full" onClick={() => setAdding(true)}>
        <Plus />
        {ar.people.new}
      </Button>
      {adding && <NewSheet data={data} onClose={() => setAdding(false)} />}
    </div>
  );
}

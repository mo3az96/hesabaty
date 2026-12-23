import { Plus } from 'lucide-react';
import { useState } from 'react';

import { AmountInput } from '@/components/AmountInput';
import { Segmented } from '@/components/Choice';
import { Field } from '@/components/Field';
import { ItemButton, Nothing } from '@/components/ItemButton';
import { Money } from '@/components/Money';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet } from '@/components/ui/sheet';
import { ar } from '@/i18n/ar';
import { useAct } from '@/lib/act';
import { http } from '@/lib/api';
import { finished, formatPlain, isNegative, isPositive } from '@/lib/money';
import type { Account, Currency, Setup } from '@/lib/types';

function PersonSheet({
  account,
  opening,
  onClose,
}: {
  account?: Account;
  opening?: string;
  onClose: () => void;
}) {
  const { act, busy, errors } = useAct();
  // Kept when only the balance failed to save, so trying again does not add the person twice.
  const [id, setId] = useState(account?.id);
  const [name, setName] = useState(account?.name ?? '');
  const [currency, setCurrency] = useState<Currency>(account?.currency ?? 'EGP');
  const [side, setSide] = useState<'mine' | 'theirs'>(
    opening && isNegative(opening) ? 'theirs' : 'mine',
  );
  const [amount, setAmount] = useState(formatPlain(opening?.replace('-', '')));
  const ready = name.trim() !== '' && (isPositive(amount) || !!account);

  const save = async () => {
    const saved = await act(async () => {
      let target = id;
      if (!target) {
        const { data } = await http.post<{ data: Account }>('/accounts', {
          kind: 'person',
          name: name.trim(),
          currency,
        });
        target = data.data.id;
        setId(target);
      }
      const value = isPositive(amount) ? (side === 'theirs' ? '-' : '') + finished(amount) : null;
      await http.put('/setup', { balances: { [target]: value } });
    });
    if (saved) onClose();
  };

  return (
    <Sheet title={account?.name ?? ar.people.add} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (ready && !busy) void save();
        }}
      >
        {!account && (
          <>
            <Field id="person-name" label={ar.manage.name} error={errors.name?.[0]}>
              <Input
                id="person-name"
                maxLength={60}
                disabled={!!id}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </Field>
            <Segmented
              label={ar.manage.currency}
              options={[
                ['EGP', ar.manage.pounds],
                ['USD', ar.manage.dollars],
              ]}
              value={currency}
              onChange={setCurrency}
            />
          </>
        )}
        <Segmented
          label={ar.setup.steps.people}
          options={[
            ['mine', ar.people.owesMe],
            ['theirs', ar.people.iOwe],
          ]}
          value={side}
          onChange={setSide}
        />
        <Field
          id="person-amount"
          label={ar.entry.amount}
          error={Object.entries(errors).find(([key]) => key.startsWith('balances'))?.[1][0]}
        >
          <AmountInput id="person-amount" big value={amount} onChange={setAmount} />
        </Field>
        <Button type="submit" size="lg" className="w-full" disabled={!ready || busy}>
          {ar.common.save}
        </Button>
      </form>
    </Sheet>
  );
}

export function People({ accounts, setup }: { accounts: Account[]; setup: Setup }) {
  const [editing, setEditing] = useState<Account | 'new' | null>(null);
  const people = accounts.filter((a) => a.kind === 'person' && !a.archived);

  return (
    <div className="space-y-2">
      {people.length === 0 && <Nothing>{ar.people.empty}</Nothing>}
      {people.map((a) => {
        const opening = setup.balances[a.id] ?? '0';
        return (
          <ItemButton key={a.id} onClick={() => setEditing(a)}>
            <span className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate font-bold">{a.name}</span>
              <span>
                <span className="me-2 text-sm text-muted-foreground">
                  {isNegative(opening) ? ar.people.iOwe : ar.people.owesMe}
                </span>
                <Money value={opening.replace('-', '')} currency={a.currency} />
              </span>
            </span>
          </ItemButton>
        );
      })}
      <Button variant="soft" className="w-full" onClick={() => setEditing('new')}>
        <Plus />
        {ar.people.add}
      </Button>
      {editing && (
        <PersonSheet
          account={editing === 'new' ? undefined : editing}
          opening={editing === 'new' ? undefined : setup.balances[editing.id]}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

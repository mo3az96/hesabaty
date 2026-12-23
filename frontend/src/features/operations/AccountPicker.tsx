import { ArrowLeftRight, ReceiptText, Scale } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { AccountCard } from '@/components/AccountCard';
import { Button } from '@/components/ui/button';
import { ar } from '@/i18n/ar';
import type { Account } from '@/lib/types';

import { AdjustSheet } from './AdjustSheet';

const holdsCash = (a: Account) => ['wallet', 'savings', 'house'].includes(a.kind);

/** Tap one account and then another to move money between them; the first tap also offers what can be done with it. */
export function AccountPicker({
  groups,
  card,
}: {
  groups: { title?: string; accounts: Account[] }[];
  /** Accounts shown above the others in their own way, which can be tapped just the same. */
  card?: {
    accounts: Account[];
    render: (selectedId: number | null, tap: (account: Account) => void) => ReactNode;
  };
}) {
  const navigate = useNavigate();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [adjusting, setAdjusting] = useState<Account | null>(null);
  const selected = [...(card?.accounts ?? []), ...groups.flatMap((g) => g.accounts)].find(
    (a) => a.id === selectedId,
  );

  const tap = (account: Account) => {
    if (!selected) setSelectedId(account.id);
    else if (selected.id === account.id) setSelectedId(null);
    else navigate(`/transfer?from=${selected.id}&to=${account.id}`);
  };

  const actionsFor = (accounts: Account[]) =>
    selected &&
    accounts.includes(selected) && (
      <div className="mt-2 space-y-2 rounded-lg bg-accent p-3 text-accent-foreground">
        <p className="text-sm font-semibold">
          {selected.name}: {ar.account.pickSecond}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            className="flex-1 whitespace-nowrap px-3 text-sm"
            onClick={() => navigate(`/transfer?from=${selected.id}`)}
          >
            <ArrowLeftRight />
            {ar.account.transfer}
          </Button>
          {holdsCash(selected) && (
            <Button
              variant="outline"
              className="flex-1 whitespace-nowrap px-3 text-sm"
              onClick={() => setAdjusting(selected)}
            >
              <Scale />
              {ar.adjust.title}
            </Button>
          )}
          <Button
            variant="outline"
            className="flex-1 whitespace-nowrap px-3 text-sm"
            onClick={() => navigate(`/log?account_id=${selected.id}`)}
          >
            <ReceiptText />
            {ar.account.history}
          </Button>
        </div>
      </div>
    );

  return (
    <div className="space-y-4">
      {card && (
        <div>
          {card.render(selectedId, tap)}
          {actionsFor(card.accounts)}
        </div>
      )}
      {groups.map(
        ({ title, accounts }) =>
          accounts.length > 0 && (
            <section key={title ?? ''}>
              {title && <h2 className="mb-2 text-sm font-bold text-muted-foreground">{title}</h2>}
              <div className="grid grid-cols-2 gap-2">
                {accounts.map((a) => (
                  <AccountCard
                    key={a.id}
                    account={a}
                    selected={a.id === selectedId}
                    onClick={() => tap(a)}
                  />
                ))}
              </div>
              {actionsFor(accounts)}
            </section>
          ),
      )}
      {adjusting && (
        <AdjustSheet
          account={adjusting}
          onClose={() => {
            setAdjusting(null);
            setSelectedId(null);
          }}
        />
      )}
    </div>
  );
}

import { useState } from 'react';
import { Link } from 'react-router-dom';

import { Nothing } from '@/components/ItemButton';
import { Money } from '@/components/Money';
import { Failed, Loading } from '@/components/States';
import { WithData } from '@/components/WithData';
import { ar } from '@/i18n/ar';
import { useStatement } from '@/lib/data';
import { dayName } from '@/lib/dates';
import { isNegative } from '@/lib/money';
import type { Currency } from '@/lib/types';

import { describe } from './describe';
import { OperationSheet } from './OperationSheet';

/** Every movement of one account with the balance after it, newest first. */
export function Statement({
  accountId,
  currency = 'EGP',
}: {
  accountId: number;
  currency?: Currency;
}) {
  const statement = useStatement(accountId);
  const [openId, setOpenId] = useState<number | null>(null);

  return (
    <section>
      <h2 className="mb-2 text-sm font-bold text-muted-foreground">{ar.statement.title}</h2>
      {statement.isPending ? (
        <Loading />
      ) : statement.isLoadingError ? (
        <Failed error={statement.error} onRetry={() => void statement.refetch()} />
      ) : statement.data.data.length === 0 ? (
        <Nothing>{ar.statement.empty}</Nothing>
      ) : (
        <WithData>
          {(data) => {
            const open = statement.data.data.find((o) => o.id === openId);
            return (
              <>
                <div className="divide-y overflow-hidden rounded-xl border bg-card">
                  {statement.data.data.map((o) => {
                    const line = statement.data.lines[o.id];
                    return (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => setOpenId(o.id)}
                        className="flex min-h-16 w-full items-center gap-3 px-4 py-2.5 text-start hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-bold">
                            {describe(o, data).title}
                          </span>
                          <span className="text-sm text-muted-foreground">{dayName(o.date)}</span>
                        </span>
                        {line && (
                          <span className="shrink-0 text-end">
                            <Money
                              value={line.change}
                              currency={currency}
                              className={isNegative(line.change) ? 'text-expense' : 'text-income'}
                            />
                            <span className="block text-sm text-muted-foreground">
                              {ar.statement.balance}{' '}
                              <Money value={line.balance} currency={currency} />
                            </span>
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
                {statement.data.more && (
                  <Link
                    to={`/log?account_id=${accountId}`}
                    className="flex h-11 items-center justify-center font-bold text-primary"
                  >
                    {ar.statement.all}
                  </Link>
                )}
                {open && (
                  <OperationSheet operation={open} data={data} onClose={() => setOpenId(null)} />
                )}
              </>
            );
          }}
        </WithData>
      )}
    </section>
  );
}

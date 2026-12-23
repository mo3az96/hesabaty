import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDownUp, ChevronDown, MoveDown } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { AccountCard } from '@/components/AccountCard';
import { AmountInput } from '@/components/AmountInput';
import { Chip, Segmented } from '@/components/Choice';
import { Field } from '@/components/Field';
import { Money } from '@/components/Money';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ar } from '@/i18n/ar';
import { errorBody, errorMessage, http } from '@/lib/api';
import { type OperationInput, refresh, saveOperation } from '@/lib/data';
import { today } from '@/lib/dates';
import { useDebounced } from '@/lib/debounce';
import { finished, formatAmount, formatPlain, isNegative, isPositive } from '@/lib/money';
import type { Account, Bootstrap, Operation, Preview } from '@/lib/types';
import { cn } from '@/lib/utils';
import { saveOrQueue, useUndo } from '@/lib/offline/save';
import { verdict } from '@/lib/offline/sync';
import { newUuid } from '@/lib/uuid';

const isMine = (a?: Account) => a?.kind === 'wallet' || a?.kind === 'savings';

function Side({
  label,
  accounts,
  chosen,
  onPick,
}: {
  label: string;
  accounts: Account[];
  chosen?: Account;
  onPick: (id: number | null) => void;
}) {
  if (chosen)
    return (
      <div>
        <h2 className="mb-1.5 text-sm font-bold">{label}</h2>
        <div className="flex items-center gap-2 rounded-lg border border-primary bg-accent p-3">
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold">{chosen.name}</p>
            <Money
              value={chosen.balance}
              currency={chosen.currency}
              className="text-sm text-muted-foreground"
            />
          </div>
          <Button variant="ghost" onClick={() => onPick(null)}>
            {ar.transfer.change}
          </Button>
        </div>
      </div>
    );

  const groups = [
    [ar.transfer.groups.wallets, accounts.filter(isMine)],
    [ar.transfer.groups.house, accounts.filter((a) => a.kind === 'house')],
    [ar.transfer.groups.others, accounts.filter((a) => !isMine(a) && a.kind !== 'house')],
  ] as const;

  return (
    <div>
      <h2 className="mb-1.5 text-sm font-bold">{label}</h2>
      <div className="space-y-3">
        {groups.map(
          ([name, list]) =>
            list.length > 0 && (
              <div key={name}>
                <p className="mb-1.5 text-sm text-muted-foreground">{name}</p>
                <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
                  {list.map((a) => (
                    <AccountCard key={a.id} account={a} onClick={() => onPick(a.id)} />
                  ))}
                </div>
              </div>
            ),
        )}
      </div>
    </div>
  );
}

/** Money from anywhere to anywhere. The server works out what it means and says it before saving. */
export function TransferForm({
  data,
  from,
  to,
  amount: start,
  loan,
  editing,
  onSaved,
  onSend,
}: {
  data: Bootstrap;
  from?: number;
  to?: number;
  amount?: string;
  loan?: boolean | null;
  editing?: Operation;
  onSaved: () => void;
  /** Takes the values instead of saving them: an operation that is still on the phone. */
  onSend?: (input: OperationInput) => Promise<void>;
}) {
  const client = useQueryClient();
  const undo = useUndo();
  const old = editing?.input;
  const [uuid] = useState(newUuid);
  const [fromId, setFromId] = useState(old?.account_id ?? from ?? null);
  const [toId, setToId] = useState(old?.to_account_id ?? to ?? null);
  const [amount, setAmount] = useState(formatPlain(old?.amount ?? start));
  // Across currencies the user fixes either what arrives or the rate; the other one follows.
  const [received, setReceived] = useState(formatPlain(old?.to_amount));
  const [rate, setRate] = useState('');
  const [asLoan, setAsLoan] = useState<boolean | null>(old?.as_loan ?? loan ?? null);
  const [fee, setFee] = useState(formatPlain(old?.fee));
  const [date, setDate] = useState(editing?.date ?? today());
  const [note, setNote] = useState(editing?.note ?? '');
  const [more, setMore] = useState(!!editing);
  const [busy, setBusy] = useState(false);

  const find = (id: number | null) => data.accounts.find((a) => a.id === id);
  const [source, target] = [find(fromId), find(toId)];
  const crosses = !!source && !!target && source.currency !== target.currency;
  const asks = isMine(source) && target?.kind === 'house';
  const open = data.accounts.filter((a) => !a.archived && a.kind !== 'fund_loan');

  const input = {
    type: 'transfer',
    account_id: fromId,
    to_account_id: toId,
    amount: finished(amount),
    to_amount: crosses && received ? finished(received) : null,
    rate: crosses && !received && rate ? finished(rate) : null,
    as_loan: asks ? asLoan : null,
    fee: isPositive(fee) ? finished(fee) : null,
    date,
    note: note.trim() || null,
  };
  const complete =
    !!source && !!target && isPositive(amount) && (!asks || asLoan !== null) && fromId !== toId;

  const question = useDebounced(input, 250);
  const preview = useQuery({
    queryKey: ['preview', question, editing?.id],
    enabled: complete,
    placeholderData: keepPreviousData,
    gcTime: 0,
    queryFn: async () =>
      (
        await http.post<{ data: Preview }>('/operations/preview', {
          ...question,
          replacing: editing?.id,
        })
      ).data.data,
  });
  // Without a connection there is no answer, which is not a refusal.
  const refused = preview.isError && verdict(preview.error) === 'refused';
  const shown = complete && !preview.isError ? preview.data : undefined;

  const habit = data.transfers.find((t) => t.from === fromId && t.to === toId);
  const shortcuts = data.transfers.filter((t) => {
    const [a, b] = [find(t.from), find(t.to)];
    return a && b && !a.archived && !b.archived;
  });

  const submit = async () => {
    setBusy(true);
    try {
      if (onSend) return await onSend(input);
      const saved = editing
        ? await saveOperation({ ...input, uuid }, editing).then((o) => o && { operation: o })
        : await saveOrQueue({ ...input, uuid });
      if (!saved) return;
      void refresh(client);
      toast.success(
        'queued' in saved ? ar.outbox.kept : ar.common.saved,
        editing
          ? undefined
          : { action: { label: ar.common.undo, onClick: () => void undo(saved) } },
      );
      onSaved();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const changeSides = (a: number | null, b: number | null) => {
    setFromId(a);
    setToId(b);
    setReceived('');
    setRate('');
  };

  return (
    <form
      className="space-y-4"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (complete && !busy && !refused) void submit();
      }}
    >
      {!fromId && !toId && shortcuts.length > 0 && (
        <div>
          <h2 className="mb-1.5 text-sm font-bold">{ar.transfer.shortcuts}</h2>
          <div className="flex flex-wrap gap-2">
            {shortcuts.slice(0, 4).map((t) => (
              <Chip
                key={`${t.from}-${t.to}`}
                onClick={() => {
                  changeSides(t.from, t.to);
                  setAsLoan(t.as_loan);
                }}
              >
                {find(t.from)!.name} ← {find(t.to)!.name}
              </Chip>
            ))}
          </div>
        </div>
      )}

      <Side
        label={ar.transfer.from}
        accounts={open.filter((a) => a.id !== toId)}
        chosen={source}
        onPick={(id) => changeSides(id, toId)}
      />
      {source && (
        <>
          <div className="flex justify-center">
            {target ? (
              <Button
                variant="soft"
                onClick={() => changeSides(toId, fromId)}
                disabled={target.kind === 'fund_loan'}
              >
                <ArrowDownUp />
                {ar.transfer.swap}
              </Button>
            ) : (
              <MoveDown aria-hidden className="size-6 text-muted-foreground" />
            )}
          </div>
          <Side
            label={ar.transfer.to}
            accounts={open.filter((a) => a.id !== fromId && a.kind !== 'profit_due')}
            chosen={target}
            onPick={(id) => changeSides(fromId, id)}
          />
        </>
      )}

      {source && target && (
        <>
          {asks && (
            <div className="space-y-1.5">
              <p className="text-sm font-bold">{ar.transfer.question}</p>
              <Segmented
                label={ar.transfer.question}
                options={[
                  ['contribution', ar.transfer.contribution],
                  ['loan', ar.transfer.loan],
                ]}
                value={asLoan === null ? null : asLoan ? 'loan' : 'contribution'}
                onChange={(value) => setAsLoan(value === 'loan')}
              />
            </div>
          )}

          <Field id="amount" label={ar.entry.amount}>
            <AmountInput
              id="amount"
              big
              autoFocus={!editing}
              value={amount}
              onChange={(value) => {
                setAmount(value);
                setReceived('');
              }}
            />
            <div className="flex flex-wrap gap-2 pt-1">
              {isPositive(source.balance) && (
                <Chip
                  onClick={() => {
                    setAmount(formatPlain(source.balance));
                    setReceived('');
                  }}
                >
                  {ar.transfer.all}
                </Chip>
              )}
              {habit?.amounts.map((value) => (
                <Chip
                  key={value}
                  onClick={() => {
                    setAmount(formatPlain(value));
                    setReceived('');
                  }}
                >
                  {formatAmount(value)}
                </Chip>
              ))}
            </div>
          </Field>

          {crosses && (
            <div className="grid grid-cols-2 gap-3">
              <Field
                id="received"
                label={`${ar.transfer.received} (${ar.currency[target.currency]})`}
              >
                <AmountInput
                  id="received"
                  value={received}
                  onChange={(value) => {
                    setReceived(value);
                    setRate('');
                  }}
                  placeholder={formatPlain(shown?.to_amount) || '0'}
                />
              </Field>
              <Field id="rate" label={ar.entry.rate}>
                <AmountInput
                  id="rate"
                  places={6}
                  value={rate}
                  onChange={(value) => {
                    setRate(value);
                    setReceived('');
                  }}
                  placeholder={formatPlain(shown?.rate ?? data.usd?.value) || '0'}
                />
              </Field>
            </div>
          )}

          {complete && refused && (
            <p role="alert" className="font-semibold text-destructive">
              {Object.values(errorBody(preview.error).errors ?? {})[0]?.[0] ??
                errorMessage(preview.error)}
            </p>
          )}
          {shown?.sentence && (
            <Card className={cn('space-y-3', preview.isFetching && 'opacity-70')}>
              <dl className="space-y-1.5 text-sm">
                {shown.movements.map((m) => {
                  const a = find(m.account_id);
                  return (
                    a && (
                      <div key={m.account_id} className="flex justify-between gap-3">
                        <dt className="min-w-0 truncate text-muted-foreground">{a.name}</dt>
                        <dd className="whitespace-nowrap">
                          <span className="text-muted-foreground" dir="ltr">
                            {formatAmount(m.before)}
                          </span>
                          {' ← '}
                          <Money
                            value={m.after}
                            currency={a.currency}
                            className={isNegative(m.after) ? 'text-expense' : ''}
                          />
                        </dd>
                      </div>
                    )
                  );
                })}
              </dl>
              {shown.warnings.map((warning) => (
                <p key={warning} className="text-sm font-semibold text-warning">
                  {warning}
                </p>
              ))}
            </Card>
          )}

          {more ? (
            <div className="space-y-4">
              <Field id="fee" label={ar.transfer.fee}>
                <AmountInput id="fee" value={fee} onChange={setFee} />
              </Field>
              <Field id="date" label={ar.entry.date}>
                <Input
                  id="date"
                  type="date"
                  value={date}
                  onChange={(event) => setDate(event.target.value || today())}
                />
              </Field>
              <Field id="note" label={ar.entry.note}>
                <Input
                  id="note"
                  maxLength={1000}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                />
              </Field>
            </div>
          ) : (
            <Button variant="ghost" className="w-full" onClick={() => setMore(true)}>
              <ChevronDown />
              {ar.common.details}
            </Button>
          )}

          <div className="sticky bottom-[var(--bottom-nav)] z-10 -mx-4 bg-background px-4 pb-6 pt-2 md:bottom-0 md:mx-0 md:px-0">
            {/* Always in sight when the button is pressed. */}
            {shown?.sentence && (
              <p aria-live="polite" className="mb-2 text-sm font-semibold leading-relaxed">
                {shown.sentence}
              </p>
            )}
            <Button
              type="submit"
              size="lg"
              className="w-full"
              disabled={!complete || busy || refused}
            >
              {editing ? ar.common.save : ar.transfer.save}
            </Button>
          </div>
        </>
      )}
    </form>
  );
}

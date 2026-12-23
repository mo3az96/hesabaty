import { useQueryClient } from '@tanstack/react-query';
import { ChevronDown } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';

import { AmountInput } from '@/components/AmountInput';
import { Check } from '@/components/Check';
import { Chip, Segmented } from '@/components/Choice';
import { Field } from '@/components/Field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { selectClass } from '@/components/ui/select';
import { ar } from '@/i18n/ar';
import { errorBody, errorMessage } from '@/lib/api';
import { searchKey } from '@/lib/arabic';
import { type OperationInput, refresh, saveOperation } from '@/lib/data';
import { fullDate, today } from '@/lib/dates';
import { finished, formatAmount, formatPlain, isPositive } from '@/lib/money';
import type { Account, Bootstrap, EntryType, KnownDescription, Operation } from '@/lib/types';
import { saveOrQueue, useUndo } from '@/lib/offline/save';
import { newUuid } from '@/lib/uuid';

import { PaidFrom } from './PaidFrom';
import { useTopUp } from './topUp';

const SUGGESTIONS = 5;

const notice =
  'mb-2 rounded-lg border border-warning/40 bg-background px-3 py-2 text-center text-sm font-bold text-warning';

/** What was typed, kept while I move money into the wallet. */
interface Draft {
  type: EntryType;
  uuid: string;
  amount: string;
  description: string;
  category_id: number | null;
  account_id: number | null;
  person_id: number | null;
  date: string;
  note: string;
  rate: string;
  more: boolean;
}

function defaultAccount(accounts: Account[], type: EntryType): number | null {
  const key = { expense: 'pocket', house_expense: 'house_week', income: 'drawer' }[type];
  return (accounts.find((a) => a.key === key && !a.archived) ?? null)?.id ?? null;
}

/** An expense, a household expense or an income. The most used screen: an amount and a few letters are enough. */
export function EntryForm({
  data,
  kind,
  account: startWith,
  editing,
  onSaved,
  onSend,
}: {
  data: Bootstrap;
  kind: EntryType;
  /** Someone who paid it for me. */
  account?: number;
  editing?: Operation;
  onSaved?: () => void;
  /** Takes the values instead of saving them: an operation that is still on the phone. */
  onSend?: (input: OperationInput) => Promise<void>;
}) {
  const client = useQueryClient();
  const undo = useUndo();
  const amountRef = useRef<HTMLInputElement>(null);
  const { draft, instead, forget } = useTopUp<Draft>(data.accounts);
  const find = (id: number | null | undefined) => data.accounts.find((a) => a.id === id);
  const [type, setType] = useState<EntryType>(
    draft?.type ?? (editing?.type as EntryType | undefined) ?? kind,
  );
  const [uuid, setUuid] = useState(() => draft?.uuid ?? newUuid());
  const [amount, setAmount] = useState(draft?.amount ?? formatPlain(editing?.input.amount));
  const [description, setDescription] = useState(draft?.description ?? editing?.description ?? '');
  const [picked, setPicked] = useState(!!(draft ?? editing));
  const [categoryId, setCategoryId] = useState((draft ?? editing)?.category_id ?? null);
  const payer = kind === 'expense' && find(startWith)?.kind === 'person' ? startWith : undefined;
  const [accountId, setAccountId] = useState(
    draft?.account_id ?? editing?.input.account_id ?? payer ?? defaultAccount(data.accounts, type),
  );
  const [personId, setPersonId] = useState((draft ?? editing)?.person_id ?? null);
  const [date, setDate] = useState((draft ?? editing)?.date ?? today());
  const [note, setNote] = useState((draft ?? editing)?.note ?? '');
  const [rate, setRate] = useState(draft?.rate ?? formatPlain(editing?.input.rate));
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);

  const account = find(accountId);
  // The two ways an expense does not come out of its usual wallet.
  const isException = (type: EntryType, account?: Account) =>
    type === 'expense'
      ? account?.kind === 'person'
      : type === 'house_expense' && !!account && account.kind !== 'house';
  const exception = isException(type, account);
  const [more, setMore] = useState(
    draft?.more ??
      (!!editing &&
        (exception || !!(editing.note || editing.person_id || editing.date !== today()))),
  );
  // An old operation may have been paid from somewhere else, and stays there.
  const old = editing?.type === type ? find(editing.input.account_id) : undefined;
  const usual = old && !isException(type, old) ? old.id : defaultAccount(data.accounts, type);
  const ownWallet =
    old && isException(type, old) ? old.id : defaultAccount(data.accounts, 'expense');
  const direction = type === 'income' ? 'income' : 'expense';
  const categories = data.categories.filter(
    (c) => c.direction === direction && (!c.archived || c.id === categoryId),
  );
  const wallets = data.accounts.filter(
    (a) => (!a.archived || a.id === accountId) && (a.kind === 'wallet' || a.kind === 'savings'),
  );
  const payers =
    type === 'expense'
      ? data.accounts.filter((a) => a.kind === 'person' && (!a.archived || a.id === accountId))
      : [];

  const known = useMemo(
    () => data.descriptions.filter((d) => d.type === type),
    [data.descriptions, type],
  );
  const typed = searchKey(description);
  const exact = known.find((d) => searchKey(d.description) === typed);
  const suggestions = picked
    ? []
    : known
        .map((d) => ({ d, at: searchKey(d.description).indexOf(typed) }))
        .filter(({ d, at }) => at >= 0 && d !== exact)
        .sort((a, b) => Number(a.at > 0) - Number(b.at > 0))
        .slice(0, SUGGESTIONS)
        .map(({ d }) => d);

  const changeType = (next: EntryType) => {
    setType(next);
    setAccountId(
      editing?.type === next
        ? (editing.input.account_id ?? null)
        : defaultAccount(data.accounts, next),
    );
    setErrors({});
  };

  /** What it is and who it is for. Never who pays, nor where from. */
  const pick = (choice: KnownDescription) => {
    setDescription(choice.description);
    setPicked(true);
    setCategoryId(choice.category_id);
    setPersonId(choice.person_id);
  };

  // A description typed in full brings back its category too, unless one was chosen by hand.
  const learned = categoryId === null && !editing ? (exact?.category_id ?? null) : null;

  const submit = async () => {
    setBusy(true);
    setErrors({});
    try {
      const input = {
        uuid,
        type,
        amount: finished(amount),
        description: description.trim(),
        category_id: categoryId ?? learned,
        account_id: accountId,
        person_id: personId,
        date,
        note: note.trim() || null,
        rate: account?.currency === 'USD' ? finished(rate) || null : null,
      };
      if (onSend) return await onSend(input);
      const topUp = instead({
        ...{ type, uuid, amount, description, date, note, rate, more },
        category_id: categoryId,
        account_id: accountId,
        person_id: personId,
      });
      const saved = editing
        ? await saveOperation(input, editing, topUp).then((operation) => operation && { operation })
        : await saveOrQueue(input, topUp);
      if (!saved) return;
      void refresh(client);
      if (editing) {
        toast.success(ar.common.saved);
      } else {
        setUuid(newUuid());
        setAmount('');
        setDescription('');
        setPicked(false);
        setCategoryId(null);
        setPersonId(null);
        setNote('');
        // The next one is about today again, from the usual wallet.
        setDate(today());
        setAccountId(defaultAccount(data.accounts, type));
        setRate('');
        setMore(false);
        forget();
        amountRef.current?.focus();
        const what = `${input.description} ${formatAmount(input.amount)}`;
        toast.success('queued' in saved ? ar.outbox.kept : `${ar.common.saved}: ${what}`, {
          description: 'queued' in saved ? what : undefined,
          action: { label: ar.common.undo, onClick: () => void undo(saved) },
        });
      }
      onSaved?.();
    } catch (error) {
      setErrors(errorBody(error).errors ?? {});
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const needsDescription = type !== 'income';
  const ready =
    isPositive(amount) && accountId !== null && (!needsDescription || description.trim() !== '');

  return (
    <form
      className="space-y-4"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (ready && !busy) void submit();
      }}
    >
      {type !== 'income' && (
        <Segmented
          label={ar.entry.scope}
          options={[
            ['expense', ar.entry.personal],
            ['house_expense', ar.entry.household],
          ]}
          value={type}
          onChange={changeType}
        />
      )}

      <Field id="amount" label={ar.entry.amount} error={errors.amount?.[0]}>
        <AmountInput
          id="amount"
          ref={amountRef}
          big
          autoFocus={!editing}
          value={amount}
          onChange={setAmount}
          invalid={!!errors.amount}
        />
        {exact?.amount && !amount && (
          <Chip onClick={() => setAmount(formatPlain(exact.amount))}>
            {ar.entry.lastAmount} {formatAmount(exact.amount)}
          </Chip>
        )}
      </Field>

      <Field
        id="description"
        label={type === 'income' ? ar.entry.incomeDescription : ar.entry.description}
        error={errors.description?.[0]}
      >
        <Input
          id="description"
          autoComplete="off"
          enterKeyHint="done"
          maxLength={200}
          value={description}
          onChange={(event) => {
            setDescription(event.target.value);
            setPicked(false);
          }}
        />
        {suggestions.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {suggestions.map((choice) => (
              <Chip key={choice.description} onClick={() => pick(choice)}>
                {choice.description}
              </Chip>
            ))}
          </div>
        )}
      </Field>

      {type === 'income' ? (
        <fieldset>
          <legend className="mb-1.5 text-sm font-bold">{ar.entry.toAccount}</legend>
          <div className="flex flex-wrap gap-2">
            {wallets.map((a) => (
              <Chip key={a.id} selected={a.id === accountId} onClick={() => setAccountId(a.id)}>
                {a.name}
              </Chip>
            ))}
          </div>
        </fieldset>
      ) : (
        account && account.kind !== 'person' && <PaidFrom account={account} />
      )}
      {errors.account_id && (
        <p className="text-sm font-semibold text-destructive">{errors.account_id[0]}</p>
      )}

      {account?.currency === 'USD' && (
        <Field id="rate" label={ar.entry.rate} error={errors.rate?.[0]}>
          <AmountInput
            id="rate"
            places={6}
            value={rate}
            onChange={setRate}
            placeholder={formatPlain(data.usd?.value) || '0'}
          />
        </Field>
      )}

      <fieldset>
        <legend className="mb-1.5 text-sm font-bold">{ar.entry.category}</legend>
        <div className="flex flex-wrap gap-2">
          {categories
            .filter((c) => !c.automatic || c.id === categoryId)
            .map((c) => (
              <Chip
                key={c.id}
                selected={c.id === (categoryId ?? learned)}
                onClick={() => setCategoryId(c.id === categoryId ? null : c.id)}
              >
                {c.name}
              </Chip>
            ))}
        </div>
      </fieldset>

      {more ? (
        <div className="space-y-4">
          {payers.length > 0 && (
            <Field id="payer" label={ar.entry.paidForMe}>
              <select
                id="payer"
                className={selectClass}
                value={exception ? String(accountId) : ''}
                onChange={(event) => setAccountId(Number(event.target.value) || usual)}
              >
                <option value="">{ar.common.none}</option>
                {payers.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {type === 'house_expense' && (
            <Check
              label={ar.entry.ownMoney}
              checked={exception}
              onChange={(own) => setAccountId(own ? ownWallet : usual)}
            />
          )}
          <Field id="date" label={ar.entry.date} error={errors.date?.[0]}>
            <Input
              id="date"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value || today())}
            />
          </Field>
          {data.people.length > 0 && (
            <Field id="person" label={ar.entry.person}>
              <select
                id="person"
                className={selectClass}
                value={personId ?? ''}
                onChange={(event) => setPersonId(Number(event.target.value) || null)}
              >
                <option value="">{ar.common.none}</option>
                {data.people
                  .filter((p) => !p.archived || p.id === personId)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </select>
            </Field>
          )}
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
        {exception && account && (
          <p className={notice}>
            {type === 'expense' ? ar.entry.paidBy(account.name) : ar.entry.ownMoneyForHouse}
          </p>
        )}
        {!editing && date !== today() && (
          <p className={notice}>
            {ar.entry.onDate} {fullDate(date)}
          </p>
        )}
        <Button type="submit" size="lg" className="w-full" disabled={!ready || busy}>
          {ar.common.save}
        </Button>
      </div>
    </form>
  );
}

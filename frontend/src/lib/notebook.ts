import { type QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';

import { http } from './api';
import { dayOf, monthOf, today } from './dates';
import { add, negated, sum } from './money';
import { onPhone, useOutbox } from './offline/outbox';
import type { Ledger, Line, NewLine, Notebook, Owned } from './types';

/** The notebook as it is with these lines too. A line that is already in it changes nothing. */
export function withLines(book: Notebook, lines: Line[]): Notebook {
  const known = new Set(book.lines.map((line) => line.uuid));
  const more = lines.filter((line) => !known.has(line.uuid));
  if (more.length === 0) return book;

  const balances = { ...book.balances };
  const carried = { ...book.carried };
  let first = book.first_month;
  for (const { ledger, amount, date } of more) {
    balances[ledger] = add(balances[ledger], amount);
    if (monthOf(date) < book.month) carried[ledger] = add(carried[ledger], amount);
    if (!first || monthOf(date) < first) first = monthOf(date);
  }
  const here = more.filter((line) => monthOf(line.date) === book.month).reverse();
  return {
    ...book,
    balances,
    carried,
    first_month: first,
    // The sort is stable: of one day, the line written last stays on top.
    lines: [...here, ...book.lines].sort((a, b) => b.date.localeCompare(a.date)),
  };
}

export function ownedWithLines(owned: Owned, lines: Line[]): Owned {
  const spent = { me: { ...owned.spent.me }, house: { ...owned.spent.house } };
  let cash = owned.cash;
  for (const line of lines) {
    if (line.ledger === 'me') cash = add(cash, line.amount);
    if (line.is_drawer || !line.amount.startsWith('-')) continue;
    const month = monthOf(line.date);
    spent[line.ledger][month] = add(spent[line.ledger][month] ?? '0.00', negated(line.amount));
  }
  return { ...owned, cash, spent };
}

/** What a list of lines comes to. The drawer is neither income nor spending. */
export function totals(lines: Line[]) {
  const real = lines.filter((line) => !line.is_drawer);
  const out = (line: Line) => line.amount.startsWith('-');
  const people = new Map<number, string>();
  for (const { person_id, amount } of real)
    if (person_id) people.set(person_id, add(people.get(person_id) ?? '0.00', negated(amount)));
  return {
    income: sum(real.filter((line) => !out(line)).map((line) => line.amount)),
    spent: negated(sum(real.filter(out).map((line) => line.amount))),
    /** Plus came from the drawer. */
    drawer: sum(lines.filter((line) => line.is_drawer).map((line) => line.amount)),
    people,
  };
}

/** The answers kept on the phone, the newest first. */
const known = (client: QueryClient) =>
  client
    .getQueryCache()
    .findAll({ queryKey: ['notebook'] })
    .filter((query) => query.state.data)
    .sort((a, b) => b.state.dataUpdatedAt - a.state.dataUpdatedAt);

const latest = (client: QueryClient) => known(client)[0]?.state.data as Notebook | undefined;

/** A month that began while there was no connection: the balances run on and the page is empty. */
function newMonth(client: QueryClient, month: string): Notebook | undefined {
  const last = known(client)[0]?.state;
  if (!last || month !== monthOf(today()) || monthOf(dayOf(last.dataUpdatedAt)) >= month) return;
  const book = last.data as Notebook;
  return { ...book, month, carried: book.balances, lines: [] };
}

/** `book` is the month with what is still on the phone; `around` has at least the balances, from whichever month is known. */
export function useNotebook(month: string) {
  const client = useQueryClient();
  const waiting = onPhone(useOutbox());
  const query = useQuery({
    queryKey: ['notebook', month],
    queryFn: async () =>
      (await http.get<{ data: Notebook }>('/notebook', { params: { month } })).data.data,
  });
  const book = query.data ?? (query.error ? newMonth(client, month) : undefined);
  const around = book ?? latest(client);
  return {
    book: book && withLines(book, waiting),
    around: around && withLines(around, waiting),
    error: query.error,
    retry: () => void query.refetch(),
  };
}

export function useOwned() {
  const waiting = onPhone(useOutbox());
  const query = useQuery({
    queryKey: ['owned'],
    queryFn: async () => (await http.get<{ data: Owned }>('/holdings')).data.data,
  });
  return { ...query, data: query.data && ownedWithLines(query.data, waiting) };
}

/** The server has this line now: shown at once, before everything is asked again. */
export function arrived(client: QueryClient, line: NewLine) {
  const saved = [{ ...line, version: 1 }];
  // As old as before: another month's answer does not become the newest one by this.
  for (const { queryKey, state } of known(client))
    client.setQueryData(queryKey, withLines(state.data as Notebook, saved), {
      updatedAt: state.dataUpdatedAt,
    });
  client.setQueryData<Owned>(['owned'], (owned) => owned && ownedWithLines(owned, saved));
}

/** All I own: my cash and my things, never the house's money. */
export function wealth({ cash, cash_counts, holdings, nisab }: Owned) {
  const worth = (list: Owned['holdings']) => sum(list.map((holding) => holding.value ?? '0'));
  const counted = add(
    cash_counts ? cash : '0',
    worth(holdings.filter((holding) => holding.counts_for_zakat)),
  );
  const reached = nisab !== null && !add(counted, negated(nisab)).startsWith('-');
  return {
    total: add(cash, worth(holdings)),
    counted,
    reached,
    /** A fortieth, to the nearest piastre. */
    zakat: reached ? fortieth(counted) : null,
  };
}

function fortieth(amount: string): string {
  const piastres = (BigInt(amount.replace('.', '')) + 20n) / 40n;
  const digits = String(piastres).padStart(3, '0');
  return `${digits.slice(0, -2)}.${digits.slice(-2)}`;
}

export const ledgers: Ledger[] = ['me', 'house'];

import { type FormEvent, useState } from 'react';

import { AmountInput } from '@/components/AmountInput';
import { DateInput } from '@/components/DateInput';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { selectClass } from '@/components/ui/select';
import { ar } from '@/i18n/ar';
import { useAct } from '@/lib/act';
import { http } from '@/lib/api';
import { finished, formatPlain, isPositive } from '@/lib/money';
import { ledgers } from '@/lib/notebook';
import { tell } from '@/lib/tell';
import type { Ledger, Line, Person } from '@/lib/types';

const t = ar.notebook;
type Kind = 'out' | 'in' | 'fromDrawer' | 'toDrawer';

const kindOf = ({ amount, is_drawer }: Line): Kind =>
  amount.startsWith('-') ? (is_drawer ? 'toDrawer' : 'out') : is_drawer ? 'fromDrawer' : 'in';

/** Every field of a line, where the line was. */
export function EditLine({
  line,
  people,
  onDone,
}: {
  line: Line;
  people: Person[];
  onDone: () => void;
}) {
  const { act, busy } = useAct();
  const [description, setDescription] = useState(line.description);
  const [typed, setTyped] = useState(formatPlain(line.amount.replace('-', '')));
  const [kind, setKind] = useState<Kind>(kindOf(line));
  const [ledger, setLedger] = useState<Ledger>(line.ledger);
  const [date, setDate] = useState(line.date);
  const [person, setPerson] = useState(line.person_id);
  const path = `/lines/${line.uuid}`;
  const hasPerson = ledger === 'me' && (kind === 'out' || kind === 'in');

  const save = (event: FormEvent) => {
    event.preventDefault();
    const amount = finished(typed);
    if (!isPositive(amount)) return tell(t.noAmount);
    if (!description.trim()) return tell(t.noDescription);
    void act(async () => {
      const { data } = await http.put<{ data: Line }>(path, {
        version: line.version,
        ledger,
        date,
        description: description.trim(),
        amount: kind === 'out' || kind === 'toDrawer' ? `-${amount}` : amount,
        is_drawer: kind === 'fromDrawer' || kind === 'toDrawer',
        person_id: hasPerson ? person : null,
      });
      const undo = () => void act(() => http.put(path, { ...line, version: data.data.version }));
      tell(`${t.changed}: ${data.data.description}`, undo);
    }).then((saved) => saved && onDone());
  };

  const remove = () =>
    void act(async () => {
      await http.delete(path, { params: { version: line.version } });
      tell(`${t.deleted}: ${line.description}`, () => void act(() => http.post(`${path}/restore`)));
    }).then((deleted) => deleted && onDone());

  return (
    <form onSubmit={save} className="grid grid-cols-2 gap-2 border-b py-3" noValidate>
      <div className="col-span-2 grid grid-cols-[1fr_104px] gap-2">
        <Input
          aria-label={t.description}
          maxLength={120}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
        <AmountInput aria-label={t.amount} value={typed} onChange={setTyped} />
      </div>
      <select
        aria-label={t.kind}
        className={selectClass}
        value={kind}
        onChange={(event) => setKind(event.target.value as Kind)}
      >
        <option value="out">{t.out}</option>
        <option value="in">{t.in}</option>
        <option value="fromDrawer">{t.fromDrawer[ledger]}</option>
        <option value="toDrawer">{t.toDrawer[ledger]}</option>
      </select>
      <select
        aria-label={t.ledger}
        className={selectClass}
        value={ledger}
        onChange={(event) => setLedger(event.target.value as Ledger)}
      >
        {ledgers.map((one) => (
          <option key={one} value={one}>
            {t.ledgers[one]}
          </option>
        ))}
      </select>
      <DateInput value={date} onChange={setDate} />
      {hasPerson ? (
        <select
          aria-label={t.person}
          className={selectClass}
          value={person ?? ''}
          onChange={(event) => setPerson(Number(event.target.value) || null)}
        >
          <option value="">{t.nobody}</option>
          {people
            .filter((one) => !one.archived || one.id === line.person_id)
            .map(({ id, name }) => (
              <option key={id} value={id}>
                {t.for}
                {name}
              </option>
            ))}
        </select>
      ) : (
        <span />
      )}
      <div className="col-span-2 flex gap-2">
        <Button type="submit" className="flex-1" disabled={busy}>
          {ar.common.save}
        </Button>
        <Button variant="destructive" disabled={busy} onClick={remove}>
          {ar.common.delete}
        </Button>
        <Button variant="ghost" onClick={onDone}>
          {ar.common.cancel}
        </Button>
      </div>
    </form>
  );
}

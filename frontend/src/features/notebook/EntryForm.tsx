import { CalendarDays } from 'lucide-react';
import { type FormEvent, useRef, useState } from 'react';
import { toast } from 'sonner';

import { AmountInput } from '@/components/AmountInput';
import { Chip } from '@/components/Choice';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ar } from '@/i18n/ar';
import { errorMessage } from '@/lib/api';
import { searchKey } from '@/lib/arabic';
import { dayName, today } from '@/lib/dates';
import { splitEntry } from '@/lib/entry';
import { finished, formatAmount, isPositive } from '@/lib/money';
import { record, takeBack } from '@/lib/offline/save';
import { tell } from '@/lib/tell';
import type { Ledger, Person } from '@/lib/types';
import { cn } from '@/lib/utils';
import { newUuid } from '@/lib/uuid';

const t = ar.notebook;

/** Earlier descriptions that start like this one, then those that contain it. */
function suggest(text: string, earlier: string[]): string[] {
  const typed = searchKey(text);
  if (!typed) return [];
  const keys = earlier.map((description) => [description, searchKey(description)] as const);
  const starting = keys.filter(([, key]) => key.startsWith(typed) && key !== typed);
  const containing = keys.filter(([, key]) => key.includes(` ${typed}`) && !key.startsWith(typed));
  return [...starting, ...containing].slice(0, 4).map(([description]) => description);
}

/** One line and one tap. */
export function EntryForm({
  ledger,
  people,
  descriptions,
  onChanged,
}: {
  ledger: Ledger;
  people: Person[];
  descriptions: string[];
  /** Something changed on the server that the lists do not know yet. */
  onChanged: () => void;
}) {
  const [text, setText] = useState('');
  const [typed, setTyped] = useState('');
  const [person, setPerson] = useState<number | null>(null);
  /** Null is today, also after midnight. */
  const [date, setDate] = useState<string | null>(null);
  // A person chosen for my ledger does not wait there while I write in the other.
  if (person !== null && ledger !== 'me') setPerson(null);
  const textBox = useRef<HTMLInputElement>(null);
  const amountBox = useRef<HTMLInputElement>(null);

  const save = (sign: '' | '-', drawer?: string) => {
    let description = drawer ?? text.trim();
    let amount = finished(typed);
    if (!isPositive(amount) && !drawer) {
      const split = splitEntry(text);
      if (split) ({ description, amount } = split);
    }
    if (!isPositive(amount)) {
      amountBox.current?.focus();
      return tell(t.noAmount);
    }
    if (!description) {
      textBox.current?.focus();
      return tell(t.noDescription);
    }
    const line = {
      uuid: newUuid(),
      ledger,
      date: date ?? today(),
      description,
      amount: sign + amount,
      is_drawer: !!drawer,
      person_id: drawer ? null : person,
    };
    setText('');
    setTyped('');
    setPerson(null);
    setDate(null);
    // Within the tap itself, or the phone does not open its keyboard.
    textBox.current?.focus();

    const undo = () =>
      void takeBack(line.uuid)
        .catch((error: unknown) => toast.error(errorMessage(error)))
        .finally(onChanged);
    record(line).then(
      () => tell(`${t.saved}: ${description} ${formatAmount(amount)}`, undo),
      (error: unknown) => {
        // Kept nowhere, so it goes back where it was typed.
        setText(drawer ? '' : description);
        setTyped(amount);
        toast.error(errorMessage(error));
      },
    );
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save('-');
  };
  const hints = suggest(text, descriptions);

  return (
    <form
      onSubmit={submit}
      autoComplete="off"
      className="mt-3.5 grid grid-cols-[1fr_104px] gap-2"
      noValidate
    >
      <Input
        ref={textBox}
        aria-label={t.description}
        placeholder={t.descriptionHint}
        enterKeyHint="done"
        maxLength={120}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <AmountInput
        ref={amountBox}
        aria-label={t.amount}
        placeholder={t.amount}
        value={typed}
        onChange={setTyped}
      />
      {hints.length > 0 && (
        <div className="col-span-2 flex flex-wrap gap-2">
          {hints.map((hint) => (
            <Chip
              key={hint}
              onClick={() => {
                setText(hint);
                amountBox.current?.focus();
              }}
            >
              {hint}
            </Chip>
          ))}
        </div>
      )}
      <div className="col-span-2 flex flex-wrap gap-2">
        <span
          className={cn(
            'relative flex min-h-11 items-center gap-1.5 rounded-full px-3 font-semibold focus-within:ring-2 focus-within:ring-ring',
            date && date !== today() ? 'bg-accent text-accent-foreground' : 'text-muted-foreground',
          )}
        >
          <CalendarDays className="size-5" />
          {dayName(date ?? today())}
          {/* The phone's own picker, opened by touching the words. */}
          <input
            type="date"
            aria-label={t.date}
            max={today()}
            value={date ?? today()}
            onChange={(event) => setDate(event.target.value || null)}
            onClick={(event) => event.currentTarget.showPicker?.()}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </span>
        {ledger === 'me' &&
          people
            .filter((one) => !one.archived)
            .map(({ id, name }) => (
              <Chip
                key={id}
                selected={person === id}
                onClick={() => setPerson(person === id ? null : id)}
              >
                {t.for}
                {name}
              </Chip>
            ))}
      </div>
      <div className="col-span-2 grid grid-cols-2 gap-2">
        <Button type="submit" className="h-[52px]">
          {t.out}
        </Button>
        <Button variant="soft" className="h-[52px]" onClick={() => save('')}>
          {t.in}
        </Button>
      </div>
      <div className="col-span-2 flex flex-wrap gap-2">
        <Chip onClick={() => save('', t.fromDrawer[ledger])}>{t.fromDrawer[ledger]}</Chip>
        <Chip onClick={() => save('-', t.toDrawer[ledger])}>{t.toDrawer[ledger]}</Chip>
      </div>
    </form>
  );
}

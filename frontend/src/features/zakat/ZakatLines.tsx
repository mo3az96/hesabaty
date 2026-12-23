import { useState } from 'react';

import { AmountInput } from '@/components/AmountInput';
import { Money } from '@/components/Money';
import { Button } from '@/components/ui/button';
import { ar } from '@/i18n/ar';
import { useAct } from '@/lib/act';
import { http } from '@/lib/api';
import { finished, formatPlain } from '@/lib/money';
import type { ZakatLine } from '@/lib/types';

function Name({ line }: { line: ZakatLine }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block font-bold">{line.name}</span>
      <span className="text-sm text-muted-foreground">{ar.zakat.groups[line.group]}</span>
    </span>
  );
}

function Value({ value }: { value: string | null }) {
  return value === null ? (
    <span className="text-sm font-semibold text-warning">{ar.zakat.noPrice}</span>
  ) : (
    <Money value={value} />
  );
}

function useChoice(line: ZakatLine) {
  const { act, busy } = useAct();
  return {
    busy,
    choose: (included: boolean | null, percent?: string) =>
      act(() => http.put('/zakat/lines', { key: line.key, included, ...(percent && { percent }) })),
  };
}

/** Waits for my decision: it is in no total, and the result says it is incomplete. */
export function OpenLine({ line }: { line: ZakatLine }) {
  const { busy, choose } = useChoice(line);
  return (
    <li className="space-y-2 p-4">
      <div className="flex items-start gap-3">
        <Name line={line} />
        <Value value={line.value} />
      </div>
      <div className="flex gap-2">
        <Button variant="soft" className="flex-1" disabled={busy} onClick={() => void choose(true)}>
          {ar.zakat.include}
        </Button>
        <Button
          variant="outline"
          className="flex-1"
          disabled={busy}
          onClick={() => void choose(false)}
        >
          {ar.zakat.exclude}
        </Button>
      </div>
    </li>
  );
}

export function DecidedLine({ line }: { line: ZakatLine }) {
  const { busy, choose } = useChoice(line);
  const [percent, setPercent] = useState(formatPlain(line.percent));
  const id = `percent-${line.key}`;

  const save = async () => {
    const next = finished(percent);
    if (next === formatPlain(line.percent)) return;
    if (next === '' || !(await choose(true, next))) setPercent(formatPlain(line.percent));
  };

  return (
    <li className="p-4">
      <div className="flex items-start gap-3">
        <label className="flex min-w-0 flex-1 items-start gap-3">
          <input
            type="checkbox"
            className="mt-1 size-5 shrink-0 accent-primary"
            checked={line.included === true}
            disabled={busy}
            onChange={(event) => void choose(event.target.checked)}
          />
          <Name line={line} />
        </label>
        <span className="shrink-0 text-end">
          <Value value={line.value} />
          {line.counted !== null && line.counted !== line.value && (
            <span className="block text-sm text-muted-foreground">
              {ar.zakat.countedAt} <Money value={line.counted} />
            </span>
          )}
        </span>
      </div>
      {(line.included || line.open) && (
        <div className="mt-2 flex items-center gap-2 ps-8">
          {line.included && (
            <form
              className="flex flex-1 items-center gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                void save();
              }}
              onBlur={() => void save()}
            >
              <label htmlFor={id} className="text-sm text-muted-foreground">
                {ar.zakat.percent}
              </label>
              <div className="w-20">
                <AmountInput id={id} value={percent} onChange={setPercent} />
              </div>
            </form>
          )}
          {line.open && (
            <Button
              variant="ghost"
              className="ms-auto px-2 text-sm text-muted-foreground"
              disabled={busy}
              onClick={() => void choose(null)}
            >
              {ar.zakat.unsure}
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

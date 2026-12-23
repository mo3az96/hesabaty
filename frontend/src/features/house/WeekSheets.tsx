import { useState } from 'react';
import { toast } from 'sonner';

import { AmountInput } from '@/components/AmountInput';
import { Segmented } from '@/components/Choice';
import { Field } from '@/components/Field';
import { Money } from '@/components/Money';
import { Row } from '@/components/Row';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { ar } from '@/i18n/ar';
import { useAct } from '@/lib/act';
import { http } from '@/lib/api';
import { askingFirst } from '@/lib/data';
import { fullDate } from '@/lib/dates';
import { finished, formatPlain, isPositive } from '@/lib/money';
import type { Household, HouseWeek } from '@/lib/types';
import { newUuid } from '@/lib/uuid';

/** Takes the week's money out of the household drawer. */
export function StartWeekSheet({
  house,
  week,
  onClose,
}: {
  house: Household;
  week: HouseWeek;
  onClose: () => void;
}) {
  const { act, busy, errors } = useAct();
  const [uuid] = useState(newUuid);
  const [amount, setAmount] = useState(formatPlain(week.budget));
  const [leftover, setLeftover] = useState<'carry' | 'return'>('carry');

  const save = async () => {
    const saved = await act(() =>
      askingFirst((accept_negative) =>
        http.post(`/household/weeks/${week.start}/start`, {
          uuid,
          amount: finished(amount),
          return_leftover: leftover === 'return',
          accept_negative,
        }),
      ),
    );
    if (!saved) return;
    toast.success(ar.common.saved);
    onClose();
  };

  return (
    <Sheet title={ar.house.start} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (isPositive(amount) && !busy) void save();
        }}
      >
        <Field
          id="week-amount"
          label={ar.house.startHint}
          error={(errors.amount ?? errors.week)?.[0]}
        >
          <AmountInput id="week-amount" big value={amount} onChange={setAmount} />
        </Field>
        <dl>
          <Row label={ar.house.drawer}>
            <Money value={house.drawer} />
          </Row>
        </dl>
        {isPositive(house.week) && (
          <div className="space-y-1.5">
            <p className="flex justify-between text-sm font-bold">
              {ar.house.leftover} <Money value={house.week} />
            </p>
            <Segmented
              label={ar.house.leftover}
              options={[
                ['carry', ar.house.carry],
                ['return', ar.house.giveBack],
              ]}
              value={leftover}
              onChange={setLeftover}
            />
          </div>
        )}
        <Button type="submit" size="lg" className="w-full" disabled={!isPositive(amount) || busy}>
          {ar.house.start}
        </Button>
      </form>
    </Sheet>
  );
}

/** How much one week gets: the whole budget, its share of a short week, or something else. */
export function WeekBudgetSheet({ week, onClose }: { week: HouseWeek; onClose: () => void }) {
  const { act, busy } = useAct();
  const [mode, setMode] = useState(week.mode);
  const [amount, setAmount] = useState(formatPlain(week.budget));
  const ready = mode !== 'custom' || isPositive(amount);

  const save = async () => {
    const saved = await act(() =>
      http.put(`/household/weeks/${week.start}`, {
        mode,
        amount: mode === 'custom' ? finished(amount) : null,
      }),
    );
    if (saved) onClose();
  };

  return (
    <Sheet title={`${ar.house.weekBudget} ${fullDate(week.start)}`} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (ready && !busy) void save();
        }}
      >
        <Segmented
          label={ar.house.budget}
          options={(['full', 'prorated', 'custom'] as const)
            .filter((m) => m !== 'prorated' || week.days < 7)
            .map((m) => [m, ar.house.modes[m]] as const)}
          value={mode}
          onChange={setMode}
        />
        {mode === 'custom' && (
          <Field id="custom-budget" label={ar.entry.amount}>
            <AmountInput id="custom-budget" big value={amount} onChange={setAmount} />
          </Field>
        )}
        <Button type="submit" size="lg" className="w-full" disabled={!ready || busy}>
          {ar.common.save}
        </Button>
      </form>
    </Sheet>
  );
}

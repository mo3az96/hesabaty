import { useState } from 'react';

import { ActionLink } from '@/components/ActionLink';
import { AmountInput } from '@/components/AmountInput';
import { Field } from '@/components/Field';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { ar } from '@/i18n/ar';
import { useAct } from '@/lib/act';
import { http } from '@/lib/api';
import { useSetup } from '@/lib/data';
import { finished, formatPlain, isPositive } from '@/lib/money';
import type { Setup } from '@/lib/types';

/** Money goes in from a wallet, or it was there before the app: then only the starting amount is corrected. */
export function AddToProject({
  projectId,
  hasProfit,
  onClose,
}: {
  projectId: number;
  /** Some month's profit is recorded already. */
  hasProfit: boolean;
  onClose: () => void;
}) {
  const setup = useSetup().data;
  const [before, setBefore] = useState(false);

  return (
    <Sheet title={before ? ar.project.before : ar.project.add} onClose={onClose}>
      {before && setup ? (
        <StartingAmount
          projectId={projectId}
          setup={setup}
          hasProfit={hasProfit}
          onClose={onClose}
        />
      ) : (
        <div className="flex flex-col gap-2">
          <ActionLink to={`/transfer?to=${projectId}`}>{ar.project.fromWallet}</ActionLink>
          <Button variant="soft" disabled={!setup} onClick={() => setBefore(true)}>
            {ar.project.before}
          </Button>
        </div>
      )}
    </Sheet>
  );
}

function StartingAmount({
  projectId,
  setup,
  hasProfit,
  onClose,
}: {
  projectId: number;
  setup: Setup;
  hasProfit: boolean;
  onClose: () => void;
}) {
  const { act, busy, errors } = useAct();
  const [amount, setAmount] = useState(formatPlain(setup.balances[projectId]));

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!isPositive(amount) || busy) return;
        void act(() => http.put('/setup', { balances: { [projectId]: finished(amount) } })).then(
          (saved) => saved && onClose(),
        );
      }}
    >
      <Field
        id="starting-amount"
        label={ar.project.starting}
        error={errors[`balances.${projectId}`]?.[0]}
      >
        <AmountInput id="starting-amount" big value={amount} onChange={setAmount} />
        <p className="text-sm text-muted-foreground">{ar.project.startingHint}</p>
      </Field>
      {hasProfit && (
        <p className="rounded-lg border border-warning/40 bg-warning/10 p-3 font-semibold">
          {ar.project.profitStays}
        </p>
      )}
      <Button type="submit" size="lg" className="w-full" disabled={!isPositive(amount) || busy}>
        {ar.common.save}
      </Button>
    </form>
  );
}

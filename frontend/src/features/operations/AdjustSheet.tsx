import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';

import { AmountInput } from '@/components/AmountInput';
import { Field } from '@/components/Field';
import { Money } from '@/components/Money';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { ar } from '@/i18n/ar';
import { errorMessage } from '@/lib/api';
import { refresh, saveOperation, useDelete } from '@/lib/data';
import { today } from '@/lib/dates';
import { finished, formatAmount } from '@/lib/money';
import type { Account } from '@/lib/types';
import { newUuid } from '@/lib/uuid';

/** "I actually have this much": the server records the difference. */
export function AdjustSheet({ account, onClose }: { account: Account; onClose: () => void }) {
  const client = useQueryClient();
  const remove = useDelete();
  const [uuid] = useState(newUuid);
  const [actual, setActual] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError(undefined);
    try {
      const saved = await saveOperation({
        uuid,
        type: 'adjustment',
        account_id: account.id,
        actual: finished(actual),
        date: today(),
      });
      if (!saved) return;
      void refresh(client);
      toast.success(`${ar.adjust.difference}: ${formatAmount(saved.input.amount ?? '0')}`, {
        action: { label: ar.common.undo, onClick: () => void remove(saved) },
      });
      onClose();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet title={`${ar.adjust.title}: ${account.name}`} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (actual && !busy) void submit();
        }}
      >
        <p className="text-muted-foreground">{ar.adjust.hint}</p>
        <p className="flex justify-between">
          <span>{ar.adjust.recorded}</span>
          <Money value={account.balance} currency={account.currency} />
        </p>
        <Field id="actual" label={ar.adjust.actual} error={error}>
          <AmountInput id="actual" big autoFocus value={actual} onChange={setActual} />
        </Field>
        <Button type="submit" size="lg" className="w-full" disabled={!actual || busy}>
          {ar.common.save}
        </Button>
      </form>
    </Sheet>
  );
}

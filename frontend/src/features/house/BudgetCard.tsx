import { useState } from 'react';
import { toast } from 'sonner';

import { AmountInput } from '@/components/AmountInput';
import { Field } from '@/components/Field';
import { Button } from '@/components/ui/button';
import { Card, CardTitle } from '@/components/ui/card';
import { ar } from '@/i18n/ar';
import { useAct } from '@/lib/act';
import { http } from '@/lib/api';
import { useBootstrap } from '@/lib/data';
import { finished, formatPlain, isPositive } from '@/lib/money';

export function BudgetCard() {
  const { act, busy } = useAct();
  const current = useBootstrap().data?.weekly_budget;
  const [value, setValue] = useState('');

  const save = async () => {
    if (await act(() => http.put('/settings', { weekly_budget: finished(value) }))) {
      setValue('');
      toast.success(ar.common.saved);
    }
  };

  return (
    <Card>
      <CardTitle>{ar.house.budget}</CardTitle>
      <form
        className="flex items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (isPositive(value) && !busy) void save();
        }}
      >
        <div className="flex-1">
          <Field id="weekly-budget" label={ar.house.budgetHint}>
            <AmountInput
              id="weekly-budget"
              value={value}
              onChange={setValue}
              placeholder={formatPlain(current) || '0'}
            />
          </Field>
        </div>
        <Button type="submit" className="h-12" disabled={!isPositive(value) || busy}>
          {ar.common.save}
        </Button>
      </form>
    </Card>
  );
}

import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';

import { AmountInput } from '@/components/AmountInput';
import { Field } from '@/components/Field';
import { Button } from '@/components/ui/button';
import { Card, CardTitle } from '@/components/ui/card';
import { ar } from '@/i18n/ar';
import { errorMessage, http } from '@/lib/api';
import { refresh, useBootstrap } from '@/lib/data';
import { dayName } from '@/lib/dates';
import { finished, formatPlain, isPositive } from '@/lib/money';

export function DollarCard() {
  const client = useQueryClient();
  const usd = useBootstrap().data?.usd;
  const [value, setValue] = useState('');

  const save = async () => {
    try {
      await http.post('/prices', { kind: 'usd_egp', value: finished(value) });
      await refresh(client);
      setValue('');
      toast.success(ar.common.saved);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <Card>
      <CardTitle>{ar.manage.dollar}</CardTitle>
      <form
        className="flex items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (isPositive(value)) void save();
        }}
      >
        <div className="flex-1">
          <Field id="usd" label={ar.manage.dollarHint}>
            <AmountInput
              id="usd"
              places={4}
              value={value}
              onChange={setValue}
              placeholder={formatPlain(usd?.value) || '0'}
            />
          </Field>
        </div>
        <Button type="submit" className="h-12" disabled={!isPositive(value)}>
          {ar.common.save}
        </Button>
      </form>
      {usd && (
        <p className="mt-2 text-sm text-muted-foreground">
          {ar.manage.updated}: {dayName(usd.at.slice(0, 10))}
        </p>
      )}
    </Card>
  );
}

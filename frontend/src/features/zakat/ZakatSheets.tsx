import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { AmountInput } from '@/components/AmountInput';
import { DateInput } from '@/components/DateInput';
import { Field } from '@/components/Field';
import { Money } from '@/components/Money';
import { Row } from '@/components/Row';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { WalletSelect } from '@/components/WalletSelect';
import { ar } from '@/i18n/ar';
import { useAct } from '@/lib/act';
import { http } from '@/lib/api';
import { askingFirst } from '@/lib/data';
import { today } from '@/lib/dates';
import { finished, formatPlain, isPositive } from '@/lib/money';
import type { Account, Zakat, ZakatRecord } from '@/lib/types';
import { newUuid } from '@/lib/uuid';
import { usualWallet } from '@/lib/wallets';

function usePayment(accounts: Account[], first = '') {
  const [amount, setAmount] = useState(first);
  const [walletId, setWalletId] = useState(() => usualWallet(accounts));
  const [date, setDate] = useState(today());
  const paying = isPositive(amount);
  return {
    paying,
    input: paying ? { amount: finished(amount), account_id: walletId, date } : {},
    fields: (errors: Record<string, string[]>, label: string) => (
      <>
        <Field id="zakat-amount" label={label} error={errors.amount?.[0]}>
          <AmountInput id="zakat-amount" big value={amount} onChange={setAmount} />
        </Field>
        {paying && (
          <>
            <Field id="zakat-wallet" label={ar.gold.paidFrom} error={errors.account_id?.[0]}>
              <WalletSelect
                id="zakat-wallet"
                accounts={accounts}
                value={walletId}
                onChange={setWalletId}
              />
            </Field>
            <Field id="zakat-date" label={ar.entry.date} error={errors.date?.[0]}>
              <DateInput id="zakat-date" value={date} onChange={setDate} />
            </Field>
          </>
        )}
      </>
    ),
  };
}

/** Freezes the year as it stands, with what was paid of it so far. */
export function FreezeSheet({
  zakat,
  accounts,
  onClose,
}: {
  zakat: Zakat;
  accounts: Account[];
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const { act, busy, errors } = useAct();
  const [ids] = useState(() => ({ uuid: newUuid(), payment_uuid: newUuid() }));
  const payment = usePayment(accounts, formatPlain(zakat.due));

  const save = async () => {
    let id = 0;
    const saved = await act(() =>
      askingFirst(async (accept_negative) => {
        const { data } = await http.post<{ data: ZakatRecord }>('/zakat/freeze', {
          ...ids,
          due: zakat.due,
          ...payment.input,
          accept_negative,
        });
        id = data.data.id;
        return id;
      }),
    );
    if (saved) navigate(`/wealth/zakat/${id}`);
  };

  return (
    <Sheet title={`${ar.zakat.title} ${zakat.hijri.year}`} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy) void save();
        }}
      >
        <dl>
          <Row label={ar.zakat.due}>
            <Money value={zakat.due ?? '0'} className="text-xl" />
          </Row>
        </dl>
        {zakat.undecided > 0 && (
          <p className="font-semibold text-warning">{ar.zakat.freezeIncomplete}</p>
        )}
        {payment.fields(errors, ar.zakat.paidNow)}
        <p className="text-sm text-muted-foreground">{ar.zakat.freezeHint}</p>
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {ar.common.save}
        </Button>
      </form>
    </Sheet>
  );
}

export function PaySheet({
  record,
  accounts,
  onClose,
}: {
  record: ZakatRecord;
  accounts: Account[];
  onClose: () => void;
}) {
  const { act, busy, errors } = useAct();
  const [uuid] = useState(newUuid);
  const payment = usePayment(accounts, isPositive(record.left) ? formatPlain(record.left) : '');

  const save = async () => {
    const saved = await act(() =>
      askingFirst((accept_negative) =>
        http.post(`/zakat/records/${record.id}/payments`, {
          uuid,
          ...payment.input,
          accept_negative,
        }),
      ),
    );
    if (saved) onClose();
  };

  return (
    <Sheet title={ar.zakat.pay} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (payment.paying && !busy) void save();
        }}
      >
        {payment.fields(errors, ar.entry.amount)}
        <Button type="submit" size="lg" className="w-full" disabled={!payment.paying || busy}>
          {ar.common.save}
        </Button>
      </form>
    </Sheet>
  );
}

/** A year from before the app, new or being corrected. */
export function YearSheet({ record, onClose }: { record?: ZakatRecord; onClose: () => void }) {
  const { act, busy, errors } = useAct();
  const [uuid] = useState(newUuid);
  const [year, setYear] = useState(record ? String(record.hijri_year) : '');
  const [due, setDue] = useState(formatPlain(record?.due));
  const [paid, setPaid] = useState(formatPlain(record?.paid_before));

  const save = async () => {
    const input = { hijri_year: year, due: finished(due), paid_before: finished(paid) || '0' };
    const saved = await act(() =>
      record
        ? http.put(`/zakat/records/${record.id}`, input)
        : http.post('/zakat/records', { ...input, uuid }),
    );
    if (saved) onClose();
  };

  return (
    <Sheet title={record ? ar.common.edit : ar.zakat.addYear} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (year && due && !busy) void save();
        }}
      >
        <Field id="hijri-year" label={ar.zakat.hijriYear} error={errors.hijri_year?.[0]}>
          <AmountInput
            id="hijri-year"
            places={0}
            placeholder="1447"
            value={year}
            onChange={(value) => setYear(finished(value))}
          />
        </Field>
        <Field id="year-due" label={ar.zakat.due} error={errors.due?.[0]}>
          <AmountInput id="year-due" value={due} onChange={setDue} />
        </Field>
        <Field id="year-paid" label={ar.zakat.paid} error={errors.paid_before?.[0]}>
          <AmountInput id="year-paid" value={paid} onChange={setPaid} />
        </Field>
        <Button type="submit" size="lg" className="w-full" disabled={!year || !due || busy}>
          {ar.common.save}
        </Button>
      </form>
    </Sheet>
  );
}

export function RulesSheet({ zakat, onClose }: { zakat: Zakat; onClose: () => void }) {
  const { act, busy, errors } = useAct();
  const [grams, setGrams] = useState(formatPlain(zakat.nisab.grams));
  const [rate, setRate] = useState(formatPlain(zakat.rate));

  const save = async () => {
    const saved = await act(() =>
      http.put('/settings', {
        zakat_nisab_grams: finished(grams) || null,
        zakat_rate: finished(rate) || null,
      }),
    );
    if (saved) onClose();
  };

  return (
    <Sheet title={ar.zakat.rules} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy) void save();
        }}
      >
        <Field id="nisab-grams" label={ar.zakat.nisabGrams} error={errors.zakat_nisab_grams?.[0]}>
          <AmountInput
            id="nisab-grams"
            places={3}
            placeholder="85"
            value={grams}
            onChange={setGrams}
          />
        </Field>
        <Field id="zakat-rate" label={ar.zakat.rate} error={errors.zakat_rate?.[0]}>
          <AmountInput
            id="zakat-rate"
            places={4}
            placeholder="2.5"
            value={rate}
            onChange={setRate}
          />
        </Field>
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {ar.common.save}
        </Button>
      </form>
    </Sheet>
  );
}

import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { AmountInput } from '@/components/AmountInput';
import { DateInput } from '@/components/DateInput';
import { Field } from '@/components/Field';
import { ItemButton, Nothing } from '@/components/ItemButton';
import { Money } from '@/components/Money';
import { Row } from '@/components/Row';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet } from '@/components/ui/sheet';
import { ar } from '@/i18n/ar';
import { useAct } from '@/lib/act';
import { http } from '@/lib/api';
import { confirm } from '@/lib/confirm';
import { dayName, today } from '@/lib/dates';
import { finished, formatPlain, isPositive } from '@/lib/money';
import type { Asset } from '@/lib/types';

function AssetSheet({ asset, onClose }: { asset?: Asset; onClose: () => void }) {
  const { act, busy, errors } = useAct();
  const [name, setName] = useState(asset?.name ?? '');
  const [total, setTotal] = useState(formatPlain(asset?.total_value));
  const [share, setShare] = useState(formatPlain(asset?.share_percent ?? '100'));
  const [date, setDate] = useState(today());
  const [note, setNote] = useState(asset?.note ?? '');
  const ready = name.trim() !== '' && isPositive(total) && isPositive(share);

  const save = async () => {
    const body = {
      name: name.trim(),
      total_value: finished(total),
      share_percent: finished(share),
      date,
      note: note.trim() || null,
    };
    const saved = await act(() =>
      asset ? http.put(`/assets/${asset.id}`, body) : http.post('/assets', body),
    );
    if (saved) onClose();
  };
  const remove = async () => {
    const yes = await confirm({
      title: ar.assets.removeTitle,
      lines: [asset!.name],
      action: ar.common.delete,
    });
    if (yes && (await act(() => http.delete(`/assets/${asset!.id}`)))) onClose();
  };

  return (
    <Sheet title={asset?.name ?? ar.assets.add} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (ready && !busy) void save();
        }}
      >
        <Field id="asset-name" label={ar.manage.name} error={errors.name?.[0]}>
          <Input
            id="asset-name"
            maxLength={60}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field id="asset-total" label={ar.assets.total} error={errors.total_value?.[0]}>
            <AmountInput id="asset-total" value={total} onChange={setTotal} />
          </Field>
          <Field id="asset-share" label={ar.assets.share} error={errors.share_percent?.[0]}>
            <AmountInput id="asset-share" places={3} value={share} onChange={setShare} />
          </Field>
        </div>
        <Field id="asset-date" label={ar.assets.date} error={errors.date?.[0]}>
          <DateInput id="asset-date" value={date} onChange={setDate} />
        </Field>
        <Field id="asset-note" label={ar.entry.note}>
          <Input
            id="asset-note"
            maxLength={1000}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </Field>
        {asset && asset.history.length > 1 && (
          <div>
            <h3 className="text-sm font-bold">{ar.assets.history}</h3>
            <ul className="divide-y">
              {asset.history.map((v) => (
                <li key={v.date} className="flex items-center gap-3 py-1">
                  <span className="flex-1">{dayName(v.date)}</span>
                  <Money value={v.share_value} />
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`${ar.common.delete} ${dayName(v.date)}`}
                    disabled={busy}
                    onClick={() =>
                      void act(() => http.delete(`/assets/${asset.id}/valuations/${v.date}`))
                    }
                  >
                    <Trash2 />
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="flex gap-2">
          <Button type="submit" className="flex-1" disabled={!ready || busy}>
            {ar.common.save}
          </Button>
          {asset && (
            <Button
              variant="destructive"
              className="flex-1"
              disabled={busy}
              onClick={() => void remove()}
            >
              <Trash2 />
              {ar.common.delete}
            </Button>
          )}
        </div>
      </form>
    </Sheet>
  );
}

export function Assets({ assets }: { assets: Asset[] }) {
  const [editing, setEditing] = useState<number | 'new' | null>(null);

  return (
    <div className="space-y-2">
      {assets.length === 0 && <Nothing>{ar.assets.empty}</Nothing>}
      {assets.map((asset) => (
        <ItemButton key={asset.id} onClick={() => setEditing(asset.id)}>
          <p className="mb-2 font-bold">{asset.name}</p>
          <dl className="space-y-1">
            <Row label={ar.assets.mine}>
              <Money value={asset.share_value || '0'} />
            </Row>
            <Row label={ar.assets.share}>
              <span className="font-bold">{formatPlain(asset.share_percent)}%</span>
            </Row>
            {asset.date && <Row label={ar.assets.date}>{dayName(asset.date)}</Row>}
          </dl>
        </ItemButton>
      ))}
      <Button variant="soft" className="w-full" onClick={() => setEditing('new')}>
        <Plus />
        {ar.assets.add}
      </Button>
      {editing && (
        <AssetSheet asset={assets.find((a) => a.id === editing)} onClose={() => setEditing(null)} />
      )}
    </div>
  );
}

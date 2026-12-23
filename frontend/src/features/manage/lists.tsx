import { Field } from '@/components/Field';
import { selectClass } from '@/components/ui/select';
import { ar } from '@/i18n/ar';
import type { Bootstrap, Contributor, FixedItem } from '@/lib/types';

import { AmountList } from './AmountList';

export function ContributorList({ data }: { data: Bootstrap }) {
  return (
    <AmountList<Contributor>
      path="/contributors"
      items={data.contributors}
      empty={ar.contributors.empty}
      amountLabel={ar.contributors.amount}
      blank={{ is_me: false }}
      hint={(c) => (c.is_me ? ar.contributors.me : undefined)}
      extra={(item, set) => (
        <label className="flex min-h-11 items-center gap-3 font-semibold">
          <input
            type="checkbox"
            className="size-5 accent-primary"
            checked={item.is_me}
            onChange={(event) => set({ is_me: event.target.checked })}
          />
          {ar.contributors.me}
        </label>
      )}
    />
  );
}

export function FixedItemList({ data }: { data: Bootstrap }) {
  const select = (
    id: string,
    label: string,
    value: number | null,
    options: { id: number; name: string }[],
    onChange: (value: number | null) => void,
  ) => (
    <Field id={id} label={label}>
      <select
        id={id}
        className={selectClass}
        value={value ?? ''}
        onChange={(event) => onChange(Number(event.target.value) || null)}
      >
        <option value="">{ar.common.none}</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    </Field>
  );

  return (
    <AmountList<FixedItem>
      path="/fixed-items"
      items={data.fixed_items}
      empty={ar.fixed.empty}
      amountLabel={ar.fixed.amount}
      blank={{ category_id: null, person_id: null, account_id: null }}
      hint={(i) => data.categories.find((c) => c.id === i.category_id)?.name}
      extra={(item, set) => (
        <>
          {select(
            'item-category',
            ar.entry.category,
            item.category_id,
            data.categories.filter((c) => c.direction === 'expense' && !c.automatic && !c.archived),
            (category_id) => set({ category_id }),
          )}
          {select(
            'item-account',
            ar.fixed.account,
            item.account_id,
            data.accounts.filter(
              (a) =>
                !a.archived &&
                a.currency === 'EGP' &&
                (a.kind === 'wallet' || a.kind === 'savings'),
            ),
            (account_id) => set({ account_id }),
          )}
          {data.people.length > 0 &&
            select(
              'item-person',
              ar.entry.person,
              item.person_id,
              data.people.filter((p) => !p.archived),
              (person_id) => set({ person_id }),
            )}
        </>
      )}
    />
  );
}

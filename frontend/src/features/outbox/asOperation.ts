import type { Outgoing } from '@/lib/offline/outbox';
import type { Operation } from '@/lib/types';

/** In the shape the lists and forms know. What it does to the balances is for the server to say. */
export function asOperation({ uuid, input }: Outgoing): Operation {
  const values = input as unknown as Partial<Operation> & Operation['input'];
  const direction = input.type === 'income' ? 'income' : 'expense';
  const scope = input.type === 'house_expense' ? 'household' : 'personal';
  return {
    id: 0,
    uuid,
    version: 1,
    type: input.type as Operation['type'],
    is_transfer: input.type === 'transfer',
    date: values.date!,
    description: values.description ?? null,
    note: values.note ?? null,
    category_id: values.category_id ?? null,
    person_id: values.person_id ?? null,
    contributor_id: null,
    fixed_item_id: values.fixed_item_id ?? null,
    input: values,
    movements: [],
    effects: input.type === 'transfer' ? [] : [{ scope, direction, amount: values.amount! }],
  };
}

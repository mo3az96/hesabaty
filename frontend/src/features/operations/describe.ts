import { ar } from '@/i18n/ar';
import type { Bootstrap, Currency, Operation } from '@/lib/types';

/** How an operation reads in a list. */
export function describe(operation: Operation, data: Bootstrap) {
  const account = (id?: number | null) => data.accounts.find((a) => a.id === id);
  const { input } = operation;
  const from = account(input.account_id);
  const to = account(input.to_account_id);
  const effect =
    operation.is_transfer && operation.type !== 'my_contribution'
      ? undefined
      : operation.effects[0];
  const category = data.categories.find((c) => c.id === operation.category_id)?.name;
  const contributor = data.contributors.find((c) => c.id === operation.contributor_id)?.name;
  const person = data.people.find((p) => p.id === operation.person_id)?.name;

  return {
    title:
      operation.description ??
      (operation.is_transfer && from && to
        ? `${from.name} ← ${to.name}`
        : contributor
          ? `${ar.types[operation.type]}: ${contributor}`
          : from
            ? `${ar.types[operation.type]}: ${from.name}`
            : ar.types[operation.type]),
    details: [
      operation.is_transfer ? ar.types[operation.type] : operation.description ? from?.name : null,
      operation.type === 'adjustment' ? null : category,
      person,
    ].filter(Boolean) as string[],
    amount: (input.amount ?? operation.movements[0]?.amount ?? '0').replace('-', ''),
    currency: (from?.currency ?? 'EGP') as Currency,
    direction: effect?.direction,
    household: effect?.scope === 'household',
  };
}

/** Has a form of its own. Anything else can still have its amount, date and note corrected. */
export const hasForm = (operation: Operation) =>
  operation.is_transfer || ['expense', 'income', 'house_expense'].includes(operation.type);

import { latinDigits } from './arabic';

const LAST_NUMBER = /^(.*\S)\s+([\d٠-٩۰-۹][\d٠-٩۰-۹.,٫٬]*)$/;

/** "بن 120" is a description and an amount. Null when it does not end with an amount. */
export function splitEntry(text: string): { description: string; amount: string } | null {
  const [, description, typed] = LAST_NUMBER.exec(text.trim()) ?? [];
  if (!description || !typed) return null;
  const amount = latinDigits(typed).replace(/,/g, '').replace(/\.$/, '');
  return /^\d{1,12}(\.\d{1,2})?$/.test(amount) && /[1-9]/.test(amount)
    ? { description, amount }
    : null;
}

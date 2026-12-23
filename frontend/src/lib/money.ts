import { latinDigits } from './arabic';

/** Amounts arrive as decimal strings and are only dressed up here, never turned into floats. */
export function formatAmount(value: string): string {
  const negative = value.startsWith('-');
  const [whole = '0', fraction = ''] = value.replace('-', '').split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+$)/g, ',');
  const cents = /^0*$/.test(fraction) ? '' : `.${fraction.padEnd(2, '0')}`;
  const text = grouped + cents;

  return negative && text !== '0' ? `-${text}` : text;
}

/** A price or rate, to the piastre. Only for showing. */
export function shortPrice(value: string): string {
  return Number(value).toFixed(2);
}

export function isNegative(value: string): boolean {
  return value.startsWith('-') && /[1-9]/.test(value);
}

/** What was typed, reduced to a plain decimal: Arabic digits, separators and stray characters are dealt with. */
export function cleanAmount(typed: string, places = 2, signed = false): string {
  const text = latinDigits(typed).replace(/,/g, '');
  const minus = signed && text.trimStart().startsWith('-') ? '-' : '';
  const [whole = '', ...rest] = text.replace(/[^\d.]/g, '').split('.');
  const digits = whole.replace(/^0+(?=\d)/, '').slice(0, 12);

  return rest.length === 0
    ? minus + digits
    : `${minus}${digits || '0'}.${rest.join('').slice(0, places)}`;
}

/** Ready to send: no trailing dot. */
export function finished(amount: string): string {
  return amount.replace(/\.$/, '');
}

export function isPositive(amount: string): boolean {
  return !amount.startsWith('-') && /[1-9]/.test(amount);
}

/** A stored decimal as someone would type it. */
export function formatPlain(value: string | null | undefined): string {
  if (!value) return '';
  return value.includes('.') ? value.replace(/\.?0+$/, '') : value;
}

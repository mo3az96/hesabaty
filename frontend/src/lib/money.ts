/** Amounts arrive as decimal strings and are only dressed up here, never turned into floats. */
export function formatAmount(value: string): string {
  const negative = value.startsWith('-');
  const [whole = '0', fraction = ''] = value.replace('-', '').split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+$)/g, ',');
  const cents = /^0*$/.test(fraction) ? '' : `.${fraction}`;
  const text = grouped + cents;

  return negative && text !== '0' ? `-${text}` : text;
}

export function isNegative(value: string): boolean {
  return value.startsWith('-') && /[1-9]/.test(value);
}

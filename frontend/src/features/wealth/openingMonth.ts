/** Opening on the 1st, the app records that month's project profit itself. ProjectProfit on the server decides the same way. */
export function recordsOpeningMonth(openingDate: string): boolean {
  return openingDate.endsWith('-01');
}

/** Which instalment of a jam'iya falls in the opening month, from 1. Null when it had not begun or is already over. */
export function openingInstalment(
  start: string,
  months: string,
  openingDate: string,
): number | null {
  const count = (date: string) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7));
  const which = count(openingDate) - count(start) + 1;
  return which >= 1 && (!months || which <= Number(months)) ? which : null;
}

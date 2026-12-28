// Warranty dates. Dates are plain days, written YYYY-MM-DD, so no time zone can move one.

/** The last day the warranty covers. A month without the purchase's day gives its own last day. */
export function warrantyEndsOn(purchasedOn: string, months: number): string {
  const [year, month, day] = purchasedOn.split('-').map(Number) as [number, number, number];
  const lastDayOfMonth = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + months, Math.min(day, lastDayOfMonth))).toISOString().slice(0, 10);
}

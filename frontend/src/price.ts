const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

export const price = (cents: number): string => dollars.format(cents / 100);

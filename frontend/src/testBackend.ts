// A backend for the component tests: answers each path with the JSON given, and records the requests.

import { vi } from 'vitest';

export function fakeBackend(answers: Record<string, unknown>) {
  const fetcher = vi.fn<typeof fetch>((input) => {
    const { pathname } = new URL(String(input));
    const known = pathname in answers;
    return Promise.resolve(Response.json(known ? answers[pathname] : { error: {} }, { status: known ? 200 : 404 }));
  });
  vi.stubGlobal('fetch', fetcher);
  return fetcher;
}

export const PRODUCT = {
  id: 'kestrel-one', name: 'Kestrel One', category: 'headphones', priceCents: 19900, warrantyMonths: 24,
  description: 'Everyday wireless headphones.', specs: { Battery: '35 hours' },
};

export const MAYA = {
  name: 'Maya Chen', email: 'maya.chen@example.com', story: 'Headphones that will not charge.',
  order: {
    number: 'KA-1001', customerName: 'Maya Chen', purchasedOn: '2026-08-30',
    items: [{
      productId: 'kestrel-one', name: 'Kestrel One', category: 'headphones', warrantyEndsOn: '2028-08-30',
      inWarranty: true, replaced: false,
    }],
  },
};

// Writes the 200 background customers that make the data look lived in. They are generated once into background.json,
// so the running backend does not need Faker. A fixed seed gives the same people every time.

import { Faker, en } from '@faker-js/faker';
import { PRODUCTS } from './products.ts';

const SEED = 4821;
const CUSTOMERS = 200;
const FIRST_ORDER = 2001;
const OLDEST_PURCHASE_DAYS = 1500;

export interface BackgroundCustomer {
  name: string;
  email: string;
  orderNumber: string;
  purchasedDaysAgo: number;
  productIds: string[];
}

export function generateBackground(): BackgroundCustomer[] {
  const faker = new Faker({ locale: en, seed: SEED });
  const productIds = PRODUCTS.map(({ id }) => id);
  return Array.from({ length: CUSTOMERS }, (_, index) => {
    const first = faker.person.firstName();
    const last = faker.person.lastName();
    // The number keeps two people with the same name apart.
    const mailbox = `${first}.${last}`.toLowerCase().replace(/[^a-z.]/g, '');
    return {
      name: `${first} ${last}`,
      email: `${mailbox}.${index + 1}@example.com`,
      orderNumber: `KA-${FIRST_ORDER + index}`,
      purchasedDaysAgo: faker.number.int({ min: 1, max: OLDEST_PURCHASE_DAYS }),
      productIds: faker.helpers.arrayElements(productIds, { min: 1, max: 3 }),
    };
  });
}

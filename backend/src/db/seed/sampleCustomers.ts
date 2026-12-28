// The customers a visitor tries the demo with. Each is there to show one outcome, so they are written by hand.
// `inWarranty` states what the story relies on, and a test checks it against the products' warranties.

export interface SampleItem {
  productId: string;
  inWarranty: boolean;
  replacedDaysAgo?: number;
}

export interface SampleCustomer {
  name: string;
  email: string;
  story: string;
  orderNumber: string;
  purchasedDaysAgo: number;
  items: SampleItem[];
}

export const SAMPLE_CUSTOMERS: SampleCustomer[] = [
  {
    name: 'Maya Chen', email: 'maya.chen@example.com', orderNumber: 'KA-1001', purchasedDaysAgo: 120,
    story: 'Headphones that will not charge, well inside the warranty.',
    items: [{ productId: 'kestrel-one', inWarranty: true }],
  },
  {
    name: 'Tom Okafor', email: 'tom.okafor@example.com', orderNumber: 'KA-1002', purchasedDaysAgo: 1095,
    story: 'Three year old earbuds, long out of warranty.',
    items: [{ productId: 'kestrel-buds', inWarranty: false }],
  },
  {
    name: 'Aisha Rahman', email: 'aisha.rahman@example.com', orderNumber: 'KA-1003', purchasedDaysAgo: 240,
    story: 'A speaker and a cable bought together. Only the speaker is still covered.',
    items: [
      { productId: 'kestrel-mini', inWarranty: true },
      { productId: 'usb-c-cable', inWarranty: false },
    ],
  },
  {
    name: 'Diego Alvarez', email: 'diego.alvarez@example.com', orderNumber: 'KA-1004', purchasedDaysAgo: 200,
    story: 'Sport earbuds that were already replaced once.',
    items: [{ productId: 'buds-sport', inWarranty: true, replacedDaysAgo: 45 }],
  },
  {
    name: 'Priya Nair', email: 'priya.nair@example.com', orderNumber: 'KA-1005', purchasedDaysAgo: 14,
    story: 'A new microphone that sounds too quiet. A setting may be all it needs.',
    items: [{ productId: 'kestrel-cast', inWarranty: true }],
  },
  {
    name: 'Sam Lindqvist', email: 'sam.lindqvist@example.com', orderNumber: 'KA-1006', purchasedDaysAgo: 1106,
    story: 'Bookshelf speakers whose warranty ended about ten days ago.',
    items: [{ productId: 'kestrel-shelf', inWarranty: false }],
  },
];

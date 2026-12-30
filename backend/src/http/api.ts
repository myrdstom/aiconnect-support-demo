// The read-only REST API the site's pages load their data from.

import { Router } from 'express';
import { z } from 'zod';
import type { Catalogue } from '../catalogue/catalogue.ts';
import type { Guide } from '../guides/guides.ts';
import type { SupportDesk } from '../support/supportDesk.ts';
import { RequestError } from './errors.ts';
import { sessionOf } from './session.ts';

export interface ApiOptions {
  catalogue: Catalogue;
  desk: SupportDesk;
  guides: Guide[];
}

const MAX_PAGE = 10_000;
const pageNumber = z.string().regex(/^\d+$/).transform(Number).pipe(z.number().min(1).max(MAX_PAGE)).default(1);

const guideSummary = ({ slug, title, summary }: Guide) => ({ slug, title, summary });

function found<T>(value: T | undefined, what: string): T {
  if (value === undefined) {
    throw new RequestError('not_found', `There is no such ${what}.`);
  }
  return value;
}

export function createApi({ catalogue, desk, guides }: ApiOptions): Router {
  const api = Router();

  api.get('/products', async (_request, response) => {
    response.json({ products: await catalogue.listProducts() });
  });

  api.get('/products/:id', async (request, response) => {
    const product = found(await catalogue.findProduct(request.params.id), 'product');
    const helpful = guides.filter(({ productIds }) => productIds.includes(product.id));
    response.json({ product, guides: helpful.map(guideSummary) });
  });

  api.get('/guides', (_request, response) => {
    response.json({ guides: guides.map(guideSummary) });
  });

  api.get('/guides/:slug', (request, response) => {
    response.json({ guide: found(guides.find(({ slug }) => slug === request.params.slug), 'guide') });
  });

  api.get('/sample-customers', async (request, response) => {
    const sessionId = sessionOf(request);
    const customers = await catalogue.listSampleCustomers();
    response.json({
      customers: await Promise.all(customers.map(async ({ orderNumber, ...customer }) => {
        const order = await desk.findOrder({ orderNumber, email: customer.email }, sessionId);
        return { ...customer, order: order.ok ? order.value : null };
      })),
    });
  });

  api.get('/orders', async (request, response) => {
    const page = pageNumber.safeParse(request.query.page);
    if (!page.success) {
      throw new RequestError('bad_request', 'The page must be a whole number of 1 or more.');
    }
    response.json(await catalogue.listOrders(page.data));
  });

  api.get('/cases', async (request, response) => {
    response.json({ cases: await desk.listCases(sessionOf(request)) });
  });

  return api;
}

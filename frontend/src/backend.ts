// Requests to our backend. Each carries the visitor's session, a random ID that keeps their cases apart from others'.

import { useEffect, useState } from 'react';

export const BACKEND_URL: string = import.meta.env.VITE_BACKEND_URL ?? 'http://localhost:3001';
const SESSION_KEY = 'kestrel-session';

export interface OrderItem {
  productId: string;
  name: string;
  warrantyEndsOn: string;
  inWarranty: boolean;
  replaced: boolean;
}

export interface Order {
  number: string;
  purchasedOn: string;
  items: OrderItem[];
}

export interface SampleCustomer {
  name: string;
  email: string;
  story: string;
  order: Order | null;
}

export interface SupportCase {
  number: string;
  kind: 'replacement' | 'ticket';
  orderNumber: string;
  productName: string | null;
  summary: string;
}

export interface Product {
  id: string;
  name: string;
  category: string;
  priceCents: number;
  warrantyMonths: number;
  description: string;
  specs: Record<string, string>;
}

export interface GuideSummary {
  slug: string;
  title: string;
  summary: string;
}

export interface Guide {
  title: string;
  summary: string;
  sections: { anchor: string; heading: string; body: string }[];
}

let sessionId: string | undefined;

function visitorSession(): string {
  if (sessionId === undefined) {
    try {
      sessionId = localStorage.getItem(SESSION_KEY) ?? crypto.randomUUID();
      localStorage.setItem(SESSION_KEY, sessionId);
    } catch {
      // Storage is blocked, so the session lasts as long as the page.
      sessionId ??= crypto.randomUUID();
    }
  }
  return sessionId;
}

export function backendFetch(address: string | URL, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers);
  headers.set('X-Demo-Session', visitorSession());
  return fetch(address, { ...init, headers });
}

export type LoadError = 'missing' | 'failed';

export interface Loaded<T> {
  data?: T;
  error?: LoadError;
}

/** Loads JSON from the backend, and loads it again each time `version` changes. */
export function useBackend<T>(path: string, version = 0): Loaded<T> {
  const [loaded, setLoaded] = useState<Loaded<T>>({});
  useEffect(() => {
    const leaving = new AbortController();
    const load = async (): Promise<Loaded<T>> => {
      try {
        const response = await backendFetch(`${BACKEND_URL}${path}`, { signal: leaving.signal });
        return response.ok
          ? { data: await response.json() as T }
          : { error: response.status === 404 ? 'missing' : 'failed' };
      } catch {
        return { error: 'failed' };
      }
    };
    void load().then((result) => {
      if (!leaving.signal.aborted) {
        setLoaded(result);
      }
    });
    return () => leaving.abort();
  }, [path, version]);
  return loaded;
}

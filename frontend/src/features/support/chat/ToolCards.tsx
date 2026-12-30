// The cards under an answer, drawn from what the tools returned rather than from what the model wrote.

import type { ToolActivity } from '@tensorpass/aiconnect-react';
import { z } from 'zod';
import { OrderItems } from '../OrderItems.tsx';

const order = z.object({
  number: z.string(), purchasedOn: z.string(),
  items: z.array(z.object({
    productId: z.string(), name: z.string(), warrantyEndsOn: z.string(), inWarranty: z.boolean(), replaced: z.boolean(),
  })),
});
const createdCase = z.object({
  number: z.string(), kind: z.enum(['replacement', 'ticket']), orderNumber: z.string(), repeated: z.boolean(),
});

// A refusal is plain text and a call that has not run has no result, so neither gives a card.
function read<T>(schema: z.ZodType<T>, result: string | null): T | null {
  try {
    return schema.safeParse(JSON.parse(result ?? 'null')).data ?? null;
  } catch {
    return null;
  }
}

function OrderCard({ result }: { result: string | null }) {
  const found = read(order, result);
  return found && (
    <section className="card">
      <h3>Order {found.number}</h3>
      <small>Bought {found.purchasedOn}</small>
      <OrderItems items={found.items} />
    </section>
  );
}

function CaseCard({ result }: { result: string | null }) {
  const created = read(createdCase, result);
  return created && (
    <section className="card case">
      <h3>{created.kind === 'replacement' ? 'Replacement requested' : 'Support ticket opened'}</h3>
      <strong className="number">{created.number}</strong>
      <small>For order {created.orderNumber}. {created.repeated ? 'This case already existed. ' : ''}Simulated.</small>
    </section>
  );
}

const CARDS: Record<string, typeof OrderCard> = {
  lookup_order: OrderCard, request_replacement: CaseCard, create_ticket: CaseCard,
};

export function ToolCards({ tools }: { tools: Pick<ToolActivity, 'call' | 'result'>[] }) {
  return (
    <div className="cards">
      {tools.map(({ call, result }, index) => {
        const Card = Object.hasOwn(CARDS, call.name) ? CARDS[call.name] : undefined;
        return Card ? <Card key={index} result={result} /> : null;
      })}
    </div>
  );
}

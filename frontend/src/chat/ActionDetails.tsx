// What the approval card says an action will do, read from the exact values the call will send.

import type { ToolCall } from '@tensorpass/aiconnect';

const FIELDS: [name: string, label: string][] = [
  ['productId', 'Item'], ['email', 'Email'], ['fault', 'Problem'], ['summary', 'Message'],
];

export interface ActionDetailsProps {
  call: ToolCall;
  // The product's name, once the catalogue has loaded. Its ID stands in until then.
  itemName?: string;
}

export function ActionDetails({ call: { name, arguments: args }, itemName }: ActionDetailsProps) {
  const values: Record<string, unknown> = itemName ? { ...args, productId: itemName } : args;
  const order = String(values.orderNumber);
  return (
    <div className="action">
      <p>
        {name === 'request_replacement'
          ? `Request a replacement for one item of order ${order}.`
          : `Open a support ticket about order ${order}.`}
      </p>
      <dl>
        {FIELDS.filter(([field]) => values[field] !== undefined).map(([field, label]) => (
          <div key={field}>
            <dt>{label}</dt>
            <dd>{String(values[field])}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

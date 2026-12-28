import type { OrderItem } from './backend.ts';

function warrantyOf({ replaced, inWarranty, warrantyEndsOn }: OrderItem): string {
  if (replaced) {
    return 'Already replaced';
  }
  return inWarranty ? `Under warranty until ${warrantyEndsOn}` : `Warranty ended ${warrantyEndsOn}`;
}

/** The items of an order with their warranty, each with a Get help button when `onHelp` is given. */
export function OrderItems({ items, onHelp }: { items: OrderItem[]; onHelp?: (item: OrderItem) => void }) {
  return (
    <ul className="items">
      {items.map((item) => (
        <li key={item.productId}>
          <span>
            <strong>{item.name}</strong>
            <small>{warrantyOf(item)}</small>
          </span>
          {onHelp ? (
            <button type="button" aria-label={`Get help with ${item.name}`} onClick={() => onHelp(item)}>
              Get help
            </button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

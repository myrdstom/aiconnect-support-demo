import type { OrderItem } from '../../services/backend.ts';
import { HelpButton } from './HelpButton.tsx';
import { ProductPhoto } from '../../components/ProductPhoto.tsx';

function warrantyOf({ replaced, inWarranty, warrantyEndsOn }: OrderItem) {
  if (replaced) {
    return 'Already replaced';
  }
  return <>{inWarranty ? 'Under warranty until' : 'Warranty ended'} <time>{warrantyEndsOn}</time></>;
}

/** The items of an order with their warranty, each with a Get help button when `helpFor` is given. */
export function OrderItems({ items, helpFor }: { items: OrderItem[]; helpFor?: { number: string; email: string } }) {
  return (
    <ul className="items">
      {items.map((item) => (
        <li key={item.productId}>
          <ProductPhoto id={item.productId} shown="thumbnail" />
          <span>
            <strong>{item.name}</strong>
            <small>{warrantyOf(item)}</small>
          </span>
          {helpFor ? <HelpButton item={{ id: item.productId, name: item.name, order: helpFor }} /> : null}
        </li>
      ))}
    </ul>
  );
}

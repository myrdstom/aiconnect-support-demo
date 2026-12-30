import { ProductPhoto } from '../../components/ProductPhoto.tsx';
import type { OrderItem } from '../../services/backend.ts';
import { HelpButton } from './HelpButton.tsx';

function warrantyOf({ replaced, inWarranty, warrantyEndsOn }: OrderItem) {
  if (replaced) {
    return 'Already replaced';
  }
  return <>{inWarranty ? 'Under warranty until' : 'Warranty ended'} <time>{warrantyEndsOn}</time></>;
}

const coverOf = ({ replaced, inWarranty }: OrderItem) => inWarranty && !replaced ? 'cover active' : 'cover';

/** The items of an order with their warranty, each with a Get help button when `helpFor` is given. */
export function OrderItems({ items, helpFor }: { items: OrderItem[]; helpFor?: { number: string; email: string } }) {
  return (
    <ul className="items">
      {items.map((item) => (
        <li key={item.productId}>
          <ProductPhoto id={item.productId} shown="thumbnail" />
          <span>
            <strong>{item.name}</strong>
            <small className={coverOf(item)}>{warrantyOf(item)}</small>
          </span>
          {helpFor ? <HelpButton item={{ id: item.productId, name: item.name, order: helpFor }} /> : null}
        </li>
      ))}
    </ul>
  );
}

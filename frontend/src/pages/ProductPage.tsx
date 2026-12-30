import { Link, useParams } from 'react-router';
import { GuideList } from '../components/GuideList.tsx';
import { LoadState } from '../components/LoadState.tsx';
import { ProductPhoto } from '../components/ProductPhoto.tsx';
import { HelpButton } from '../features/support/HelpButton.tsx';
import { price } from '../lib/price.ts';
import { useBackend } from '../services/backend.ts';
import type { GuideSummary, Product } from '../services/backend.ts';
import { NotFoundPage } from './NotFoundPage.tsx';

function warranty(months: number): string {
  if (months % 12 !== 0) {
    return `${months} months`;
  }
  return months === 12 ? '1 year' : `${months / 12} years`;
}

export function ProductPage() {
  const { id = '' } = useParams();
  const { data, error } = useBackend<{ product: Product; guides: GuideSummary[] }>(`/api/products/${id}`);
  if (error === 'missing') {
    return <NotFoundPage />;
  }
  if (!data) {
    return <LoadState what="product" error={error} />;
  }
  const { product, guides } = data;
  const specs = { ...product.specs, Warranty: warranty(product.warrantyMonths) };
  return (
    <>
      <title>{`${product.name} | Kestrel Audio Support`}</title>
      <Link to="/products">All products</Link>
      <div className="product">
        <ProductPhoto id={product.id} name={product.name} shown="page" />
        <div className="details">
          <h1>{product.name}</h1>
          <p>{product.description}</p>
          <strong className="number">{price(product.priceCents)}</strong>
          <dl className="specs">
            {Object.entries(specs).map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <HelpButton item={{ id: product.id, name: product.name }} />
        </div>
      </div>
      {guides.length > 0 ? (
        <section>
          <h2>Guides for this product</h2>
          <GuideList guides={guides} heading="h3" />
        </section>
      ) : null}
    </>
  );
}

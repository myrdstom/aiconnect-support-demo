import { useState } from 'react';
import { Link } from 'react-router';
import { LoadState } from '../components/LoadState.tsx';
import { ProductPhoto } from '../components/ProductPhoto.tsx';
import { price } from '../lib/price.ts';
import { useBackend } from '../services/backend.ts';
import type { Product } from '../services/backend.ts';

const CATEGORIES = [
  ['', 'All'], ['headphones', 'Headphones'], ['earbuds', 'Earbuds'], ['portable-speakers', 'Portable speakers'],
  ['home-speakers', 'Home speakers'], ['microphones', 'Microphones'], ['accessories', 'Accessories'],
] as const;

function matches({ name, description }: Product, search: string): boolean {
  const text = `${name} ${description}`.toLowerCase();
  return search.toLowerCase().split(/\s+/).every((word) => text.includes(word));
}

function ProductGrid({ products }: { products: Product[] }) {
  if (products.length === 0) {
    return <p role="status">No product matches. Try another word or category.</p>;
  }
  return (
    <ul className="products">
      {products.map(({ id, name, priceCents }) => (
        <li key={id}>
          <Link to={`/products/${id}`} className="card">
            <ProductPhoto id={id} shown="card" />
            <strong>{name}</strong>
            <small>{price(priceCents)}</small>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function ProductsPage() {
  const { data, error } = useBackend<{ products: Product[] }>('/api/products');
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const shown = data?.products.filter((product) => (
    (category === '' || product.category === category) && matches(product, search)
  ));
  return (
    <>
      <title>Products | Kestrel Audio Support</title>
      <h1>Products</h1>
      <div className="filters">
        <input type="search" aria-label="Search products" placeholder="Search products" value={search}
          onChange={(event) => setSearch(event.target.value)} />
        <div role="group" aria-label="Category">
          {CATEGORIES.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={category === id} onClick={() => setCategory(id)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      {shown ? <ProductGrid products={shown} /> : <LoadState what="products" error={error} />}
    </>
  );
}

/** A product's photo. `name` is left out where the name already stands beside the photo. */
export function ProductPhoto({ id, name = '' }: { id: string; name?: string }) {
  return <img className="photo" src={`/products/${id}.webp`} alt={name} width={640} height={640} loading="lazy" />;
}

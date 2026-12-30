// How wide each place shows a photo, so that the browser picks the smallest file that looks sharp there.
const SIZES = { thumbnail: '56px', card: '200px', hero: '230px', page: '(max-width: 700px) 100vw, 480px' };

interface ProductPhotoProps {
  id: string;
  // Left out where the name already stands beside the photo.
  name?: string;
  shown: keyof typeof SIZES;
}

export function ProductPhoto({ id, name = '', shown }: ProductPhotoProps) {
  const file = `/photos/${id}`;
  return (
    <img className="photo" src={`${file}.webp`} alt={name} width={640} height={640} sizes={SIZES[shown]}
      srcSet={`${file}-160.webp 160w, ${file}-400.webp 400w, ${file}.webp 640w`}
      loading={shown === 'page' || shown === 'hero' ? 'eager' : 'lazy'} />
  );
}

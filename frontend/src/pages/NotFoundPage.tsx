import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <>
      <title>Page not found | Kestrel Audio Support</title>
      <h1>Page not found</h1>
      <p>Nothing exists at this address. <Link to="/">Go to support</Link></p>
    </>
  );
}

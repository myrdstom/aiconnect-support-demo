import { GuidePage } from './GuidePage.tsx';
import { SupportPage } from './SupportPage.tsx';

const GUIDE = /^\/guides\/([a-z0-9-]+)\/?$/;

export function App() {
  const slug = GUIDE.exec(window.location.pathname)?.[1];
  return slug ? <GuidePage slug={slug} /> : <SupportPage />;
}

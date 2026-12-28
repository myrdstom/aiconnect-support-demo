import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AiModuleHandle } from '@tensorpass/aiconnect-react';
import { NavLink, Route, Routes, useLocation } from 'react-router';
import { SupportChat } from './chat/SupportChat.tsx';
import { GuidePage } from './pages/GuidePage.tsx';
import { GuidesPage } from './pages/GuidesPage.tsx';
import { NotFoundPage } from './pages/NotFoundPage.tsx';
import { ProductPage } from './pages/ProductPage.tsx';
import { ProductsPage } from './pages/ProductsPage.tsx';
import { SupportPage } from './pages/SupportPage.tsx';
import { SupportContext } from './support.ts';

// Each address gets a page of its own, so nothing loaded for one product or guide shows on the next.
function Pages() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) {
      window.scrollTo(0, 0);
    }
  }, [pathname, hash]);
  return (
    <main key={pathname}>
      <Routes>
        <Route path="/" element={<SupportPage />} />
        <Route path="/products" element={<ProductsPage />} />
        <Route path="/products/:id" element={<ProductPage />} />
        <Route path="/guides" element={<GuidesPage />} />
        <Route path="/guides/:slug" element={<GuidePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </main>
  );
}

export function App() {
  const chat = useRef<AiModuleHandle>(null);
  const [casesVersion, setCasesVersion] = useState(0);
  const refreshCases = useCallback(() => setCasesVersion((version) => version + 1), []);
  const ask = useCallback((question: string) => chat.current?.ask(question), []);
  const support = useMemo(() => ({ ask, casesVersion }), [ask, casesVersion]);
  return (
    <SupportContext value={support}>
      <header>
        <nav aria-label="Main">
          <NavLink to="/" className="brand">Kestrel Audio</NavLink>
          <NavLink to="/" end>Support</NavLink>
          <NavLink to="/products">Products</NavLink>
          <NavLink to="/guides">Guides</NavLink>
        </nav>
      </header>
      <Pages />
      <footer>
        A demo for a fictional brand. Use the sample details only: nothing here is sold, shipped or sent.{' '}
        <a href="/products/credits.txt">Photo credits</a>
      </footer>
      <div className="assistant">
        <SupportChat ref={chat} onCaseChange={refreshCases} />
      </div>
    </SupportContext>
  );
}

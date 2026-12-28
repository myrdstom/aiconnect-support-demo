import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AiModuleHandle } from '@tensorpass/aiconnect-react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router';
import { SupportChat } from './chat/SupportChat.tsx';
import { DeveloperPage } from './devtools/DeveloperPage.tsx';
import type { ToolCallRecord } from './devtools/recordCall.ts';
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
        <Route path="/developer" element={<DeveloperPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </main>
  );
}

// A call is reported twice: its second report takes the place of the first.
function withCall(calls: ToolCallRecord[], call: ToolCallRecord): ToolCallRecord[] {
  return calls.some(({ id }) => id === call.id)
    ? calls.map((earlier) => earlier.id === call.id ? call : earlier)
    : [...calls, call];
}

export function App() {
  const chat = useRef<AiModuleHandle>(null);
  const [casesVersion, setCasesVersion] = useState(0);
  const [calls, setCalls] = useState<ToolCallRecord[]>([]);
  const events = useMemo(() => ({
    onCaseChange: () => setCasesVersion((version) => version + 1),
    onCall: (call: ToolCallRecord) => setCalls((earlier) => withCall(earlier, call)),
  }), []);
  const ask = useCallback((question: string) => chat.current?.ask(question), []);
  const support = useMemo(() => ({ ask, casesVersion, calls }), [ask, casesVersion, calls]);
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
        <a href="/products/credits.txt">Photo credits</a>{' '}
        <Link to="/developer">Developer view</Link>
      </footer>
      <div className="assistant">
        <SupportChat ref={chat} events={events} />
      </div>
    </SupportContext>
  );
}

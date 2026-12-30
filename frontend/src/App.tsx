import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AiModuleHandle } from '@tensorpass/aiconnect-react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router';
import { Mark } from './components/Mark.tsx';
import { DeveloperPage } from './features/developer/DeveloperPage.tsx';
import type { ToolCallRecord } from './features/developer/recordCall.ts';
import { SupportChat } from './features/support/chat/SupportChat.tsx';
import { HelpStep } from './features/support/HelpStep.tsx';
import { SignOut } from './features/support/SignOut.tsx';
import { SupportContext } from './features/support/support.ts';
import type { HelpItem } from './features/support/support.ts';
import { useAskOnceConnected } from './features/support/useAskOnceConnected.ts';
import { GuidePage } from './pages/GuidePage.tsx';
import { GuidesPage } from './pages/GuidesPage.tsx';
import { NotFoundPage } from './pages/NotFoundPage.tsx';
import { ProductPage } from './pages/ProductPage.tsx';
import { ProductsPage } from './pages/ProductsPage.tsx';
import { SupportPage } from './pages/SupportPage.tsx';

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
  // One of the two lies beside the page at a time: the step that asks what is wrong, or the chat.
  const [chatOpen, setChatOpen] = useState(false);
  const [helpItem, setHelpItem] = useState<HelpItem | null>(null);
  // One takes the place of the other, so it appears without moving.
  const [inPlace, setInPlace] = useState(false);
  const isBeside = chatOpen || helpItem !== null;
  const getHelp = useCallback((item: HelpItem) => {
    setInPlace(isBeside);
    setChatOpen(false);
    setHelpItem(item);
  }, [isBeside]);
  const closeHelp = useCallback(() => setHelpItem(null), []);
  const changeChat = useCallback((open: boolean) => {
    setInPlace(open && helpItem !== null);
    setChatOpen(open);
    setHelpItem(null);
  }, [helpItem]);
  const ask = useAskOnceConnected(useCallback((question: string) => chat.current?.ask(question), []));
  const support = useMemo(() => ({ getHelp, casesVersion, calls }), [getHelp, casesVersion, calls]);
  return (
    <SupportContext value={support}>
      <div className={isBeside ? 'page beside' : 'page'}>
        <header>
          <nav aria-label="Main">
            <NavLink to="/" className="brand"><Mark />Kestrel Audio</NavLink>
            <NavLink to="/" end>Support</NavLink>
            <NavLink to="/products">Products</NavLink>
            <NavLink to="/guides">Guides</NavLink>
            <SignOut />
          </nav>
        </header>
        <Pages />
        <footer>
          A demo for a fictional brand. Use the sample details only: nothing here is sold, shipped or sent.{' '}
          <a href="/photos/credits.txt">Photo credits</a>{' '}
          <Link to="/developer">Developer view</Link>
        </footer>
      </div>
      {helpItem ? (
        <HelpStep key={`${helpItem.id} ${helpItem.order?.number}`} item={helpItem} inPlace={inPlace} onAsk={ask}
          onClose={closeHelp} />
      ) : null}
      <div className="assistant">
        <SupportChat ref={chat} events={events} open={chatOpen} inPlace={inPlace} onOpenChange={changeChat} />
      </div>
    </SupportContext>
  );
}

import { useEffect, useRef, useState } from 'react';
import { useAiConnect } from '@tensorpass/aiconnect-react';

/** Signs the visitor out of their AI account on this site, or disconnects the wallet that answers it. */
export function SignOut() {
  const { client, state } = useAiConnect();
  const [outcome, setOutcome] = useState<'signedOut' | 'failed' | null>(null);
  const status = useRef<HTMLSpanElement>(null);
  const connected = state.status === 'connected';
  const signedOut = outcome === 'signedOut' && !connected;

  // The button leaves the page with the account, so the message that replaces it takes the focus.
  useEffect(() => {
    if (signedOut) {
      status.current?.focus();
    }
  }, [signedOut]);

  const signOut = async () => {
    setOutcome(null);
    try {
      await client.disconnect();
      setOutcome('signedOut');
    } catch {
      setOutcome('failed');
    }
  };
  const failed = outcome === 'failed' && connected;
  return (
    <div className="account">
      <span ref={status} role="status" tabIndex={-1}>
        {signedOut ? 'Signed out' : null}
        {failed ? 'Could not sign out. Try again.' : null}
      </span>
      {connected ? <button type="button" className="quiet" onClick={() => void signOut()}>Sign out</button> : null}
    </div>
  );
}

import { useCallback, useRef, useState } from 'react';
import type { AiModuleHandle } from '@tensorpass/aiconnect-react';
import { useBackend } from './backend.ts';
import type { SampleCustomer, SupportCase } from './backend.ts';
import { SupportChat } from './chat/SupportChat.tsx';
import { OrderItems } from './OrderItems.tsx';

function SampleCustomers({ onHelp }: { onHelp: (question: string) => void }) {
  const { data, failed } = useBackend<{ customers: SampleCustomer[] }>('/api/sample-customers');
  return (
    <section>
      <h2>Try it as a sample customer</h2>
      {failed ? <p role="alert">The sample customers could not be loaded. Is the backend running?</p> : null}
      {data?.customers.map(({ name, email, story, order }) => order && (
        <article key={email} className="card">
          <h3>{name}</h3>
          <p>{story}</p>
          <small>Order {order.number} · {email}</small>
          <OrderItems items={order.items} onHelp={(item) => onHelp(
            `I need help with my ${item.name}. My order number is ${order.number} and my email is ${email}.`)} />
        </article>
      ))}
    </section>
  );
}

function Cases({ version }: { version: number }) {
  const { data, failed } = useBackend<{ cases: SupportCase[] }>('/api/cases', version);
  return (
    <section>
      <h2>Your cases</h2>
      {failed ? <p role="alert">Your cases could not be loaded.</p> : null}
      {data?.cases.length === 0 ? <p>None yet. A replacement or ticket you approve appears here.</p> : null}
      {data?.cases.map(({ number, kind, orderNumber, productName, summary }) => (
        <article key={number} className="card case">
          <strong className="number">{number}</strong>
          <small>{kind === 'replacement' ? `Replacement for ${productName}` : 'Support ticket'}, order {orderNumber}</small>
          <p>{summary}</p>
        </article>
      ))}
    </section>
  );
}

export function SupportPage() {
  const chat = useRef<AiModuleHandle>(null);
  const [casesVersion, setCasesVersion] = useState(0);
  const refreshCases = useCallback(() => setCasesVersion((version) => version + 1), []);
  return (
    <>
      <header>
        <h1>Kestrel Audio Support</h1>
        <p>A fictional brand. The assistant runs on your own AI account, and nothing you order here is real.</p>
      </header>
      <main className="support">
        <div className="assistant">
          <SupportChat ref={chat} onCaseChange={refreshCases} />
          <Cases version={casesVersion} />
        </div>
        <SampleCustomers onHelp={(question) => chat.current?.ask(question)} />
      </main>
    </>
  );
}

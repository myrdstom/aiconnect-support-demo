import { LoadState } from '../components/LoadState.tsx';
import { ProductPhoto } from '../components/ProductPhoto.tsx';
import { OrderItems } from '../features/support/OrderItems.tsx';
import { useSupport } from '../features/support/support.ts';
import { useBackend } from '../services/backend.ts';
import type { SampleCustomer, SupportCase } from '../services/backend.ts';

function SampleCustomers() {
  const { data, error } = useBackend<{ customers: SampleCustomer[] }>('/api/sample-customers');
  return (
    <section id="sample-customers">
      <h2>Try it as a sample customer</h2>
      <p>Each one has a different problem. Get help asks what is wrong, then passes it on with their order details.</p>
      {data ? (
        <div className="customers">
          {data.customers.map(({ name, email, story, order }) => order && (
            <article key={email} className="card">
              <h3>{name}</h3>
              <p>{story}</p>
              <small>Order {order.number} for {email}</small>
              <OrderItems items={order.items} helpFor={{ number: order.number, email }} />
            </article>
          ))}
        </div>
      ) : <LoadState what="sample customers" error={error} />}
    </section>
  );
}

const caseTitle = (kind: SupportCase['kind'], productName: string | null) => (
  kind === 'replacement' ? `Replacement for ${productName}` : 'Support ticket'
);

function Cases() {
  const { casesVersion } = useSupport();
  const { data, error } = useBackend<{ cases: SupportCase[] }>('/api/cases', casesVersion);
  return (
    <section className="cases">
      <h2>Your cases</h2>
      {data ? null : <LoadState what="cases" error={error} />}
      {data?.cases.length === 0 ? <p>None yet. A replacement or ticket you approve appears here.</p> : null}
      {data?.cases.map(({ number, kind, orderNumber, productName, summary }) => (
        <article key={number} className="card case">
          <strong className="number">{number}</strong>
          <small>{caseTitle(kind, productName)}, order {orderNumber}</small>
          <p>{summary}</p>
        </article>
      ))}
    </section>
  );
}

export function SupportPage() {
  return (
    <>
      <title>Kestrel Audio Support</title>
      <div className="hero">
        <div className="lead">
          <h1>What can we help you fix?</h1>
          <p>
            The support assistant finds the order, looks through our guides and arranges a replacement or a ticket once
            you approve it. It answers with the AI account you choose.
          </p>
          <a className="button" href="#sample-customers">Choose a sample customer</a>
        </div>
        <div className="sound"><ProductPhoto id="kestrel-one" shown="hero" /></div>
      </div>
      <Cases />
      <SampleCustomers />
    </>
  );
}

// What the backend holds: the visitor's own cases and every sample order, to compare with what the assistant says.

import { useState } from 'react';
import { useBackend } from '../../services/backend.ts';
import type { SupportCase } from '../../services/backend.ts';
import { LoadState } from '../../components/LoadState.tsx';
import { useSupport } from '../support/support.ts';

interface OrdersPage {
  page: number;
  pages: number;
  total: number;
  orders: { number: string; customerName: string; purchasedOn: string; products: string[] }[];
}

function Table({ label, columns, rows }: { label: string; columns: string[]; rows: string[][] }) {
  return (
    <div className="table" role="region" aria-label={label} tabIndex={0}>
      <table>
        <thead><tr>{columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr></thead>
        <tbody>
          {rows.map((row) => <tr key={row[0]}>{row.map((cell, index) => <td key={index}>{cell}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  );
}

function Cases() {
  const { casesVersion } = useSupport();
  const { data, error } = useBackend<{ cases: SupportCase[] }>('/api/cases', casesVersion);
  if (!data) {
    return <LoadState what="cases" error={error} />;
  }
  return data.cases.length === 0 ? <p>You have no cases yet.</p> : (
    <Table label="Your cases" columns={['Case', 'Kind', 'Order', 'Product', 'Summary']}
      rows={data.cases.map((row) => [row.number, row.kind, row.orderNumber, row.productName ?? 'None', row.summary])} />
  );
}

function Orders() {
  const [page, setPage] = useState(1);
  const { data, error } = useBackend<OrdersPage>(`/api/orders?page=${page}`);
  if (!data) {
    return <LoadState what="orders" error={error} />;
  }
  return (
    <>
      <Table label="Orders" columns={['Order', 'Customer', 'Bought', 'Products']}
        rows={data.orders.map((row) => [row.number, row.customerName, row.purchasedOn, row.products.join(', ')])} />
      <div className="pager">
        <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
        <span>Page {data.page} of {data.pages}, {data.total} orders</span>
        <button type="button" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</button>
      </div>
    </>
  );
}

export function DataTables() {
  return (
    <>
      <section>
        <h2>Your cases</h2>
        <Cases />
      </section>
      <section>
        <h2>Orders</h2>
        <Orders />
      </section>
    </>
  );
}

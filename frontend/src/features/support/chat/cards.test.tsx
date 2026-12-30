import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { MAYA } from '../../../services/testBackend.ts';
import { ActionDetails } from './ActionDetails.tsx';
import { ToolCards } from './ToolCards.tsx';

afterEach(cleanup);
const call = (name: string, args = {}) => ({ id: name, name, arguments: args });

test('an order and a new case get cards', () => {
  render(<ToolCards tools={[
    { call: call('lookup_order'), result: JSON.stringify(MAYA.order) },
    { call: call('request_replacement'), result: JSON.stringify({ number: 'RPL-ABC234', kind: 'replacement',
      orderNumber: 'KA-1001', repeated: false }) },
  ]} />);
  expect(screen.getByText('Order KA-1001')).toBeDefined();
  expect(screen.getByText('RPL-ABC234')).toBeDefined();
});

test('a refused, declined or unfinished call gets no card', () => {
  const { container } = render(<ToolCards tools={[
    { call: call('request_replacement'), result: 'The warranty ended.' },
    { call: call('create_ticket'), result: null },
    { call: call('lookup_order'), result: '{"unexpected":true}' },
  ]} />);
  expect(container.textContent).toBe('');
});

test('the approval card says what will happen', () => {
  const request = call('request_replacement', {
    productId: 'kestrel-one', orderNumber: 'KA-1001', email: 'maya.chen@example.com', fault: 'It does not charge',
  });
  render(<ActionDetails itemName="Kestrel One" call={request} />);
  expect(screen.getByText('Request a replacement for one item of order KA-1001.')).toBeDefined();
  expect(screen.getByText('Kestrel One')).toBeDefined();
  expect(screen.getByText('It does not charge')).toBeDefined();
});

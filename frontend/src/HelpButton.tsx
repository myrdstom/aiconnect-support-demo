import { useSupport } from './support.ts';

/** Opens the assistant with a question about one item, and with the order it belongs to when there is one. */
export function HelpButton({ name, order }: { name: string; order?: { number: string; email: string } }) {
  const { ask } = useSupport();
  const details = order ? ` My order number is ${order.number} and my email is ${order.email}.` : '';
  return (
    <button type="button" className="button" aria-label={`Get help with ${name}`}
      onClick={() => ask(`I need help with my ${name}.${details}`)}>
      Get help
    </button>
  );
}

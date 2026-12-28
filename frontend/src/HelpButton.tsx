import { useSupport } from './support.ts';
import type { HelpItem } from './support.ts';

/** Asks what is wrong with one item, then opens the assistant with the answer. */
export function HelpButton({ item }: { item: HelpItem }) {
  const { getHelp } = useSupport();
  return (
    <button type="button" className="button" aria-label={`Get help with ${item.name}`} onClick={() => getHelp(item)}>
      Get help
    </button>
  );
}

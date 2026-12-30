import { useState } from 'react';
import type { Ref } from 'react';
import { AiChatPanel } from '@tensorpass/aiconnect-react';
import type { AiModuleHandle } from '@tensorpass/aiconnect-react';
import { useBackend } from '../../../services/backend.ts';
import type { Product } from '../../../services/backend.ts';
import { ActionDetails } from './ActionDetails.tsx';
import { APPROVAL, SUGGESTIONS, SYSTEM, TOOL_LABELS } from './assistant.ts';
import { SupportTools } from './supportTools.ts';
import type { ToolEvents } from './supportTools.ts';
import { ToolCards } from './ToolCards.tsx';

export interface SupportChatProps {
  ref?: Ref<AiModuleHandle>;
  // What the page does as tools run. The chat keeps the first set it is given.
  events: ToolEvents;
  open: boolean;
  // The chat takes the place of the step before it, so it appears without moving.
  inPlace: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SupportChat({ ref, events, open, inPlace, onOpenChange }: SupportChatProps) {
  const [tools] = useState(() => new SupportTools(events));
  const { data } = useBackend<{ products: Product[] }>('/api/products');
  const nameOf = (id: unknown) => data?.products.find((product) => product.id === id)?.name;
  return (
    <AiChatPanel ref={ref} className={inPlace ? 'support-panel in-place' : 'support-panel'} open={open}
      onOpenChange={onOpenChange} system={SYSTEM} tools={tools} toolLabels={TOOL_LABELS} approval={APPROVAL}
      title="Support assistant" launcherLabel="Ask the assistant" intro="What can we help you fix?"
      placeholder="Describe the problem" suggestions={SUGGESTIONS}
      approvalDetails={(call) => <ActionDetails call={call} itemName={nameOf(call.arguments.productId)} />}
      renderToolResults={(turn) => <ToolCards tools={turn.tools} />}
      footer="Demo data only. Do not enter real personal details." />
  );
}

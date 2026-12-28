import { useState } from 'react';
import type { Ref } from 'react';
import { AiChatInline } from '@tensorpass/aiconnect-react';
import type { AiModuleHandle } from '@tensorpass/aiconnect-react';
import { ActionDetails } from './ActionDetails.tsx';
import { APPROVAL, SUGGESTIONS, SYSTEM, TOOL_LABELS } from './assistant.ts';
import { SupportTools } from './supportTools.ts';
import { ToolCards } from './ToolCards.tsx';

export interface SupportChatProps {
  ref?: Ref<AiModuleHandle>;
  // Called when the assistant may have created a case. The chat keeps the first one it is given.
  onCaseChange: () => void;
}

export function SupportChat({ ref, onCaseChange }: SupportChatProps) {
  const [tools] = useState(() => new SupportTools(onCaseChange));
  return (
    <AiChatInline ref={ref} system={SYSTEM} tools={tools} title="Support assistant" intro="What can we help you fix?"
      placeholder="Describe the problem" suggestions={SUGGESTIONS} toolLabels={TOOL_LABELS} approval={APPROVAL}
      approvalDetails={(call) => <ActionDetails call={call} />}
      renderToolResults={(turn) => <ToolCards tools={turn.tools} />}
      footer="Demo data only. Do not enter real personal details." />
  );
}

import { useAiConnect } from '@tensorpass/aiconnect-react';
import { useSupport } from '../support/support.ts';
import { DataTables } from './DataTables.tsx';
import type { ToolCallRecord } from './recordCall.ts';

function statusOf({ status, milliseconds }: ToolCallRecord): string {
  if (status === 'running') {
    return 'Running';
  }
  return status === 'done' ? `Done in ${milliseconds} ms` : `Failed after ${milliseconds} ms`;
}

// Results are JSON, and refusals are plain text.
function pretty(output: string): string {
  try {
    return JSON.stringify(JSON.parse(output), null, 2);
  } catch {
    return output;
  }
}

function ToolCall({ call }: { call: ToolCallRecord }) {
  return (
    <li className={`card call ${call.status}`}>
      <div>
        <h3><code>{call.name}</code></h3>
        <small>{statusOf(call)}</small>
      </div>
      <pre tabIndex={0} aria-label="Input">{JSON.stringify(call.input, null, 2)}</pre>
      {call.output === undefined ? null : <pre tabIndex={0} aria-label="Result">{pretty(call.output)}</pre>}
    </li>
  );
}

function Connection() {
  const { state } = useAiConnect();
  const model = state.status === 'connected'
    ? [state.providerName, state.model].filter(Boolean).join(', ')
    : 'No AI account connected';
  return <p>Answering with: <strong>{model}</strong></p>;
}

export function DeveloperPage() {
  const { calls } = useSupport();
  return (
    <>
      <title>Developer view | Kestrel Audio Support</title>
      <div className="lead">
        <h1>Developer view</h1>
        <p>
          The visitor's AI decides which tools to call, and our server decides what they may do. Keep the assistant open
          beside this page to watch the calls arrive.
        </p>
        <Connection />
      </div>
      <section>
        <h2>Tool calls</h2>
        {calls.length === 0 ? <p>No tool calls yet. Ask the assistant about an order.</p> : null}
        <ol className="calls">{calls.map((call) => <ToolCall key={call.id} call={call} />)}</ol>
      </section>
      <DataTables />
    </>
  );
}

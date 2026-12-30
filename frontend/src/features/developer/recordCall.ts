// Records what happened in each tool call, for the developer view. A call the visitor declined never runs, so it
// leaves no record.

import { isToolError } from '@tensorpass/aiconnect';

export interface ToolCallRecord {
  id: string;
  name: string;
  input: unknown;
  status: 'running' | 'done' | 'failed';
  output?: string;
  milliseconds?: number;
}

export type ReportCall = (record: ToolCallRecord) => void;

const textOf = (result: unknown): string => typeof result === 'string' ? result : JSON.stringify(result);

/** Runs a call, and reports it as it starts and as it ends. */
export async function recordCall<T>(
  call: Pick<ToolCallRecord, 'name' | 'input'>, run: () => Promise<T>, report: ReportCall,
  now = () => performance.now(),
): Promise<T> {
  const started = { ...call, id: crypto.randomUUID() };
  const startedAt = now();
  const end = (status: 'done' | 'failed', output: string) => (
    report({ ...started, status, output, milliseconds: Math.round(now() - startedAt) })
  );
  report({ ...started, status: 'running' });
  try {
    const result = await run();
    const output = textOf(result);
    end(isToolError(output) ? 'failed' : 'done', output);
    return result;
  } catch (error) {
    end('failed', error instanceof Error ? error.message : String(error));
    throw error;
  }
}

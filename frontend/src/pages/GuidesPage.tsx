import { useBackend } from '../backend.ts';
import type { GuideSummary } from '../backend.ts';
import { GuideList } from '../GuideList.tsx';
import { LoadState } from '../LoadState.tsx';

export function GuidesPage() {
  const { data, error } = useBackend<{ guides: GuideSummary[] }>('/api/guides');
  return (
    <>
      <title>Help guides | Kestrel Audio Support</title>
      <h1>Help guides</h1>
      {data ? <GuideList guides={data.guides} heading="h2" /> : <LoadState what="guides" error={error} />}
    </>
  );
}

import { GuideList } from '../components/GuideList.tsx';
import { LoadState } from '../components/LoadState.tsx';
import { useBackend } from '../services/backend.ts';
import type { GuideSummary } from '../services/backend.ts';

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

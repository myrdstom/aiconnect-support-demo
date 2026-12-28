import { Link } from 'react-router';
import type { GuideSummary } from './backend.ts';

export function GuideList({ guides }: { guides: GuideSummary[] }) {
  return (
    <div className="guides">
      {guides.map(({ slug, title, summary }) => (
        <article key={slug} className="card">
          <h3><Link to={`/guides/${slug}`}>{title}</Link></h3>
          <p>{summary}</p>
        </article>
      ))}
    </div>
  );
}

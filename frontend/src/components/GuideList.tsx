import { Link } from 'react-router';
import type { GuideSummary } from '../services/backend.ts';

/** `heading` is the level that follows the heading above the list. */
export function GuideList({ guides, heading: Heading }: { guides: GuideSummary[]; heading: 'h2' | 'h3' }) {
  return (
    <div className="guides">
      {guides.map(({ slug, title, summary }) => (
        <article key={slug} className="card">
          <Heading><Link to={`/guides/${slug}`}>{title}</Link></Heading>
          <p>{summary}</p>
        </article>
      ))}
    </div>
  );
}

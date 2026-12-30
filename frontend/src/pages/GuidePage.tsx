import { useEffect } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { LoadState } from '../components/LoadState.tsx';
import { useBackend } from '../services/backend.ts';
import type { Guide } from '../services/backend.ts';
import { NotFoundPage } from './NotFoundPage.tsx';

const STEP = /^\d+\.\s+/;

// The guides use two kinds of block: numbered steps, one a line, and paragraphs that may be wrapped.
function Block({ text }: { text: string }) {
  if (!STEP.test(text)) {
    return <p>{text.replaceAll('\n', ' ')}</p>;
  }
  return <ol>{text.split('\n').map((step) => <li key={step}>{step.replace(STEP, '')}</li>)}</ol>;
}

export function GuidePage() {
  const { slug = '' } = useParams();
  const { hash } = useLocation();
  const { data, error } = useBackend<{ guide: Guide }>(`/api/guides/${slug}`);

  // The section a link names is not on the page until the guide has loaded.
  useEffect(() => {
    if (data && hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView();
    }
  }, [data, hash]);

  if (error === 'missing') {
    return <NotFoundPage />;
  }
  if (!data) {
    return <LoadState what="guide" error={error} />;
  }
  const { title, summary, sections } = data.guide;
  return (
    <article className="guide">
      <title>{`${title} | Kestrel Audio Support`}</title>
      <Link to="/guides">All guides</Link>
      <h1>{title}</h1>
      <p>{summary}</p>
      {sections.map(({ anchor, heading, body }) => (
        <section key={anchor} id={anchor}>
          <h2>{heading}</h2>
          {body.split(/\n{2,}/).map((text) => <Block key={text} text={text} />)}
        </section>
      ))}
    </article>
  );
}

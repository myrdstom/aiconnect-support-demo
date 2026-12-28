import { useEffect } from 'react';
import { useBackend } from './backend.ts';
import type { Guide } from './backend.ts';

const STEP = /^\d+\.\s+/;

// The guides use two kinds of block: numbered steps, one a line, and paragraphs that may be wrapped.
function Block({ text }: { text: string }) {
  if (!STEP.test(text)) {
    return <p>{text.replaceAll('\n', ' ')}</p>;
  }
  return <ol>{text.split('\n').map((step) => <li key={step}>{step.replace(STEP, '')}</li>)}</ol>;
}

export function GuidePage({ slug }: { slug: string }) {
  const { data, failed } = useBackend<{ guide: Guide }>(`/api/guides/${slug}`);

  // The section a link names is not on the page until the guide has loaded.
  useEffect(() => {
    if (data) {
      document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
    }
  }, [data]);

  return (
    <main className="guide">
      <a href="/">Back to support</a>
      {failed ? <p role="alert">This guide could not be loaded.</p> : null}
      {data ? (
        <>
          <h1>{data.guide.title}</h1>
          <p>{data.guide.summary}</p>
          {data.guide.sections.map(({ anchor, heading, body }) => (
            <section key={anchor} id={anchor}>
              <h2>{heading}</h2>
              {body.split(/\n{2,}/).map((text) => <Block key={text} text={text} />)}
            </section>
          ))}
        </>
      ) : null}
    </main>
  );
}

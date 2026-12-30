import type { LoadError } from '../services/backend.ts';

/** What stands in for content while it loads, or when it could not be loaded. */
export function LoadState({ what, error }: { what: string; error?: LoadError }) {
  return error
    ? <p role="alert">The {what} could not be loaded. Reload the page to try again.</p>
    : <p role="status">Loading the {what}…</p>;
}

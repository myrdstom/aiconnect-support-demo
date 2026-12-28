// The help guides, read from the Markdown files in content/. Each file opens with its title, summary and products,
// and its `##` headings split it into the sections that search finds and pages link to.

import { readdirSync, readFileSync } from 'node:fs';

export interface GuideSection {
  anchor: string;
  heading: string;
  body: string;
}

export interface Guide {
  slug: string;
  title: string;
  summary: string;
  productIds: string[];
  sections: GuideSection[];
}

const CONTENT = new URL('./content/', import.meta.url);
const FRONT_MATTER = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/;

function anchorOf(heading: string): string {
  return heading.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function readSection(source: string): GuideSection {
  const [heading = '', ...lines] = source.split('\n');
  return { anchor: anchorOf(heading), heading: heading.trim(), body: lines.join('\n').trim() };
}

export function parseGuide(slug: string, source: string): Guide {
  const [, details = '', body = ''] = FRONT_MATTER.exec(source) ?? [];
  const detail = (name: string): string => {
    const value = details.split('\n').find((line) => line.startsWith(`${name}: `))?.slice(name.length + 2).trim();
    if (!value) {
      throw new Error(`Guide "${slug}" has no ${name}`);
    }
    return value;
  };
  const guide = {
    slug,
    title: detail('title'),
    summary: detail('summary'),
    productIds: detail('products').split(',').map((id) => id.trim()),
    sections: body.split(/^## /m).slice(1).map(readSection),
  };
  if (guide.sections.length === 0) {
    throw new Error(`Guide "${slug}" has no sections`);
  }
  return guide;
}

export function loadGuides(): Guide[] {
  return readdirSync(CONTENT).filter((file) => file.endsWith('.md')).sort()
    .map((file) => parseGuide(file.replace(/\.md$/, ''), readFileSync(new URL(file, CONTENT), 'utf8')));
}

// Finds the guide sections that answer a customer's question, ranked with BM25: a section scores higher when it holds
// more of the question's words, and when those words are rare across the guides. Words in a heading or the guide's
// title count for more than words in the text.

import type { Guide, GuideSection } from './guides.ts';
import { wordsOf } from './words.ts';

export interface GuideMatch {
  guide: Guide;
  section: GuideSection;
  score: number;
}

export type GuideSearch = (question: string, options?: { productId?: string }) => GuideMatch[];

const MAX_RESULTS = 3;
const HEADING_WEIGHT = 3;
const TITLE_WEIGHT = 2;
// The usual BM25 settings: how soon repeats of a word stop counting, and how much long sections are held back.
const K1 = 1.2;
const B = 0.75;
// A section must hold this share of the question's words, and two of them where the question has two, so a passing
// mention is not taken for an answer.
const MIN_SHARE = 0.34;
const MIN_WORDS = 2;

interface IndexedSection {
  guide: Guide;
  section: GuideSection;
  counts: Map<string, number>;
  length: number;
}

function repeated(text: string, times: number): string[] {
  return Array.from({ length: times }, () => wordsOf(text)).flat();
}

function indexSection(guide: Guide, section: GuideSection): IndexedSection {
  const words = [
    ...wordsOf(section.body), ...wordsOf(guide.summary),
    ...repeated(section.heading, HEADING_WEIGHT), ...repeated(guide.title, TITLE_WEIGHT),
  ];
  const counts = new Map<string, number>();
  for (const word of words) {
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  return { guide, section, counts, length: words.length };
}

export function createGuideSearch(guides: Guide[]): GuideSearch {
  const index = guides.flatMap((guide) => guide.sections.map((section) => indexSection(guide, section)));
  const averageLength = index.reduce((sum, { length }) => sum + length, 0) / index.length;
  const rarity = (word: string): number => {
    const holding = index.filter(({ counts }) => counts.has(word)).length;
    return Math.log(1 + (index.length - holding + 0.5) / (holding + 0.5));
  };
  const scoreOf = ({ counts, length }: IndexedSection, words: string[]): number => {
    const held = words.filter((word) => counts.has(word));
    const needed = Math.max(1, Math.min(MIN_WORDS, words.length), words.length * MIN_SHARE);
    if (held.length < needed) {
      return 0;
    }
    return held.reduce((sum, word) => {
      const count = counts.get(word)!;
      return sum + rarity(word) * (count * (K1 + 1)) / (count + K1 * (1 - B + B * length / averageLength));
    }, 0);
  };
  return (question, { productId } = {}) => {
    const words = [...new Set(wordsOf(question))];
    return index
      .filter(({ guide }) => !productId || guide.productIds.includes(productId))
      .map((entry) => ({ guide: entry.guide, section: entry.section, score: scoreOf(entry, words) }))
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_RESULTS);
  };
}

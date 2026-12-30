import { expect, test } from 'vitest';
import { PRODUCTS } from '../db/seed/products.ts';
import { loadGuides } from './guides.ts';
import { createGuideSearch } from './search.ts';

const guides = loadGuides();
const search = createGuideSearch(guides);

// What customers write, with the section that should help them.
const QUESTIONS: [string, string][] = [
  ['my headphones won\'t charge', 'charging#it-will-not-charge-or-turn-on'],
  ['battery dies after an hour', 'battery-life#the-battery-runs-out-quickly'],
  ['earbuds case light does not come on', 'charging#the-earbud-case-does-not-charge'],
  ['can\'t find the speaker in my bluetooth list', 'bluetooth-pairing#it-does-not-appear-in-the-bluetooth-list'],
  ['how do I pair with a new phone', 'bluetooth-pairing#pair-with-a-new-device'],
  ['bluetooth keeps cutting out', 'connection-drops#the-sound-cuts-out'],
  ['sound only comes out of the left ear', 'sound-in-one-ear#check-the-balance-setting'],
  ['one earbud is silent', 'sound-in-one-ear#one-earbud-is-silent'],
  ['people can\'t hear me on calls', 'microphone-too-quiet#people-cannot-hear-you-on-calls'],
  ['my recording is too quiet', 'microphone-too-quiet#the-recording-is-too-quiet'],
  ['the microphone hums and buzzes', 'noise-and-distortion#a-hum-or-buzz'],
  ['speaker crackles when loud', 'noise-and-distortion#crackling-at-high-volume'],
  ['noise cancelling stopped working', 'noise-cancelling#noise-cancelling-seems-weak'],
  ['dropped my earbuds in water', 'water-and-cleaning#if-it-got-wet'],
  ['how do I clean the ear tips', 'water-and-cleaning#clean-earbuds-and-tips'],
  ['ear pads are worn out', 'replacing-parts#replace-ear-cushions'],
  ['kitchen speaker won\'t join the wifi', 'wifi-setup#it-will-not-join-the-network'],
  ['headphones are frozen and buttons do nothing', 'reset#reset-headphones-and-earbuds'],
  ['factory reset my speaker', 'reset#reset-a-speaker'],
  ['is my broken cable covered by warranty', 'warranty#what-the-warranty-covers'],
];

// Questions written after the search was built, with the guide that should help.
const LATER_QUESTIONS: [string, string][] = [
  ['speaker does not power on when connected to charger', 'charging'],
  ['takes forever to charge', 'charging'],
  ['laptop does not see my headphones over bluetooth', 'bluetooth-pairing'],
  ['use headphones with phone and laptop at the same time', 'bluetooth-pairing'],
  ['audio lags behind video', 'connection-drops'],
  ['music stutters when I walk away from my phone', 'connection-drops'],
  ['right side has no sound', 'sound-in-one-ear'],
  ['usb microphone not detected by computer', 'microphone-too-quiet'],
  ['friends say my voice is very low', 'microphone-too-quiet'],
  ['hissing sound from speakers', 'noise-and-distortion'],
  ['I can still hear the plane engine with noise cancelling on', 'noise-cancelling'],
  ['can I shower with the mini speaker', 'water-and-cleaning'],
  ['how to clean headphones', 'water-and-cleaning'],
  ['which case fits kestrel one', 'replacing-parts'],
  ['new cable for studio headphones', 'replacing-parts'],
  ['how long is the warranty on earbuds', 'warranty'],
  ['headphones crash and will not respond', 'reset'],
  ['battery capacity after two years', 'battery-life'],
];

// A battery with no charge left, in the few words a customer or their AI may use.
const EMPTY_BATTERY = [
  'battery dead', 'dead battery', 'my headphones are dead', 'the battery is flat', 'battery empty', 'completely dead',
];

test('there are 13 guides, and each link and product they name is real', () => {
  expect(guides).toHaveLength(13);
  const anchors = guides.flatMap(({ slug, sections }) => sections.map(({ anchor }) => `${slug}#${anchor}`));
  expect(new Set(anchors).size).toBe(anchors.length);
  expect(QUESTIONS.filter(([, expected]) => !anchors.includes(expected))).toEqual([]);
  const products = new Set(PRODUCTS.map(({ id }) => id));
  expect(guides.flatMap(({ productIds }) => productIds).filter((id) => !products.has(id))).toEqual([]);
});

test('every product has at least one guide besides the warranty', () => {
  const covered = new Set(guides.filter(({ slug }) => slug !== 'warranty').flatMap(({ productIds }) => productIds));
  expect(PRODUCTS.filter(({ id }) => !covered.has(id)).map(({ id }) => id)).toEqual([]);
});

test('the right section is in the first three results for at least 90% of the questions', () => {
  const missed = QUESTIONS.filter(([question, expected]) => (
    !search(question).some(({ guide, section }) => `${guide.slug}#${section.anchor}` === expected)));
  expect(missed.length / QUESTIONS.length, JSON.stringify(missed)).toBeLessThanOrEqual(0.1);
});

test('the right guide is found for at least 90% of the questions written later', () => {
  const missed = LATER_QUESTIONS.filter(([question, expected]) => (
    !search(question).some(({ guide }) => guide.slug === expected)));
  expect(missed.length / LATER_QUESTIONS.length, JSON.stringify(missed)).toBeLessThanOrEqual(0.1);
});

test.each(EMPTY_BATTERY)('an empty battery leads to the charging guide first: %s', (question) => {
  expect(search(question, { productId: 'kestrel-one' })[0]?.guide.slug).toBe('charging');
});

test.each([
  'what is the capital of France', 'refund my flight ticket', 'best pizza near me', 'write me a python script',
  'what is your phone number', 'how do I cancel my subscription', 'book a table for two', '', '???',
])(
  'a question the guides do not cover finds nothing: %s', (question) => {
    expect(search(question)).toEqual([]);
  });

test('naming a product leaves out the guides that are not about it', () => {
  const results = search('it will not turn on or charge', { productId: 'kestrel-buds' });
  expect(results.length).toBeGreaterThan(0);
  expect(results.every(({ guide }) => guide.productIds.includes('kestrel-buds'))).toBe(true);
});

test('at most three sections are returned', () => {
  expect(search('sound speaker headphones bluetooth charge reset').length).toBeLessThanOrEqual(3);
});

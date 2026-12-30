// Turns text into the words search compares: lower case, without common words, cut to a rough stem, and with the
// words customers use brought to the ones the guides use.

const COMMON = new Set(`a about after all also am an and any are as at be been but by can cannot could did do does doing
down for from get gets got had has have he how i if in into is it its just me my no not of off on or our out please
she so some than that the their them then there they this to too up us was we were what when where which who why will
with won would you your im ive dont doesnt isnt wont cant didnt still keep really very covers`.split(/\s+/));

// From a customer's word to the guides' word. Both are cut to their stems below, as the text's own words are.
const SAME_MEANING: Record<string, string> = {
  pad: 'cushion', mic: 'microphone', earphone: 'earbud', bud: 'earbud', headset: 'headphone', buzz: 'hum',
  crackl: 'crackle', dead: 'empty', flat: 'empty', frozen: 'freeze', stuck: 'freeze', anc: 'cancel',
  water: 'wet', rain: 'wet', sweat: 'wet', spill: 'wet', drain: 'run', die: 'run', last: 'run', cut: 'drop',
  stutter: 'drop', disconnect: 'drop', guarantee: 'warranty', broken: 'fault', faulty: 'fault', replac: 'replace',
  router: 'wifi', network: 'wifi', record: 'recording', join: 'connect',
  charger: 'charge', forever: 'slow', slowly: 'slow', shower: 'wet', swim: 'wet', pool: 'wet', damp: 'wet',
  crash: 'freeze', respond: 'freeze', unresponsive: 'freeze', voice: 'hear', low: 'quiet', faint: 'quiet',
  start: 'power', delay: 'lag', behind: 'lag', wash: 'clean', wipe: 'clean', dirty: 'clean',
};

function stem(word: string): string {
  const cut = word.length > 4 ? word.replace(/(?:ing|ed|es|s)$/, '') : word.replace(/(?<=[a-z]{3})s$/, '');
  const single = cut.length < word.length ? cut.replace(/([^aeiou])\1$/, '$1') : cut;
  return single.length > 4 ? single.replace(/e$/, '') : single;
}

const MEANINGS = new Map(Object.entries(SAME_MEANING).map(([from, to]) => [stem(from), stem(to)]));

export function wordsOf(text: string): string[] {
  return (text.toLowerCase().replace(/['’]/g, '').replace(/wi-fi/g, 'wifi').match(/[a-z0-9]+/g) ?? [])
    .filter((word) => word.length > 1 && !COMMON.has(word))
    .map(stem)
    .map((word) => MEANINGS.get(word) ?? word);
}

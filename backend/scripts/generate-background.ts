import { writeFileSync } from 'node:fs';
import { generateBackground } from '../src/db/seed/generateBackground.ts';

const file = new URL('../src/db/seed/background.json', import.meta.url);
writeFileSync(file, `${JSON.stringify(generateBackground(), null, 2)}\n`);

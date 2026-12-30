// Zod checks whether it may use `eval` as soon as a schema is made. The site's security policy refuses that and reports
// it as an error, so the check is turned off. Schemas are made while modules load: main.tsx imports this one first.

import { config } from 'zod';

config({ jitless: true });

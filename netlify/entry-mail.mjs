// Netlify reads the settings below without running the file, so they stay in plain sight here. The code is in mail.ts.
import { daily } from './lib/data.mjs';
export default async () => { await daily(); };
// Every hour from 8 to 11 in the morning in Washington in winter, 9 to 12 in summer. The later runs only finish what the first could not.
export const config = { schedule: '0 16-19 * * *' };

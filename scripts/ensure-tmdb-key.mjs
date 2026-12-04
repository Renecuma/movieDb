// Creates src/environments/tmdb-key.ts from the committed template when it does not exist yet,
// so a fresh clone builds without the (gitignored) key file.
import { copyFileSync, existsSync } from 'node:fs';

const target = 'src/environments/tmdb-key.ts';
const template = 'src/environments/tmdb-key.example.ts';

if (!existsSync(target)) {
  copyFileSync(template, target);
  console.log(`Created ${target} - paste your TMDB API key into it.`);
}

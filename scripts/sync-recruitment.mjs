// Copies the form options from src/data/recruitment.json into the Edge
// Function, so the server validates against exactly what the form shows.
import { readFileSync, writeFileSync } from 'node:fs';
const r = JSON.parse(readFileSync('src/data/recruitment.json', 'utf8'));
const pick = ({ jobTitles, experienceLevels, categories, workPreferences, availability, cvMaxMB }) =>
  ({ jobTitles, experienceLevels, categories, workPreferences, availability, cvMaxMB });
writeFileSync('supabase/functions/_shared/options.json', JSON.stringify(pick(r), null, 2) + '\n');
console.log('recruitment options synced');

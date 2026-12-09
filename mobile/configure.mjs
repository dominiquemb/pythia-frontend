import { readFileSync, writeFileSync } from 'node:fs';

const source = process.argv[2];
if (!source) throw new Error('Pass the path to the Pythia web .env file.');
const env = readFileSync(source, 'utf8');
const names = {
  VITE_SUPABASE_URL: 'EXPO_PUBLIC_SUPABASE_URL',
  VITE_SUPABASE_ANON_KEY: 'EXPO_PUBLIC_SUPABASE_ANON_KEY',
  VITE_API_URI: 'EXPO_PUBLIC_API_URL',
};
const settings = Object.entries(names).map(([oldName, newName]) => {
  const match = env.match(new RegExp('^\\s*' + oldName + '\\s*=\\s*(.+)$', 'm'));
  if (!match) throw new Error('Missing ' + oldName);
  return newName + '=' + match[1].trim();
});
const key = settings[1].slice(settings[1].indexOf('=') + 1).replace(/^['"]|['"]$/g, '');
if (!key.startsWith('sb_publishable_')) {
  const payload = JSON.parse(Buffer.from(key.split('.')[1] || '', 'base64url').toString());
  if (payload.role !== 'anon') throw new Error('The mobile app requires a public Supabase key.');
}
writeFileSync(new URL('.env.local', import.meta.url), settings.join('\n') + '\n', {
  flag: 'wx',
  mode: 0o600,
});

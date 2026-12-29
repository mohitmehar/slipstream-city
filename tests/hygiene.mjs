// Fails the build if something that should never be committed shows up in the tracked text files.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const files = execFileSync('git', ['ls-files'], { encoding: 'utf8' }).split('\n')
  .filter((f) => /\.(html|js|mjs|py|md|yml|yaml|json)$/.test(f) && !f.startsWith('tests/hygiene'));
const rules = [
  [/AKIA[0-9A-Z]{16}/, 'AWS access key'],
  [/gh[pousr]_[A-Za-z0-9]{30,}/, 'GitHub token'],
  [/sk-[A-Za-z0-9_-]{24,}/, 'API secret key'],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'private key'],
  [/\/home\/[a-z]+\/|\/Users\/[A-Za-z]+\/|C:\\Users\\/, 'absolute local path'],
];
let bad = 0;
for (const f of files) {
  const text = readFileSync(f, 'utf8');
  for (const [re, name] of rules) if (re.test(text)) { console.error(`${f}: looks like it contains a ${name}`); bad++; }
}
if (bad) process.exit(1);
console.log(`Hygiene OK: ${files.length} files scanned`);

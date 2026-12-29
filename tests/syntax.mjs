// Pulls every inline <script> out of index.html and asks Node to parse it.
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const blocks = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
if (!blocks.length) { console.error('No inline script found in index.html'); process.exit(1); }
const dir = mkdtempSync(join(tmpdir(), 'syntax-'));
blocks.forEach((code, i) => {
  const file = join(dir, `block${i}.js`);
  writeFileSync(file, code);
  execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
});
console.log(`Syntax OK: ${blocks.length} script block(s)`);

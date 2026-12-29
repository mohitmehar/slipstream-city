// Loads the game in a headless browser, starts a run, sends some input and fails on any page error.
// The three.js files are served from node_modules so the test does not depend on a CDN being up.
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const three = process.env.THREE_DIR || join(root, 'node_modules', 'three');
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.route('**/three.min.js', (r) => r.fulfill({ path: join(three, 'build', 'three.min.js'), contentType: 'application/javascript' }));
await page.route('**/three@0.128.0/**', (r) => r.fulfill({ path: join(three, r.request().url().split('three@0.128.0/')[1]), contentType: 'application/javascript' }));
await page.route('**/fonts.googleapis.com/**', (r) => r.abort());
await page.route('**/fonts.gstatic.com/**', (r) => r.abort());
await page.goto('file://' + join(root, 'index.html'));
await page.waitForTimeout(4000);

const fail = async (msg) => { console.error('SMOKE FAILED: ' + msg); if (errors.length) console.error(errors.join('\n')); await browser.close(); process.exit(1); };
if (await page.locator('#errPanel.on').count()) await fail('the "cannot draw 3D" panel is showing');
if (!(await page.locator('canvas#game').count())) await fail('no game canvas');
if (!(await page.locator('#startPanel.on').count())) await fail('the start panel is not showing');

await page.click('#btnStart');
await page.waitForTimeout(1500);
for (const k of ['ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowLeft']) { await page.keyboard.press(k); await page.waitForTimeout(700); }
await page.waitForTimeout(3000);
const dist = parseInt(await page.locator('#dist').evaluate((e) => e.firstChild.nodeValue), 10);
const over = await page.locator('#overPanel.on').count();
if (!(dist > 0) && !over) await fail('the distance counter never moved (got ' + dist + ')');
await page.keyboard.press('KeyG'); await page.keyboard.press('KeyP'); await page.waitForTimeout(500);
if (errors.length) await fail('page errors');
console.log('Smoke OK: Slipstream City loads, starts and runs with no page errors');
await browser.close();

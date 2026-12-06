const { chromium } = require('../node_modules/playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

// Run after npm run build and npm run preview -- --port 4173.
async function run() {
  const browser = await chromium.launch({ headless: true,
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--ignore-gpu-blocklist'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    // Allow an alternate local port when the default preview port is reserved.
    await page.goto(process.env.PRODUCTION_URL || 'http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => !document.querySelector('button[aria-label="跟随角色"]').disabled);
    assert.equal(await page.locator('.station-hotspot').count(), 3);
    await page.getByRole('button', { name: '前往游戏机', exact: true }).click();
    await page.getByText('已到达游戏机前方', { exact: true }).waitFor({ timeout: 15000 });
    await page.getByRole('button', { name: '打个招呼', exact: true }).click();
    await page.getByText('你好呀，欢迎来到花间站台', { exact: true }).waitFor();
    const result = { ready: true, productionDebugHidden: await page.evaluate(() => !window.__stationDebug), approachWorks: true, greetingWorks: true, errors };
    assert.equal(result.productionDebugHidden, true);
    assert.deepEqual(errors, []);
    fs.writeFileSync(path.resolve(__dirname, '../../output/character-natural-walk-20261130/production-smoke.json'), JSON.stringify(result, null, 2));
    console.log(result);
  } finally { await browser.close(); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });

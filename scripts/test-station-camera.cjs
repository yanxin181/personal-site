const { chromium } = require('../node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const output = path.resolve(__dirname, '../../output/default-view-20261203-v2');
fs.mkdirSync(output, { recursive: true });

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--ignore-gpu-blocklist', '--mute-audio'] });
  const report = { tests: [], errors: [] };
  try {
    const page = await browser.newPage({ viewport: { width: 2002, height: 994 }, deviceScaleFactor: 1.25 });
    page.on('pageerror', error => report.errors.push(error.message));
    await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__stationDebug);
    const projected = () => page.evaluate(() => window.__stationDebug.interactions().map(point => window.__stationDebug.project(point.destination)));
    const initial = await projected();
    // The supplied screenshot is approximately a 2002×994 CSS viewport at
    // 125% pixel scale. Compare actual ring centers, including their height.
    const reference = [[889.5, 884], [1403.5, 922], [1547, 946.5]];
    const markers = await page.evaluate(() => window.__stationDebug.interactions().map(point => {
      const p = [...point.destination]; p[1] += .04;
      const screen = window.__stationDebug.project(p); return [screen.x * 1.25, screen.y * 1.25];
    }));
    const errors = markers.map((point, i) => Math.hypot(point[0] - reference[i][0], point[1] - reference[i][1]));
    assert(errors.every(error => error < 3), 'opening framing must match the supplied reference landmarks');
    report.tests.push({ name: 'opening angle, framing and scale match the reference ground rings', pass: true, markers, reference, errors });
    await page.screenshot({ path: path.join(output, 'overview.png') });
    async function restore(label) {
      await page.getByRole('button', { name: '返回全景', exact: true }).click();
      // Compare real projected landmarks after interaction, rather than just
      // checking camera constants. A zoom-only reset used to stop too early.
      await page.waitForFunction(expected => {
        const debug = window.__stationDebug;
        return !debug.snapshot().following && debug.interactions().every((point, i) => {
          const actual = debug.project(point.destination);
          return Math.hypot(actual.x - expected[i].x, actual.y - expected[i].y) < .65;
        });
      }, initial);
      report.tests.push({ name: label, pass: true });
    }
    await page.mouse.move(800, 300); await page.mouse.wheel(0, -260); await page.waitForTimeout(250);
    assert(Math.hypot((await projected())[0].x - initial[0].x, (await projected())[0].y - initial[0].y) > 3);
    await restore('wheel zoom resets to the initial framing');

    await page.mouse.move(800, 300); await page.mouse.down(); await page.mouse.move(940, 360, { steps: 12 }); await page.mouse.up();
    await page.waitForTimeout(350);
    assert(Math.hypot((await projected())[0].x - initial[0].x, (await projected())[0].y - initial[0].y) > 3);
    await restore('orbit drag resets angle and center as well as scale');

    await page.getByRole('button', { name: '跟随角色', exact: true }).click(); await page.waitForTimeout(1800);
    assert(await page.evaluate(() => window.__stationDebug.snapshot().following));
    await restore('character follow returns to the same default composition');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(200);
    const mobile = await projected();
    assert(mobile.every(point => point.x > 0 && point.x < 390 && point.y > 0 && point.y < 844));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await page.screenshot({ path: path.join(output, 'mobile.png') });
    await page.setViewportSize({ width: 2002, height: 994 });
    await page.waitForFunction(expected => window.__stationDebug.interactions().every((point, i) => {
      const actual = window.__stationDebug.project(point.destination);
      return Math.hypot(actual.x - expected[i].x, actual.y - expected[i].y) < .65;
    }), initial);
    report.tests.push({ name: 'narrow framing stays usable and desktop framing returns after resize', pass: true, mobile });
    assert.deepEqual(report.errors, []);
  } catch (error) { report.failure = error.stack; process.exitCode = 1; }
  finally {
    fs.writeFileSync(path.join(output, 'camera-test-report.json'), JSON.stringify(report, null, 2));
    await browser.close(); console.log(JSON.stringify(report, null, 2));
  }
})();

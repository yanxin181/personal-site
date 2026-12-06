const { chromium } = require('../node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const trial = 'https://magic-castle-h5.yanxin1813.workers.dev/';
const output = path.resolve(__dirname, '../../output/arcade-launch-20261204');
fs.mkdirSync(output, { recursive: true });

async function run() {
  const browser = await chromium.launch({ headless: true,
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--mute-audio', '--ignore-gpu-blocklist'] });
  const report = { tests: [], errors: [] };
  try {
    async function setup(mobile = false) {
      const page = await browser.newPage({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 960 } });
      const launches = [];
      const departures = [];
      // Capture before navigation starts: evaluating the old document inside a
      // navigation route would wait for the very response that route must send.
      await page.exposeFunction('__recordDeparture', state => departures.push(state));
      await page.addInitScript(() => window.addEventListener('beforeunload', () => {
        if (window.__stationDebug) window.__recordDeparture(window.__stationDebug.snapshot());
      }));
      page.on('pageerror', error => report.errors.push(error.message));
      // Intercept only the destination: exercise real browser navigation without
      // relying on the external game's uptime or starting a second audio track.
      await page.route(trial, async route => {
        launches.push({ url: route.request().url(), state: departures.at(-1) });
        await route.fulfill({ contentType: 'text/html', body: '<title>Trial navigation verified</title><p>Trial destination</p>' });
      });
      await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
      await page.waitForFunction(() => window.__stationDebug);
      const points = await page.evaluate(() => window.__stationDebug.interactions());
      return { page, launches, points };
    }
    function verifyArrival(launch, point) {
      assert.equal(launch.url, trial);
      assert.equal(launch.state.state, 'idle');
      assert.equal(launch.state.interaction, 'arcade');
      assert.equal(launch.state.path.length, 0);
      assert(Math.hypot(launch.state.position[0] - point.destination[0], launch.state.position[2] - point.destination[2]) < .03);
      assert(launch.state.forward[0] * -point.front[0] + launch.state.forward[2] * -point.front[2] > .999);
    }
    {
      const { page, launches, points } = await setup();
      const screen = await page.evaluate(p => window.__stationDebug.project(p), points[0].surfaceCenter);
      await page.mouse.click(screen.x, screen.y);
      await page.waitForFunction(() => window.__stationDebug.snapshot().interaction === 'arcade');
      assert.equal(launches.length, 0, 'click must begin walking without immediately leaving');
      await page.waitForURL(trial, { timeout: 30000 });
      await page.waitForLoadState('domcontentloaded');
      assert.equal(launches.length, 1); verifyArrival(launches[0], points[0]);
      report.tests.push({ name: 'real arcade click walks, faces screen, then navigates exactly once', pass: true, arrival: launches[0].state });
      await page.close();
    }
    {
      const { page, launches, points } = await setup();
      for (const cancel of ['greeting', 'other-prop', 'ground']) {
        await page.getByRole('button', { name: '前往游戏机', exact: true }).click();
        await page.waitForFunction(() => window.__stationDebug.snapshot().speed > .05);
        if (cancel === 'greeting') await page.getByRole('button', { name: '打个招呼', exact: true }).click();
        else if (cancel === 'other-prop') await page.getByRole('button', { name: '前往信息牌', exact: true }).click();
        else {
          await page.evaluate(() => window.__stationDebug.camera('top'));
          const p = await page.evaluate(() => window.__stationDebug.project([2.1, .22255, 2.5]));
          await page.mouse.click(p.x, p.y);
        }
        await page.waitForFunction(() => {
          const s = window.__stationDebug.snapshot(); return s.interaction !== 'arcade' && s.state === 'idle';
        }, null, { timeout: 30000 });
        await page.waitForTimeout(1200);
        assert.equal(launches.length, 0); assert.equal(page.url(), 'http://127.0.0.1:5173/');
        if (cancel === 'other-prop') {
          const s = await page.evaluate(() => window.__stationDebug.snapshot());
          assert(Math.hypot(s.position[0] - points[2].destination[0], s.position[2] - points[2].destination[2]) < .03);
        }
        report.tests.push({ name: `${cancel} cancels trial navigation`, pass: true });
      }
      await page.close();
    }
    {
      const { page, launches, points } = await setup(true);
      const button = page.getByRole('button', { name: '前往游戏机', exact: true });
      const bounds = await button.boundingBox(); assert(bounds.width >= 44 && bounds.height >= 44);
      await button.focus(); await page.keyboard.press('Enter');
      await page.waitForURL(trial, { timeout: 30000 });
      await page.waitForLoadState('domcontentloaded');
      assert.equal(launches.length, 1); verifyArrival(launches[0], points[0]);
      report.tests.push({ name: 'mobile 44px hotspot and keyboard activation navigate only after arrival', pass: true });
      await page.close();
    }
    assert.deepEqual(report.errors, []);
  } catch (error) { report.failure = error.stack; throw error; }
  finally {
    fs.writeFileSync(path.join(output, 'test-report.json'), JSON.stringify(report, null, 2));
    await browser.close(); console.log(JSON.stringify(report, null, 2));
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });

const { chromium } = require('../node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const output = path.resolve(__dirname, '../../output/station-interactions-20261130');
fs.mkdirSync(output, { recursive: true });

async function run() {
  const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--ignore-gpu-blocklist', '--mute-audio'] });
  const report = { tests: [], errors: [] };
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
    page.on('pageerror', error => report.errors.push(error.message));
    const trial = 'https://magic-castle-h5.yanxin1813.workers.dev/';
    let arcadeDeparture;
    // The arcade now leaves the station after arrival. Capture its final pose
    // before unloading, and stub the destination independently of its uptime.
    await page.exposeFunction('__recordArcadeDeparture', state => { arcadeDeparture = state; });
    await page.addInitScript(() => window.addEventListener('beforeunload', () => {
      if (window.__stationDebug) window.__recordArcadeDeparture(window.__stationDebug.snapshot());
    }));
    await page.route(trial, route => route.fulfill({ contentType: 'text/html', body: '<title>Trial destination</title>' }));
    await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__stationDebug);
    const points = await page.evaluate(() => window.__stationDebug.interactions());
    assert.deepEqual(points.map(point => point.id), ['arcade', 'portfolio', 'info']);
    assert.equal(await page.locator('.station-hotspot').count(), 3);
    for (const point of points) {
      assert(await page.evaluate(point => window.__stationDebug.canStand(point.destination[0], point.destination[2]), point));
      const dx = point.destination[0] - point.surfaceCenter[0], dz = point.destination[2] - point.surfaceCenter[2];
      assert(dx * point.front[0] + dz * point.front[2] > .9);
      assert(Math.abs(dx * point.front[2] - dz * point.front[0]) < 1e-6, 'standing point must be centered on display');
    }
    report.tests.push({ name: 'three visible, safe destinations follow actual display normals', pass: true, points });
    await page.screenshot({ path: path.join(output, 'overview.png') });

    async function selected(id) {
      await page.waitForFunction(id => window.__stationDebug.snapshot().interaction === id, id);
      assert.equal(await page.locator(`[data-interaction="${id}"]`).getAttribute('aria-pressed'), 'true');
    }
    async function arrive(point) {
      await page.waitForFunction(id => {
        const state = window.__stationDebug.snapshot();
        return state.interaction === id && state.state === 'idle' && !state.path.length;
      }, point.id, { timeout: 25000 });
      await page.waitForTimeout(500);
      const state = await page.evaluate(() => window.__stationDebug.snapshot());
      assert(Math.hypot(state.position[0] - point.destination[0], state.position[2] - point.destination[2]) < .02);
      assert(state.forward[0] * -point.front[0] + state.forward[2] * -point.front[2] > .999, 'must finish facing the prop');
      assert.equal(state.speed, 0); assert(state.idleWeight > .99);
      assert.equal(await page.locator(`[data-interaction="${point.id}"]`).isVisible(), false, 'arrival badge must not obscure the character');
      await page.getByText(`已到达${point.label}前方`, { exact: true }).waitFor();
      return state;
    }
    // Real pointer clicks on all three displays test raycasting, not just buttons.
    for (const point of points) {
      const screen = await page.evaluate(point => window.__stationDebug.project(point.surfaceCenter), point);
      await page.mouse.click(screen.x, screen.y); await selected(point.id);
      if (point.id === 'arcade') {
        await page.waitForURL(trial, { timeout: 30000 });
        assert.equal(arcadeDeparture.state, 'idle');
        assert(Math.hypot(arcadeDeparture.position[0] - point.destination[0], arcadeDeparture.position[2] - point.destination[2]) < .02);
        assert(arcadeDeparture.forward[0] * -point.front[0] + arcadeDeparture.forward[2] * -point.front[2] > .999);
        report.tests.push({ name: 'clicking arcade reaches its front, faces it and enters trial', pass: true, state: arcadeDeparture });
        await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
        await page.waitForFunction(() => window.__stationDebug);
        continue;
      }
      const state = await arrive(point);
      await page.screenshot({ path: path.join(output, `${point.id}-arrived.png`) });
      report.tests.push({ name: `clicking ${point.id} reaches its front and faces it`, pass: true, state });
    }

    await page.getByRole('button', { name: '前往游戏机', exact: true }).click(); await selected('arcade');
    await page.waitForFunction(() => window.__stationDebug.snapshot().speed > .05);
    await page.getByRole('button', { name: '前往作品展示牌', exact: true }).click(); await selected('portfolio');
    await arrive(points[1]);
    report.tests.push({ name: 'hotspot buttons can retarget while walking and replace arrival orientation', pass: true });

    await page.getByRole('button', { name: '前往信息牌', exact: true }).focus(); await page.keyboard.press('Enter');
    await selected('info');
    await page.getByRole('button', { name: '打个招呼', exact: true }).click();
    assert.equal(await page.evaluate(() => window.__stationDebug.snapshot().interaction), null);
    await page.waitForFunction(() => window.__stationDebug.snapshot().state === 'idle', null, { timeout: 10000 });
    assert.equal(await page.locator('.station-hotspot[aria-pressed="true"]').count(), 0);
    report.tests.push({ name: 'keyboard activation works; greeting cancels pending approach', pass: true });

    await page.getByRole('button', { name: '前往游戏机', exact: true }).click(); await selected('arcade');
    await page.evaluate(() => window.__stationDebug.camera('top'));
    const target = [2.1, .22255, 2.5];
    const ground = await page.evaluate(point => window.__stationDebug.project(point), target);
    await page.mouse.click(ground.x, ground.y);
    assert.equal(await page.evaluate(() => window.__stationDebug.snapshot().interaction), null);
    await page.waitForFunction(() => window.__stationDebug.snapshot().state === 'idle', null, { timeout: 15000 });
    const arrived = await page.evaluate(() => window.__stationDebug.snapshot());
    assert(Math.hypot(arrived.position[0] - target[0], arrived.position[2] - target[2]) < .03);
    report.tests.push({ name: 'ordinary ground clicks cancel prop approach and still reach the chosen ground', pass: true });

    await page.evaluate(() => window.__stationDebug.camera('front'));
    await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(200);
    const bounds = await page.locator('.station-hotspot').evaluateAll(buttons => buttons.map(button => {
      const r = button.getBoundingClientRect(); return { visible: !button.hidden, x: r.x, y: r.y, width: r.width, height: r.height };
    }));
    assert(bounds.every(b => b.visible && b.width >= 44 && b.height >= 44 && b.x >= 0 && b.x + b.width <= 390));
    for (let i = 0; i < bounds.length; i++) for (let j = i + 1; j < bounds.length; j++) {
      const a = bounds[i], b = bounds[j];
      assert(Math.abs(a.x - b.x) >= 44 || Math.abs(a.y - b.y) >= 44, 'mobile touch targets overlap');
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await page.screenshot({ path: path.join(output, 'mobile.png') });
    await page.getByRole('button', { name: '前往信息牌', exact: true }).click(); await selected('info'); await arrive(points[2]);
    report.tests.push({ name: 'mobile has three separate 44px touch targets and functional arrival', pass: true, bounds });
    assert.deepEqual(report.errors, []);
  } catch (error) { report.failure = error.stack; throw error; }
  finally {
    fs.writeFileSync(path.join(output, 'interaction-test-report.json'), JSON.stringify(report, null, 2));
    await browser.close(); console.log(JSON.stringify(report, null, 2));
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });

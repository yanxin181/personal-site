const { chromium } = require('../node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const trial = 'https://magic-castle-h5.yanxin1813.workers.dev/';
const output = path.resolve(__dirname, '../../output/arcade-transition-20261205');
fs.mkdirSync(output, { recursive: true });

(async () => {
  const browser = await chromium.launch({ headless: true,
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--mute-audio', '--ignore-gpu-blocklist'] });
  const report = { tests: [], errors: [] };
  try {
    async function setup(options = {}) {
      const context = await browser.newContext({ viewport: options.mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
        reducedMotion: options.reduced ? 'reduce' : 'no-preference' });
      const page = await context.newPage(); const departures = [];
      page.on('pageerror', error => report.errors.push(error.message));
      await page.exposeFunction('__departure', value => departures.push(value));
      await page.addInitScript(() => {
        window.__transitionSamples = [];
        function collect() {
          const d = window.__stationDebug, t = d?.arcadeTransition();
          if (t?.active) window.__transitionSamples.push({ ...t, time: performance.now(), actor: d.snapshot().state,
            volume: document.querySelector('audio').volume,
            enabled: document.querySelector('[data-music-control]').getAttribute('aria-pressed') });
          requestAnimationFrame(collect);
        }
        requestAnimationFrame(collect);
        window.addEventListener('beforeunload', () => {
          const d = window.__stationDebug;
          if (d) window.__departure({ state: d.snapshot(), transition: d.arcadeTransition(), samples: window.__transitionSamples,
            volume: document.querySelector('audio').volume });
        });
      });
      await page.route(trial, route => route.fulfill({ contentType: 'text/html',
        body: '<html style="background:#29223f;color:#f0dce9;font-family:system-ui"><body style="display:grid;place-items:center;height:90vh"><p>Trial destination verified</p></body></html>' }));
      await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
      await page.waitForFunction(() => window.__stationDebug);
      return { context, page, departures };
    }
    async function start(page) {
      // The prop remains clickable when its near-character hotspot has faded.
      const p = await page.evaluate(() => window.__stationDebug.project(window.__stationDebug.interactions()[0].surfaceCenter));
      await page.mouse.click(p.x, p.y);
      await page.waitForFunction(() => window.__stationDebug.arcadeTransition()?.active, null, { timeout: 25000 });
    }
    async function zoom(page) { return page.evaluate(() => window.__stationDebug.arcadeTransition().zoom); }
    {
      const { context, page, departures } = await setup();
      const initialZoom = await zoom(page);
      await page.screenshot({ path: path.join(output, '01-station.png') });
      await start(page);
      await page.waitForFunction(() => window.__stationDebug.arcadeTransition().elapsed > .4);
      await page.screenshot({ path: path.join(output, '02-focus.png') });
      await page.waitForURL(trial, { timeout: 15000 });
      assert.equal(departures.length, 1);
      const departure = departures[0], samples = departure.samples;
      assert.equal(departure.state.state, 'idle'); assert(departure.state.walkWeight < .01);
      assert(departure.transition.elapsed >= 1.22 && departure.transition.elapsed < 1.7);
      assert.equal(departure.transition.veilOpacity, 1); assert.equal(departure.volume, 0);
      assert(samples.some(t => t.veilOpacity > .05 && t.veilOpacity < .95));
      assert(samples.some(t => t.screenEmission > 1.1 * 1.08));
      assert(samples.every(t => t.actor === 'idle' && t.enabled === 'true'));
      assert(Math.abs(departure.transition.zoom / initialZoom - 1.32) < .002);
      for (let i = 1; i < samples.length; i++) {
        assert(samples[i].zoom >= samples[i - 1].zoom - .001);
        assert(samples[i].veilOpacity >= samples[i - 1].veilOpacity - .001);
        assert(samples[i].volume <= samples[i - 1].volume + .001);
      }
      fs.writeFileSync(path.join(output, 'transition-frames.json'), JSON.stringify(samples, null, 2));
      report.tests.push({ name: 'arrival settles, camera eases 32%, screen responds, veil and music fade before one navigation', pass: true,
        duration: departure.transition.elapsed, sampledFrames: samples.length });
      await page.goBack({ waitUntil: 'networkidle' });
      await page.waitForFunction(() => window.__stationDebug && !window.__stationDebug.arcadeTransition().active);
      assert.equal(await page.locator('.arcade-transition').count(), 0);
      assert(Math.abs(await page.locator('audio').evaluate(a => a.volume) - .24) < .001);
      report.tests.push({ name: 'browser Back restores an uncovered, interactive station and normal volume', pass: true });
      await context.close();
    }
    {
      const { context, page, departures } = await setup();
      const initialZoom = await zoom(page);
      await start(page); await page.waitForFunction(() => window.__stationDebug.arcadeTransition().elapsed > .42);
      const lockedPosition = await page.evaluate(() => window.__stationDebug.snapshot().position);
      // A second scene click during the cinematic must not change intent.
      await page.mouse.click(100, 500);
      assert.deepEqual(await page.evaluate(() => window.__stationDebug.snapshot().position), lockedPosition);
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => !window.__stationDebug.arcadeTransition().active);
      assert(Math.abs(await zoom(page) - initialZoom) < .001);
      assert.equal(await page.evaluate(() => window.__stationDebug.snapshot().interaction), null);
      await page.waitForTimeout(1400); assert.equal(departures.length, 0);
      await page.getByRole('button', { name: '打个招呼', exact: true }).click();
      await page.waitForFunction(() => ['greeting','turning'].includes(window.__stationDebug.snapshot().state));
      report.tests.push({ name: 'cinematic locks scene clicks; Escape restores camera, sound and character interaction without a stale launch', pass: true });
      await page.waitForFunction(() => window.__stationDebug.snapshot().state === 'idle');
      await start(page); await page.waitForFunction(() => window.__stationDebug.arcadeTransition().elapsed > .4);
      await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
      assert.equal(await page.locator('.arcade-transition').count(), 0);
      assert(Math.abs(await zoom(page) - initialZoom) < .001);
      report.tests.push({ name: 'cached pageshow recovery clears cinematic state and restores the saved camera', pass: true });
      await context.close();
    }
    {
      const { context, page, departures } = await setup({ mobile: true });
      await page.getByRole('button', { name: '关闭背景音乐', exact: true }).click();
      const initialZoom = await zoom(page);
      await start(page); await page.waitForFunction(() => window.__stationDebug.arcadeTransition().elapsed > .8);
      const button = page.getByRole('button', { name: '取消进入试玩', exact: true });
      const box = await button.boundingBox(); assert(box.height >= 44);
      await button.click();
      await page.waitForFunction(() => !window.__stationDebug.arcadeTransition().active);
      assert(Math.abs(await zoom(page) - initialZoom) < .001);
      assert.equal(await page.getByRole('button', { name: '开启背景音乐', exact: true }).getAttribute('aria-pressed'), 'false');
      assert(await page.locator('audio').evaluate(a => a.paused));
      assert(Math.abs(await page.locator('audio').evaluate(a => a.volume) - .24) < .001);
      await page.waitForTimeout(1400); assert.equal(departures.length, 0);
      await page.screenshot({ path: path.join(output, 'mobile-restored.png') });
      report.tests.push({ name: 'mobile 44px cancel restores view and preserves intentionally disabled music', pass: true });
      await context.close();
    }
    {
      const { context, page, departures } = await setup({ reduced: true });
      const initialZoom = await zoom(page);
      await start(page); await page.waitForURL(trial, { timeout: 10000 });
      const departure = departures[0];
      assert(departure.transition.elapsed >= .4 && departure.transition.elapsed < .8);
      assert(departure.samples.every(t => Math.abs(t.zoom - initialZoom) < .001));
      assert.equal(departure.transition.veilOpacity, 1); assert.equal(departure.volume, 0);
      report.tests.push({ name: 'reduced motion uses a short fade with no camera push', pass: true });
      await context.close();
    }
    assert.deepEqual(report.errors, []);
  } catch (error) { report.failure = error.stack; throw error; }
  finally { fs.writeFileSync(path.join(output, 'test-report.json'), JSON.stringify(report, null, 2)); await browser.close(); console.log(JSON.stringify(report, null, 2)); }
})().catch(error => { console.error(error); process.exitCode = 1; });

const { chromium } = require('../node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const base = process.argv[2] || 'http://127.0.0.1:5173/';
const output = path.resolve(__dirname, '../../output/background-music-20261203');
fs.mkdirSync(output, { recursive: true });
const executablePath = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

(async () => {
  // Mute only the test browser's audio output. The element itself stays unmuted,
  // so the real autoplay policy and play/pause state are still exercised.
  const browser = await chromium.launch({ headless: true, executablePath, args: ['--mute-audio', '--ignore-gpu-blocklist', '--autoplay-policy=user-gesture-required'] });
  const report = { tests: [], errors: [] };
  const observe = page => {
    page.on('pageerror', error => report.errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') report.errors.push(message.text()); });
  };
  const ready = async (page, autoplayAllowed = false) => {
    // Allowed autoplay can keep a media request open. Wait for the actual scene
    // and decoder below rather than requiring unrelated network silence.
    await page.goto(base, { waitUntil: autoplayAllowed ? 'domcontentloaded' : 'networkidle' });
    await page.waitForSelector('.scene-guide');
    await page.waitForFunction(() => { const a = document.querySelector('audio'); return a && a.readyState >= 2 && a.duration > 40; });
  };
  const state = page => page.evaluate(() => {
    const a = document.querySelector('audio'); return { currentTime: a.currentTime, duration: a.duration, paused: a.paused, volume: a.volume, muted: a.muted, error: a.error?.code ?? null };
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 960 } }); observe(page);
    await ready(page);
    const initial = await state(page);
    assert(initial.paused && !initial.muted && initial.error === null);
    assert(Math.abs(initial.currentTime - 40) < .2);
    assert(Math.abs(initial.volume - .24) < .001);
    assert.equal(await page.getByRole('button', { name: '关闭背景音乐', exact: true }).getAttribute('aria-pressed'), 'true');
    report.tests.push({ name: 'music defaults enabled even while autoplay waits at forty seconds', pass: true, initial });

    // The removed greeting button is replaced by an ordinary camera gesture.
    await page.getByRole('button', { name: '跟随角色', exact: true }).click();
    await page.waitForFunction(() => { const a = document.querySelector('audio'); return !a.paused && a.currentTime > 40.15; });
    assert.equal(await page.getByRole('button', { name: '关闭背景音乐', exact: true }).getAttribute('aria-pressed'), 'true');
    report.tests.push({ name: 'the first ordinary page gesture starts the song from forty seconds', pass: true });
    await page.getByRole('button', { name: '关闭背景音乐', exact: true }).click();
    const paused = await state(page); await page.waitForTimeout(250);
    await page.getByRole('button', { name: '返回全景', exact: true }).click();
    await page.waitForTimeout(250);
    assert((await state(page)).paused);
    assert(Math.abs((await state(page)).currentTime - paused.currentTime) < .05);
    await page.getByRole('button', { name: '开启背景音乐', exact: true }).click();
    await page.waitForFunction(t => { const a = document.querySelector('audio'); return !a.paused && a.currentTime > t + .15; }, paused.currentTime);
    report.tests.push({ name: 'manual pause survives other clicks and resume preserves the position', pass: true });

    // Seek near the real MP3 end and let the native decoder finish. Dispatching
    // a synthetic ended event would not verify actual repeat playback.
    await page.evaluate(() => { const a = document.querySelector('audio'); a.currentTime = a.duration - .25; });
    await page.waitForFunction(() => { const a = document.querySelector('audio'); return !a.paused && a.currentTime >= 1 && a.currentTime < 3; }, null, { timeout: 7000 });
    const looped = await state(page);
    await page.getByRole('button', { name: '关闭背景音乐', exact: true }).click();
    await page.getByRole('button', { name: '开启背景音乐', exact: true }).click();
    await page.waitForFunction(() => { const a = document.querySelector('audio'); return !a.paused && a.currentTime > 1.2 && a.currentTime < 8; });
    report.tests.push({ name: 'real track end restarts at one second, and later resume does not jump back to forty', pass: true, looped });
    await page.screenshot({ path: path.join(output, 'desktop.png') }); await page.close();

    const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } }); observe(mobile);
    await ready(mobile); assert((await state(mobile)).paused);
    await mobile.getByRole('button', { name: '关闭背景音乐', exact: true }).click();
    assert((await state(mobile)).paused);
    await mobile.getByRole('button', { name: '返回全景', exact: true }).click();
    await mobile.waitForTimeout(150); assert((await state(mobile)).paused);
    await mobile.getByRole('button', { name: '开启背景音乐', exact: true }).click();
    await mobile.waitForFunction(() => { const a = document.querySelector('audio'); return !a.paused && a.currentTime >= 40; });
    const bounds = await mobile.getByRole('button', { name: '关闭背景音乐', exact: true }).boundingBox();
    assert(bounds.width >= 44 && bounds.height >= 44 && bounds.x >= 0 && bounds.x + bounds.width <= 390);
    assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await mobile.screenshot({ path: path.join(output, 'mobile.png') });
    report.tests.push({ name: 'default-on can be disabled before playback and enabled again on mobile without accidental starts', pass: true, bounds });
    await mobile.close(); assert.deepEqual(report.errors, []);
  } catch (error) { report.failure = error.stack; process.exitCode = 1; }
  finally { await browser.close(); }

  if (!report.failure) {
    const allowed = await chromium.launch({ headless: true, executablePath, args: ['--mute-audio', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
    try {
      const page = await allowed.newPage({ viewport: { width: 1440, height: 960 } }); observe(page);
      await ready(page, true);
      await page.waitForFunction(() => { const a = document.querySelector('audio'); return !a.paused && a.currentTime > 40; });
      const playing = await state(page); assert(playing.currentTime < 55);
      report.tests.push({ name: 'permitted autoplay starts directly from the forty-second offset', pass: true, playing });
      await page.close(); assert.deepEqual(report.errors, []);
    } catch (error) { report.failure = error.stack; process.exitCode = 1; }
    finally { await allowed.close(); }
  }
  fs.writeFileSync(path.join(output, base.includes(':5173') ? 'test-report.json' : 'production-test-report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
})();

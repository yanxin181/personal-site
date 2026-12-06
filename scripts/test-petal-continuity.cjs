// Exercise the entire quiet interval in a low, frontal view similar to the
// reported screenshot. Counting the full pool alone misses occluded petals.
const { chromium } = require('../node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const output = path.resolve(__dirname, '../../output/petal-normal-density-20261203');
fs.mkdirSync(output, { recursive: true });

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--ignore-gpu-blocklist'] });
  const report = { tests: [], errors: [] };
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
    page.on('pageerror', error => report.errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') report.errors.push(message.text()); });
    await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__stationDebug?.wind().emissionVersion === 3);
    await page.mouse.move(720, 450); await page.mouse.down(); await page.mouse.move(800, 420, { steps: 12 }); await page.mouse.up();
    await page.waitForTimeout(250);
    const sample = () => page.evaluate(() => {
      const debug = window.__stationDebug, state = debug.wind();
      return { ...state, particles: state.particles.map(p => ({ ...p, pixel: debug.project(p.position) })) };
    });
    const history = [], shotTimes = [3, 12, 19, 22, 25, 28, 31, 34];
    let recording = false;
    while (true) {
      const state = await sample(), elapsed = state.time - 18;
      history.push(state);
      if (shotTimes.length && elapsed >= shotTimes[0]) {
        const second = shotTimes.shift(); await page.screenshot({ path: path.join(output, `frontal-${second}.png`) });
      }
      if (!recording && elapsed >= 14) {
        await page.evaluate(() => {
          const stream = document.querySelector('canvas').captureStream(24), chunks = [];
          const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
          const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4500000 });
          window.__continuityRecording = { stream, chunks, mimeType, recorder };
          recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); }; recorder.start(250);
        });
        recording = true;
      }
      if (elapsed >= 36) break;
      await page.waitForTimeout(300);
    }
    const video = await page.evaluate(() => new Promise(resolve => {
      const { stream, chunks, mimeType, recorder } = window.__continuityRecording;
      recorder.onstop = () => {
        stream.getTracks().forEach(track => track.stop());
        const reader = new FileReader(); reader.onload = () => resolve(reader.result.split(',')[1]); reader.readAsDataURL(new Blob(chunks, { type: mimeType }));
        delete window.__continuityRecording;
      }; recorder.stop();
    }));
    fs.writeFileSync(path.join(output, 'continuous-petals.webm'), Buffer.from(video, 'base64'));
    fs.writeFileSync(path.join(output, 'motion-samples.json'), JSON.stringify(history));
    const first = history.find(s => s.strongGust.active && s.strongGust.event === 0);
    assert(first, 'observe the first gust');
    const end = 6 + first.strongGust.duration;
    const rest = history.filter(s => s.time - 18 > end + .7 && s.time - 18 < end + 14.3);
    assert(rest.length > 25 && rest.at(-1).time - rest[0].time > 12, 'observe the full rest rather than only the gust tail');
    const minimumAirborne = Math.min(...rest.map(s => s.ambientAirborne));
    const minimumInView = Math.min(...rest.map(s => s.ambientInView));
    assert(minimumAirborne >= 10, 'normal-density petals must keep falling throughout the rest');
    assert(minimumInView >= 10, 'normal-density petals must remain in view and clear of architecture');
    // A full steady pool may drift for several seconds without needing a new
    // birth. Observe actual ongoing motion and replenishment, not a fixed rate.
    const minimumSpeed = Math.min(...rest.map(s => {
      const petals = s.particles.filter(p => p.id && p.ambient && !p.landed);
      return petals.reduce((sum, p) => sum + Math.hypot(...p.velocity), 0) / petals.length;
    }));
    assert(minimumSpeed > .05, 'steady petals must keep moving throughout the rest');
    assert(rest.at(-1).ambientReleased > rest[0].ambientReleased, 'observe steady-pool replenishment');
    report.tests.push({ name: 'steady petals continue throughout the fifteen-second rest in the frontal view', pass: true, samples: rest.length, minimumAirborne, minimumInView, minimumSpeed });
    const previousPath = path.resolve(output, '../petal-continuous-20261203/motion-samples.json');
    if (fs.existsSync(previousPath)) {
      const previous = JSON.parse(fs.readFileSync(previousPath));
      const oldRest = previous.filter(s => s.time - 18 > end + .7 && s.time - 18 < end + 14.3);
      const average = samples => samples.reduce((sum, s) => sum + s.ambientInView, 0) / samples.length;
      const before = average(oldRest), after = average(rest), ratio = after / before;
      assert(ratio >= 1.6 && ratio <= 2.4, 'normal in-view density should be approximately doubled');
      report.tests.push({ name: 'normal in-view petal density is approximately twice the previous version', pass: true, before, after, ratio });
    }
    const strong = history.filter(s => s.strongGust.amount > .7);
    assert(Math.max(...strong.map(s => s.activePetals)) > Math.min(...rest.map(s => s.activePetals)) * 1.2);
    assert(history.every(s => s.count === 52 && Math.hypot(...s.rootOffset) < 1e-9));
    report.tests.push({ name: 'gust still adds density while tree roots and pool capacity stay stable', pass: true });

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForFunction(() => window.__stationDebug.wind().reducedMotion);
    const paused = await sample(); await page.waitForTimeout(300); assert.deepEqual(await sample(), paused);
    await page.evaluate(() => window.__stationDebug.camera('front'));
    await page.waitForTimeout(200); await page.screenshot({ path: path.join(output, 'overview.png') });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.waitForFunction(t => window.__stationDebug.wind().time > t, paused.time);
    assert.deepEqual((await sample()).direction, history[0].direction);
    report.tests.push({ name: 'pause freezes steady petals and changing the view preserves world wind', pass: true });
    await page.close();

    const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    mobile.on('pageerror', error => report.errors.push(error.message));
    await mobile.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
    await mobile.waitForFunction(() => window.__stationDebug?.wind().count === 26);
    const state = await mobile.evaluate(() => window.__stationDebug.wind());
    assert.equal(state.ambientCapacity, 8);
    assert(state.ambientAirborne <= 8);
    assert(state.ambientAirborne >= 6 && state.ambientInView >= 5);
    await mobile.screenshot({ path: path.join(output, 'mobile.png') });
    assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    report.tests.push({ name: 'mobile reserves steady petals within its existing smaller pool', pass: true, ambientAirborne: state.ambientAirborne, ambientInView: state.ambientInView });
    await mobile.close(); assert.deepEqual(report.errors, []);
  } catch (error) { report.failure = error.stack; process.exitCode = 1; }
  finally { fs.writeFileSync(path.join(output, 'test-report.json'), JSON.stringify(report, null, 2)); await browser.close(); console.log(JSON.stringify(report, null, 2)); }
})();

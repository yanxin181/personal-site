// Browser observations check motion continuity and landing, not only parameters.
// Use the project's installed Playwright because Python Playwright is unavailable.
const { chromium } = require('../node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const output = path.resolve(__dirname, '../../output/petal-natural-20261202');
fs.mkdirSync(output, { recursive: true });

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--ignore-gpu-blocklist'] });
  const report = { tests: [], errors: [] };
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
    page.on('pageerror', error => report.errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') report.errors.push(message.text()); });
    await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__stationDebug?.wind());
    const sample = () => page.evaluate(() => {
      const state = window.__stationDebug.wind();
      return { ...state, particles: state.particles.filter(p => p.id).map(p => ({ ...p, pixel: window.__stationDebug.project(p.position) })) };
    });
    await page.screenshot({ path: path.join(output, 'overview.png') });
    const history = [];
    // Capture the actual canvas, including shadows and scene lighting. This
    // does not change production materials or render a substitute simulation.
    await page.evaluate(() => {
      const stream = document.querySelector('canvas').captureStream(24);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
      const chunks = [], recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4500000 });
      window.__petalRecording = { stream, recorder, chunks, mimeType };
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.start(250);
    });
    for (let i = 0; i < 65; i++) {
      history.push(await sample());
      if (i % 16 === 0) await page.screenshot({ path: path.join(output, `frame-${i}.png`) });
      await page.waitForTimeout(200);
    }
    const video = await page.evaluate(() => new Promise(resolve => {
      const { recorder, chunks, stream, mimeType } = window.__petalRecording;
      recorder.onstop = () => {
        stream.getTracks().forEach(track => track.stop());
        const reader = new FileReader(); reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.readAsDataURL(new Blob(chunks, { type: mimeType }));
        delete window.__petalRecording;
      };
      recorder.stop();
    }));
    fs.writeFileSync(path.join(output, 'petal-natural.webm'), Buffer.from(video, 'base64'));
    fs.writeFileSync(path.join(output, 'motion-samples.json'), JSON.stringify(history));

    const velocities = [], projected = [], settled = [], curves = [];
    for (let i = 1; i < history.length; i++) {
      const previous = new Map(history[i - 1].particles.map(p => [p.id, p]));
      for (const current of history[i].particles) {
        const old = previous.get(current.id); if (!old) continue;
        assert(current.position.every(Number.isFinite));
        if (!current.landed && !old.landed) {
          velocities.push(current.velocity);
          if (current.age > 1 && old.pixel.x > 0 && old.pixel.x < 1440 && old.pixel.y > 0 && old.pixel.y < 960) {
            projected.push([current.pixel.x - old.pixel.x, current.pixel.y - old.pixel.y]);
          }
          curves.push(Math.hypot(...current.velocity.map((v, j) => v - old.velocity[j])));
        }
        if (old.landingAge > .65 && current.landed) {
          const dot = Math.abs(current.rotation.reduce((sum, v, j) => sum + v * old.rotation[j], 0));
          assert(dot > .99999, 'settled petals must stop spinning');
          assert(current.normal[1] > .5, 'settled petals must lie on the floor or roof');
          settled.push({ id: current.id, dot, normal: current.normal });
        }
      }
    }
    assert(projected.length > 30);
    const drift = projected.reduce((sum, p) => [sum[0] + p[0], sum[1] + p[1]], [0, 0]).map(v => v / projected.length);
    assert(drift[0] > 0 && drift[1] > 0, 'overall overview drift must remain down-right');
    assert(curves.some(v => v > .01), 'airborne paths should curve rather than keep a fixed velocity');
    assert(settled.length > 3, 'observe actual stable surface contacts');
    report.tests.push({ name: 'curved paths retain the agreed overall direction', pass: true, drift, airborneSamples: velocities.length });
    report.tests.push({ name: 'surface contacts settle flat and stop rotating', pass: true, settledSamples: settled.length });

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForFunction(() => window.__stationDebug.wind().reducedMotion);
    const paused = await sample(); await page.waitForTimeout(300);
    assert.deepEqual(await sample(), paused);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.waitForFunction(t => window.__stationDebug.wind().time > t, paused.time);
    const direction = await page.evaluate(() => window.__stationDebug.wind().direction);
    await page.mouse.move(850, 350); await page.mouse.down(); await page.mouse.move(930, 380, { steps: 10 }); await page.mouse.up();
    assert.deepEqual(await page.evaluate(() => window.__stationDebug.wind().direction), direction);
    report.tests.push({ name: 'pause/resume and fixed world wind survive camera orbit', pass: true });
    await page.close();

    const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
    mobile.on('pageerror', error => report.errors.push(error.message));
    await mobile.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
    await mobile.waitForFunction(() => window.__stationDebug?.wind().count === 26);
    await mobile.screenshot({ path: path.join(output, 'mobile.png') });
    assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    report.tests.push({ name: 'mobile keeps the smaller pool without layout overflow', pass: true });
    await mobile.close();
    assert.deepEqual(report.errors, []);
  } catch (error) { report.failure = error.stack; process.exitCode = 1; }
  finally {
    fs.writeFileSync(path.join(output, 'test-report.json'), JSON.stringify(report, null, 2));
    await browser.close(); console.log(JSON.stringify(report, null, 2));
  }
})();

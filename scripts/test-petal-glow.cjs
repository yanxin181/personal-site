// Observe the final WebGL output as well as the light lifecycle. The paused
// baseline was captured before adding glow, with the same motion seed.
const { chromium } = require('../node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const output = path.resolve(__dirname, '../../output/petal-glow-20261202');
fs.mkdirSync(output, { recursive: true });

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--ignore-gpu-blocklist'] });
  const report = { tests: [], errors: [] };
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, reducedMotion: 'reduce' });
    page.on('pageerror', error => report.errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') report.errors.push(message.text()); });
    await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__stationDebug?.wind().reducedMotion);
    const sample = () => page.evaluate(() => {
      const debug = window.__stationDebug, state = debug.wind();
      return { ...state, particles: state.particles.map(p => ({ ...p, pixel: debug.project(p.position) })) };
    });
    const paused = await sample();
    await page.screenshot({ path: path.join(output, 'after.png') });
    const active = paused.particles.filter(p => p.id);
    const luminous = active.filter(p => p.luminous);
    assert(luminous.length > 0 && luminous.length / active.length >= .65 && luminous.length / active.length <= .85);
    assert(active.filter(p => !p.luminous).every(p => p.halo === 0 && p.glow <= .121));
    if (fs.existsSync(path.join(output, 'before-state.json'))) {
      const before = JSON.parse(fs.readFileSync(path.join(output, 'before-state.json')));
      // Historical trajectory snapshots only apply to their emission layout.
      if (before.emissionVersion === paused.emissionVersion) {
        paused.particles.forEach((p, i) => { assert.equal(p.id, before.particles[i].id); assert.deepEqual(p.position, before.particles[i].position); });
        report.tests.push({ name: 'glow leaves seeded trajectories unchanged', pass: true });
      }
    }
    report.tests.push({ name: 'about three quarters glow while ordinary petals retain a faint base', pass: true, active: active.length, luminous: luminous.length });

    if (fs.existsSync(path.join(output, 'before.png')) && !paused.emissionVersion) {
      const visual = await page.evaluate(async input => {
        const buffers = [];
        for (const data of input.frames) {
          const image = new Image(); image.src = 'data:image/png;base64,' + data; await image.decode();
          const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height;
          const context = canvas.getContext('2d'); context.drawImage(image, 0, 0); buffers.push(context.getImageData(0, 0, image.width, image.height));
        }
        const [before, after] = buffers;
        const difference = (cx, cy, outer, inner = -1) => {
          let sum = 0, pixels = 0, max = 0;
          for (let y = Math.max(0, Math.round(cy) - outer); y <= Math.min(before.height - 1, Math.round(cy) + outer); y++) {
            for (let x = Math.max(0, Math.round(cx) - outer); x <= Math.min(before.width - 1, Math.round(cx) + outer); x++) {
              const radius = Math.hypot(x - cx, y - cy); if (radius > outer || radius <= inner) continue;
              const i = (y * before.width + x) * 4;
              const delta = (after.data[i] - before.data[i]) * .2126 + (after.data[i + 1] - before.data[i + 1]) * .7152 + (after.data[i + 2] - before.data[i + 2]) * .0722;
              sum += delta; max = Math.max(max, delta); pixels++;
            }
          }
          return { mean: sum / pixels, max };
        };
        return { petals: input.particles.map(p => ({ id: p.id, core: difference(p.pixel.x, p.pixel.y, 5), fringe: difference(p.pixel.x, p.pixel.y, 10, 5) })), roof: difference(390, 155, 35) };
      }, { frames: ['before.png', 'after.png'].map(name => fs.readFileSync(path.join(output, name)).toString('base64')), particles: luminous });
      assert(visual.petals.some(p => p.core.max > 8), 'selected petals should visibly brighten');
      assert(visual.petals.some(p => p.fringe.mean > .15), 'a soft fringe should appear outside the petal');
      assert(Math.abs(visual.roof.mean) < .5, 'the station exposure must stay unchanged');
      report.tests.push({ name: 'rendered petals gain a small fringe without lifting the station', pass: true, visual });
    }
    await page.waitForTimeout(300); assert.deepEqual(await sample(), paused);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.waitForFunction(t => window.__stationDebug.wind().time > t, paused.time);
    await page.evaluate(() => {
      const stream = document.querySelector('canvas').captureStream(24), chunks = [];
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4500000 });
      window.__glowRecording = { stream, chunks, mimeType, recorder };
      recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); }; recorder.start(250);
    });
    const history = [];
    for (let i = 0; i < 65; i++) {
      history.push(await sample());
      if (i % 10 === 0) await page.screenshot({ path: path.join(output, `frame-${i}.png`) });
      await page.waitForTimeout(200);
    }
    const bytes = await page.evaluate(() => new Promise(resolve => {
      const { stream, chunks, mimeType, recorder } = window.__glowRecording;
      recorder.onstop = () => {
        stream.getTracks().forEach(track => track.stop());
        const reader = new FileReader(); reader.onload = () => resolve(reader.result.split(',')[1]); reader.readAsDataURL(new Blob(chunks, { type: mimeType }));
        delete window.__glowRecording;
      }; recorder.stop();
    }));
    fs.writeFileSync(path.join(output, 'petal-glow.webm'), Buffer.from(bytes, 'base64'));
    // Keep observing if a luminous petal has not yet reached a surface. This
    // gate requires a real contact; an empty sample set is not a passing test.
    for (let i = 0; i < 80 && !history.some(s => s.particles.some(p => p.id && p.luminous && p.landingAge > 1.05)); i++) {
      history.push(await sample()); await page.waitForTimeout(250);
    }
    fs.writeFileSync(path.join(output, 'motion-samples.json'), JSON.stringify(history));
    const tracks = new Map(), landed = [];
    for (const state of history) for (const p of state.particles.filter(p => p.id && p.luminous)) {
      if (!p.landed) { const values = tracks.get(p.id) ?? []; values.push(p.glow); tracks.set(p.id, values); }
      if (p.landingAge > 1.05) { assert(p.halo === 0 && p.glow <= .121); landed.push(p.id); }
    }
    const ranges = [...tracks.values()].filter(v => v.length > 10).map(v => Math.max(...v) - Math.min(...v));
    assert(ranges.some(v => v > .3), 'observe a slow brightness cycle');
    report.tests.push({ name: 'brightness breathes over time and pauses with motion', pass: true, ranges });
    assert(landed.length > 0, 'observe at least one actual glowing landing');
    report.tests.push({ name: 'observed glowing contacts extinguish before body fade', pass: true, observedSamples: landed.length });
    await page.close();
    const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
    mobile.on('pageerror', error => report.errors.push(error.message));
    await mobile.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
    await mobile.waitForFunction(() => window.__stationDebug?.wind().count === 26);
    await mobile.screenshot({ path: path.join(output, 'mobile.png') });
    assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    report.tests.push({ name: 'mobile retains the reduced particle pool and layout', pass: true });
    await mobile.close(); assert.deepEqual(report.errors, []);
  } catch (error) { report.failure = error.stack; process.exitCode = 1; }
  finally { fs.writeFileSync(path.join(output, 'test-report.json'), JSON.stringify(report, null, 2)); await browser.close(); console.log(JSON.stringify(report, null, 2)); }
})();

const { chromium } = require('../node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const output = path.resolve(__dirname, '../../output/station-wind-20261202');
fs.mkdirSync(output, { recursive: true });

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--ignore-gpu-blocklist'] });
  const report = { tests: [], errors: [] };
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 960 } });
    const page = await context.newPage();
    page.on('pageerror', error => report.errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') report.errors.push(message.text()); });
    await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__stationDebug?.wind());
    const sample = () => page.evaluate(() => {
      const debug = window.__stationDebug, state = debug.wind();
      return { ...state, particles: state.particles.map(petal => ({ ...petal, pixel: debug.project(petal.position) })) };
    });
    const first = await sample();
    await page.screenshot({ path: path.join(output, 'frame-0.png') });
    await page.waitForTimeout(900);
    const second = await sample();
    const moved = second.particles.map((petal, i) => ({ current: petal, old: first.particles[i] }))
      .filter(({ current, old }) => current.id && current.id === old.id && !current.landed && !old.landed
        && current.pixel.x > 0 && current.pixel.x < 1440 && current.pixel.y > 0 && current.pixel.y < 960
        && old.pixel.x > 0 && old.pixel.x < 1440 && old.pixel.y > 0 && old.pixel.y < 960);
    assert(moved.length >= 6);
    const dx = moved.reduce((sum, item) => sum + item.current.pixel.x - item.old.pixel.x, 0) / moved.length;
    const dy = moved.reduce((sum, item) => sum + item.current.pixel.y - item.old.pixel.y, 0) / moved.length;
    assert(dx > 2 && dy > 2, 'actual airborne petals must travel down-right in the approved overview');
    assert.equal(first.count, 52); assert(first.contacts > 0);
    report.tests.push({ name: 'tree-emitted petals travel down-right, recycle and contact scene surfaces', pass: true, dx, dy, samples: moved.length, contacts: first.contacts });

    // Screenshot regions verify rendered GPU motion rather than only uniforms.
    await page.screenshot({ path: path.join(output, 'frame-1.png') });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(output, 'frame-2.png') });
    const treeMotion = await page.evaluate(async frames => {
      const images = [];
      for (const bytes of frames) {
        const image = new Image(); image.src = 'data:image/png;base64,' + bytes; await image.decode();
        const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height;
        const ctx = canvas.getContext('2d'); ctx.drawImage(image, 0, 0);
        images.push({ crown: ctx.getImageData(930, 115, 350, 230).data, trunk: ctx.getImageData(1180, 490, 25, 80).data });
      }
      const difference = name => {
        let changed = 0; const a = images[0][name], b = images[1][name];
        for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 20) changed++;
        return changed / (a.length / 4);
      };
      return { crown: difference('crown'), trunk: difference('trunk') };
    }, ['frame-1.png', 'frame-2.png'].map(file => fs.readFileSync(path.join(output, file)).toString('base64')));
    assert(treeMotion.crown > .005, 'the rendered crown must move');
    assert(Math.hypot(...second.rootOffset) < 1e-9);
    report.tests.push({ name: 'GPU crown motion is visible while tree roots remain pinned', pass: true, treeMotion });

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForFunction(() => window.__stationDebug.wind().reducedMotion);
    const paused = await sample(); await page.waitForTimeout(300);
    assert.deepEqual(await sample(), paused);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.waitForFunction(value => window.__stationDebug.wind().time > value + .05, paused.time);
    report.tests.push({ name: 'reduced-motion preference freezes and resumes wind, trees and petals together', pass: true });

    const worldDirection = await page.evaluate(() => window.__stationDebug.wind().direction);
    await page.mouse.move(850, 350); await page.mouse.down(); await page.mouse.move(930, 380, { steps: 10 }); await page.mouse.up();
    assert.deepEqual(await page.evaluate(() => window.__stationDebug.wind().direction), worldDirection);
    report.tests.push({ name: 'orbiting changes the view without rotating the scene wind', pass: true });

    await page.getByRole('button', { name: '返回全景', exact: true }).click(); await page.waitForTimeout(1500);
    const video = await page.evaluate(() => new Promise(resolve => {
      // Record the actual WebGL canvas through the browser, without an
      // external video encoder or a separate reconstruction of the animation.
      const stream = document.querySelector('canvas').captureStream(24), chunks = [];
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4000000 });
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = () => {
        stream.getTracks().forEach(track => track.stop());
        const reader = new FileReader(); reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.readAsDataURL(new Blob(chunks, { type: mimeType }));
      };
      recorder.start(250); setTimeout(() => recorder.stop(), 8000);
    }));
    fs.writeFileSync(path.join(output, 'wind-preview.webm'), Buffer.from(video, 'base64'));
    await context.close();

    const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
    mobile.on('pageerror', error => report.errors.push(error.message));
    await mobile.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
    await mobile.waitForFunction(() => window.__stationDebug?.wind().count === 26);
    await mobile.screenshot({ path: path.join(output, 'mobile.png') });
    assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    report.tests.push({ name: 'mobile uses the smaller petal pool without layout overflow', pass: true });
    await mobile.close(); assert.deepEqual(report.errors, []);
  } catch (error) { report.failure = error.stack; process.exitCode = 1; }
  finally {
    fs.writeFileSync(path.join(output, 'wind-test-report.json'), JSON.stringify(report, null, 2));
    await browser.close(); console.log(JSON.stringify(report, null, 2));
  }
})();

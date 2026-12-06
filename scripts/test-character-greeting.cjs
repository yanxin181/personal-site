const { chromium } = require('../node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const output = path.resolve(__dirname, '../../output/character-greeting-20261203');
fs.mkdirSync(output, { recursive: true });

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--ignore-gpu-blocklist'] });
  const report = { tests: [], errors: [] };
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
    page.on('pageerror', error => report.errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') report.errors.push(message.text()); });
    await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__stationDebug?.snapshot());
    const snapshot = () => page.evaluate(() => window.__stationDebug.snapshot());
    // Derive the viewer's horizontal direction from the rendered projection,
    // independently of the scene's implementation of camera-facing greetings.
    const viewerDirection = () => page.evaluate(() => {
      const d = window.__stationDebug, origin = d.project([0, 0, 0]), x = d.project([1, 0, 0]), z = d.project([0, 0, 1]);
      const a = -(z.x - origin.x), b = x.x - origin.x, length = Math.hypot(a, b);
      return [a / length, 0, b / length];
    });
    const clickCharacter = async () => {
      const point = await page.evaluate(() => { const d = window.__stationDebug, p = d.snapshot().position; return d.project([p[0], p[1] + .75, p[2]]); });
      await page.mouse.click(point.x, point.y);
    };
    const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
    async function verifyGreeting(name, trigger = clickCharacter, expected) {
      expected ??= await viewerDirection();
      await trigger();
      const stopped = await snapshot();
      assert.equal(stopped.path.length, 0); assert.equal(stopped.speed, 0);
      await page.waitForFunction(expected => {
        const s = window.__stationDebug.snapshot();
        return s.state === 'greeting' && s.waveWeight > .8 && s.forward.reduce((sum, v, i) => sum + v * expected[i], 0) > .999;
      }, expected, { timeout: 5000 });
      await page.waitForTimeout(350);
      const waving = await snapshot(); assert(dot(waving.forward, expected) > .999);
      await page.screenshot({ path: path.join(output, `${name}.png`) });
      await page.waitForFunction(() => { const s = window.__stationDebug.snapshot(); return s.state === 'idle' && s.waveWeight < .02; }, null, { timeout: 10000 });
      const finished = await snapshot();
      assert(dot(finished.forward, expected) > .999, 'retain the viewer-facing heading after the clip finishes');
      assert(Math.hypot(...finished.position.map((v, i) => v - stopped.position[i])) < .002, 'greeting must stay in place');
      return { expected, forward: finished.forward };
    }
    await page.evaluate(() => {
      const stream = document.querySelector('canvas').captureStream(24), chunks = [];
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4500000 });
      window.__greetRecording = { stream, chunks, mimeType, recorder };
      recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); }; recorder.start(250);
    });
    const initial = await verifyGreeting('default-view');
    report.tests.push({ name: 'native character click turns toward the default viewer before waving and keeps the heading', pass: true, ...initial });
    await page.mouse.move(790, 350); await page.mouse.down(); await page.mouse.move(990, 350, { steps: 15 }); await page.mouse.up();
    await page.waitForTimeout(1100);
    const rotated = await verifyGreeting('rotated-view');
    assert(dot(initial.expected, rotated.expected) < .8, 'exercise a substantially different camera angle');
    report.tests.push({ name: 'another camera angle uses its new viewing direction', pass: true, ...rotated });
    const video = await page.evaluate(() => new Promise(resolve => {
      const { stream, chunks, mimeType, recorder } = window.__greetRecording;
      recorder.onstop = () => {
        stream.getTracks().forEach(track => track.stop());
        const reader = new FileReader(); reader.onload = () => resolve(reader.result.split(',')[1]); reader.readAsDataURL(new Blob(chunks, { type: mimeType }));
        delete window.__greetRecording;
      }; recorder.stop();
    }));
    fs.writeFileSync(path.join(output, 'greeting.webm'), Buffer.from(video, 'base64'));

    await page.evaluate(() => window.__stationDebug.camera('top')); await page.waitForTimeout(200);
    await verifyGreeting('top-view', () => page.getByRole('button', { name: '打个招呼', exact: true }).click());
    report.tests.push({ name: 'the top-view preset uses its defined horizontal viewing direction', pass: true });
    await page.evaluate(() => window.__stationDebug.camera('front')); await page.waitForTimeout(200);
    await page.getByRole('button', { name: '前往作品展示牌', exact: true }).click();
    await page.waitForFunction(() => window.__stationDebug.snapshot().state === 'walking');
    await page.waitForTimeout(400);
    await verifyGreeting('stop-walking');
    assert.equal((await snapshot()).interaction, null);
    assert.equal(await page.locator('.station-hotspot[aria-pressed="true"]').count(), 0);
    report.tests.push({ name: 'clicking the walking actor cancels the route and old prop-facing intent', pass: true });
    await page.mouse.move(790, 350); await page.mouse.down(); await page.mouse.move(990, 350, { steps: 15 }); await page.mouse.up();
    await page.waitForTimeout(1000);
    await page.evaluate(() => {
      [...document.querySelectorAll('button')].find(b => b.textContent.includes('打个招呼')).click();
      document.querySelector('[data-interaction="arcade"]').click();
    });
    await page.waitForFunction(() => window.__stationDebug.snapshot().state === 'walking');
    const moving = await snapshot(); await page.waitForTimeout(800); const later = await snapshot();
    assert(later.waveWeight < .05 && later.interaction === 'arcade');
    assert(Math.hypot(...later.position.map((v, i) => v - moving.position[i])) > .2);
    report.tests.push({ name: 'a new destination cancels a pending greeting turn', pass: true });
    await page.close();

    const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
    mobile.on('pageerror', error => report.errors.push(error.message));
    await mobile.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
    await mobile.waitForFunction(() => window.__stationDebug?.snapshot());
    const point = await mobile.evaluate(() => { const d = window.__stationDebug, p = d.snapshot().position; return d.project([p[0], p[1] + .75, p[2]]); });
    await mobile.mouse.click(point.x, point.y);
    await mobile.waitForFunction(() => { const s = window.__stationDebug.snapshot(); return s.state === 'greeting' && s.waveWeight > .8; });
    await mobile.screenshot({ path: path.join(output, 'mobile.png') });
    report.tests.push({ name: 'native character greeting works on the mobile layout', pass: true });
    await mobile.close(); assert.deepEqual(report.errors, []);
  } catch (error) { report.failure = error.stack; process.exitCode = 1; }
  finally { fs.writeFileSync(path.join(output, 'test-report.json'), JSON.stringify(report, null, 2)); await browser.close(); console.log(JSON.stringify(report, null, 2)); }
})();

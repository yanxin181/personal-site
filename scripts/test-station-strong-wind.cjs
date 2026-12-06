const { chromium } = require('../node_modules/playwright');
const ts = require('../node_modules/typescript');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const output = path.resolve(__dirname, '../../output/station-strong-wind-20261203');
fs.mkdirSync(output, { recursive: true });

(async () => {
  const report = { tests: [], errors: [] };
  // Check the public timing contract across many events, independently of
  // browser frame rate. The rendered test below observes their actual effect.
  const source = fs.readFileSync(path.resolve(__dirname, '../src/three/stationWindGust.ts'), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const testModule = { exports: {} }; new Function('exports', 'module', compiled)(testModule.exports, testModule);
  const sampleGust = testModule.exports.sampleStationGust;
  const events = []; let previous = sampleGust(18), maxStep = 0;
  for (let elapsed = 0; elapsed < 600; elapsed += .02) {
    const state = sampleGust(18 + elapsed);
    assert(state.amount >= 0 && state.amount <= 1);
    maxStep = Math.max(maxStep, Math.abs(state.amount - previous.amount));
    if (state.active && !previous.active) events.push({ start: elapsed, duration: state.duration });
    previous = state;
  }
  assert(Math.abs(events[0].start - 6) < .03, 'the first gust must start at six seconds');
  events.forEach((event, i) => {
    assert(event.duration >= 9 && event.duration <= 12);
    if (i) {
      const rest = event.start - events[i - 1].start - events[i - 1].duration;
      assert(Math.abs(rest - 15) < .04, 'rest must last fifteen seconds after the preceding gust ends');
    }
  });
  assert(maxStep < .04, 'the wind envelope must ease in and out');
  report.tests.push({ name: 'occasional gust timing and smooth transitions', pass: true, events: events.length, firstStart: events[0].start, maxStep });

  const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--ignore-gpu-blocklist'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
    page.on('pageerror', error => report.errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') report.errors.push(message.text()); });
    await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__stationDebug?.wind().strongGust);
    const sample = () => page.evaluate(() => window.__stationDebug.wind());
    const history = []; let recording = false, pauseChecked = false, strongShot = false, quietShot = false;
    // Observe a real quiet → gust → recovery sequence, rather than forcing the
    // wind uniform or increasing playback speed for the acceptance recording.
    while (true) {
      const state = await sample(), elapsed = state.time - 18;
      history.push(state);
      assert(Math.hypot(...state.rootOffset) < 1e-9, 'tree roots must remain pinned');
      if (!quietShot && elapsed >= 3) { await page.screenshot({ path: path.join(output, 'quiet.png') }); quietShot = true; }
      if (!recording && elapsed >= 4) {
        await page.evaluate(() => {
          const stream = document.querySelector('canvas').captureStream(24), chunks = [];
          const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
          const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4500000 });
          window.__gustRecording = { stream, chunks, mimeType, recorder };
          recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); }; recorder.start(250);
        });
        recording = true;
      }
      if (!pauseChecked && elapsed < 3) {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.waitForFunction(() => window.__stationDebug.wind().reducedMotion);
        const paused = await sample(); await page.waitForTimeout(350); assert.deepEqual(await sample(), paused);
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await page.waitForFunction(t => window.__stationDebug.wind().time > t, paused.time);
        pauseChecked = true;
      }
      if (!strongShot && elapsed > 12) { await page.screenshot({ path: path.join(output, 'strong.png') }); strongShot = true; }
      if (elapsed >= 24) break;
      await page.waitForTimeout(300);
    }
    assert(recording && pauseChecked && strongShot);
    await page.screenshot({ path: path.join(output, 'recovery.png') });
    const video = await page.evaluate(() => new Promise(resolve => {
      const { stream, chunks, mimeType, recorder } = window.__gustRecording;
      recorder.onstop = () => {
        stream.getTracks().forEach(track => track.stop());
        const reader = new FileReader(); reader.onload = () => resolve(reader.result.split(',')[1]); reader.readAsDataURL(new Blob(chunks, { type: mimeType }));
        delete window.__gustRecording;
      }; recorder.stop();
    }));
    fs.writeFileSync(path.join(output, 'strong-wind.webm'), Buffer.from(video, 'base64'));
    fs.writeFileSync(path.join(output, 'motion-samples.json'), JSON.stringify(history));
    const quiet = history.filter(s => s.time >= 18.5 && s.time <= 23);
    const strong = history.filter(s => s.strongGust.amount > .7);
    const cloud = history.filter(s => s.strongGust.amount > .25);
    const rate = samples => (samples.at(-1).released - samples[0].released) / (samples.at(-1).time - samples[0].time);
    const speed = samples => {
      const petals = samples.flatMap(s => s.particles.filter(p => p.id && !p.landed && p.age > 1));
      return petals.reduce((sum, p) => sum + Math.hypot(...p.velocity), 0) / petals.length;
    };
    const descent = samples => {
      const petals = samples.flatMap(s => s.particles.filter(p => p.id && !p.landed && p.age > 1));
      return petals.reduce((sum, p) => sum - p.velocity[1], 0) / petals.length;
    };
    const metrics = { quietRate: rate(quiet), strongRate: rate(cloud), quietSpeed: speed(quiet), strongSpeed: speed(strong),
      quietDescent: descent(quiet), strongDescent: descent(strong), quietCount: Math.max(...quiet.map(s => s.activePetals)), strongCount: Math.max(...cloud.map(s => s.activePetals)) };
    assert(metrics.strongRate > metrics.quietRate * 1.7, 'strong wind should shed more petals');
    assert(metrics.strongSpeed > metrics.quietSpeed * 1.3, 'airborne petals should move faster');
    assert(metrics.strongDescent > metrics.quietDescent * 1.3, 'petals should descend faster as requested');
    assert(metrics.strongCount > metrics.quietCount * 1.2, 'the cloud should become visibly fuller');
    assert(history.at(-1).strongGust.amount === 0, 'the gust must return to a breeze');
    report.tests.push({ name: 'rendered gust increases shedding, speed and cloud density', pass: true, metrics });
    const previousPath = path.resolve(output, '../station-strong-wind-20261202/test-report.json');
    if (fs.existsSync(previousPath)) {
      const previous = JSON.parse(fs.readFileSync(previousPath)).tests.find(t => t.metrics)?.metrics;
      if (previous) {
        assert(metrics.strongSpeed > previous.strongSpeed * 1.15, 'the revised gust must be stronger than the previous version');
        assert(metrics.strongCount > previous.strongCount, 'the revised gust should carry more petals');
        report.tests.push({ name: 'revised wind is faster and denser than the previous recording', pass: true, previousSpeed: previous.strongSpeed, currentSpeed: metrics.strongSpeed });
      }
    }
    report.tests.push({ name: 'gust fades, roots stay pinned and reduced motion freezes the full event', pass: true });
    assert.deepEqual(history[0].direction, history.at(-1).direction);
    await page.close();
    const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
    mobile.on('pageerror', error => report.errors.push(error.message));
    await mobile.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
    await mobile.waitForFunction(() => window.__stationDebug?.wind().count === 26);
    await mobile.screenshot({ path: path.join(output, 'mobile.png') });
    assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    report.tests.push({ name: 'mobile preserves the smaller bounded pool and layout', pass: true });
    await mobile.close(); assert.deepEqual(report.errors, []);
  } catch (error) { report.failure = error.stack; process.exitCode = 1; }
  finally { fs.writeFileSync(path.join(output, 'test-report.json'), JSON.stringify(report, null, 2)); await browser.close(); console.log(JSON.stringify(report, null, 2)); }
})();

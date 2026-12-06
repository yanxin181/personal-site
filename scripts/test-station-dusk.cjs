const { chromium } = require('../node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const output = path.resolve(__dirname, '../../output/atmosphere-reflections-20261201');
fs.mkdirSync(output, { recursive: true });

async function run() {
  const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--ignore-gpu-blocklist'] });
  const report = { tests: [], errors: [] };
  try {
    const context = await browser.newContext({ viewport: { width: 1536, height: 1024 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.on('pageerror', error => report.errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') report.errors.push(message.text()); });
    await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__stationDebug);
    await page.waitForTimeout(200);
    const current = await page.screenshot({ path: path.join(output, 'overview.png') });
    const palette = await page.evaluate(async bytes => {
      const image = new Image(); image.src = 'data:image/png;base64,' + bytes; await image.decode();
      const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height;
      const ctx = canvas.getContext('2d'); ctx.drawImage(image, 0, 0);
      function mean(rect) {
        const pixels = ctx.getImageData(...rect).data, sum = [0, 0, 0];
        for (let i = 0; i < pixels.length; i += 4) for (let c = 0; c < 3; c++) sum[c] += pixels[i + c] / 255;
        return sum.map(value => value / (pixels.length / 4));
      }
      return { sky: mean([700, 30, 60, 40]), window: mean([306, 430, 20, 50]), roof: mean([460, 230, 50, 30]) };
    }, current.toString('base64'));
    assert(palette.sky[2] - palette.sky[0] > .07, 'dusk sky must read blue-violet');
    assert(palette.window[0] - palette.window[2] > .2, 'interior must stay distinctly warm');
    assert(palette.roof[0] > palette.sky[0] + .2, 'station should remain separated from distant sky');
    report.tests.push({ name: 'cool dusk backdrop and warm windows retain readable station contrast', pass: true, palette });

    const beforeLighting = fs.readFileSync(path.join(output, 'before.png'));
    const lighting = await page.evaluate(async images => {
      const areas = { roof: [420, 130, 150, 75], warm: [415, 780, 60, 35], cool: [1260, 780, 60, 35], skyLight: [800, 60, 60, 35], skyDark: [1490, 430, 35, 35], rail: [230, 947, 200, 45] };
      const result = {};
      for (const [name, bytes] of Object.entries(images)) {
        const image = new Image(); image.src = 'data:image/png;base64,' + bytes; await image.decode();
        const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height;
        const ctx = canvas.getContext('2d'); ctx.drawImage(image, 0, 0); result[name] = {};
        for (const [area, rect] of Object.entries(areas)) {
          const pixels = ctx.getImageData(...rect).data, values = [];
          for (let i = 0; i < pixels.length; i += 4) values.push((.2126 * pixels[i] + .7152 * pixels[i + 1] + .0722 * pixels[i + 2]) / 255);
          values.sort((a, b) => a - b);
          result[name][area] = { mean: values.reduce((a, b) => a + b, 0) / values.length, p95: values[Math.floor(values.length * .95)] };
        }
      }
      return result;
    }, { before: beforeLighting.toString('base64'), current: current.toString('base64') });
    // Compare the same material regions and framing to the pre-change page.
    // This checks light separation, not whether implementation constants match.
    assert(lighting.current.roof.mean < lighting.before.roof.mean * .9);
    assert(lighting.current.roof.mean > lighting.before.roof.mean * .55, 'unlit architecture must remain readable');
    assert(lighting.current.warm.mean - lighting.current.cool.mean > (lighting.before.warm.mean - lighting.before.cool.mean) * 1.5);
    assert(lighting.current.skyLight.mean - lighting.current.skyDark.mean > .04);
    assert(lighting.current.rail.p95 > lighting.before.rail.p95 * 1.1);
    assert(lighting.current.rail.mean < lighting.before.rail.mean, 'rail highlights must not brighten the whole foreground');
    report.tests.push({ name: 'darker ambient surfaces, stronger local warm pools, uneven sky and isolated rail glints', pass: true, lighting });

    const overviewOpacity = await page.evaluate(() => window.__stationDebug.scenery().opacity);
    await page.getByRole('button', { name: '跟随角色', exact: true }).click();
    await page.waitForFunction(() => window.__stationDebug.scenery().opacity === 0);
    await page.screenshot({ path: path.join(output, 'follow.png') });
    await page.getByRole('button', { name: '返回全景', exact: true }).click();
    await page.waitForFunction(value => Math.abs(window.__stationDebug.scenery().opacity - value) < .005, overviewOpacity);
    report.tests.push({ name: 'foreground clears character close-ups and returns in overview', pass: true });

    async function buffersMatch() {
      await page.waitForFunction(() => {
        const info = window.__stationDebug.atmosphere(), canvas = document.querySelector('canvas');
        // Wait for ResizeObserver to apply the new layout, not just for two
        // buffers that may both still have their previous viewport dimensions.
        const host = document.querySelector('.scene-host'), ratio = Math.min(devicePixelRatio, 2);
        const width = Math.floor(host.clientWidth * ratio), height = Math.floor(host.clientHeight * ratio);
        return info.bufferWidth === width && info.bufferHeight === height && canvas.width === width && canvas.height === height;
      });
      return page.evaluate(() => window.__stationDebug.atmosphere());
    }
    const desktop = await buffersMatch();
    await page.setViewportSize({ width: 390, height: 844 });
    const mobile = await buffersMatch();
    assert.equal(mobile.bufferWidth, 390); assert.equal(mobile.bufferHeight, 844);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await page.screenshot({ path: path.join(output, 'mobile.png') });
    report.tests.push({ name: 'postprocessing buffers resize with desktop and mobile canvas', pass: true, desktop, mobile });

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForFunction(() => window.__stationDebug.atmosphere().reducedMotion);
    const paused = await page.evaluate(() => window.__stationDebug.atmosphere().elapsed);
    await page.waitForTimeout(250);
    assert.equal(await page.evaluate(() => window.__stationDebug.atmosphere().elapsed), paused);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.waitForFunction(value => window.__stationDebug.atmosphere().elapsed > value + .03, paused);
    report.tests.push({ name: 'air drift responds to reduced-motion changes without restarting scene', pass: true });

    const cleanup = await page.evaluate(async () => {
      const source = await (await fetch('/src/three/createStationScene.ts')).text();
      const threeUrl = source.match(/from ["']([^"']*\/three\.js[^"']*)["']/)[1];
      const T = await import(threeUrl);
      const { createStationScene } = await import('/src/three/createStationScene.ts');
      const savedDebug = window.__stationDebug, counts = { canvas: 0, program: 0, target: 0, texture: 0, material: 0, observer: 0, motionAdded: 0, motionRemoved: 0 };
      const restorers = [];
      function track(prototype, method, name) {
        const original = prototype[method];
        prototype[method] = function (...args) { counts[name]++; return original.apply(this, args); };
        restorers.push(() => { prototype[method] = original; });
      }
      // WebGLRenderer.dispose is an instance closure. Observe actual canvas
      // removal and GPU program deletion rather than a shadowed prototype hook.
      track(HTMLCanvasElement.prototype, 'remove', 'canvas'); track(WebGL2RenderingContext.prototype, 'deleteProgram', 'program');
      track(T.WebGLRenderTarget.prototype, 'dispose', 'target');
      track(T.Texture.prototype, 'dispose', 'texture'); track(T.Material.prototype, 'dispose', 'material');
      track(ResizeObserver.prototype, 'disconnect', 'observer');
      const matchMedia = window.matchMedia;
      window.matchMedia = function (query) {
        const media = matchMedia.call(this, query);
        if (query.includes('prefers-reduced-motion')) {
          const add = media.addEventListener.bind(media), remove = media.removeEventListener.bind(media);
          media.addEventListener = (...args) => { counts.motionAdded++; return add(...args); };
          media.removeEventListener = (...args) => { counts.motionRemoved++; return remove(...args); };
        }
        return media;
      };
      restorers.push(() => { window.matchMedia = matchMedia; });
      const host = document.createElement('div'); host.style.cssText = 'position:fixed;left:-9999px;width:320px;height:240px'; document.body.append(host);
      let scene;
      try {
        scene = await createStationScene(host, () => {});
        // Let the scene actually allocate shader programs and render targets
        // before measuring their release on unmount.
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const before = { ...counts };
        scene.dispose(); const afterFirst = { ...counts }; scene.dispose();
        const delta = Object.fromEntries(Object.keys(counts).map(key => [key, counts[key] - before[key]]));
        const secondDelta = Object.fromEntries(Object.keys(counts).map(key => [key, counts[key] - afterFirst[key]]));
        return { delta, secondDelta, motionAdded: counts.motionAdded, remainingCanvases: host.querySelectorAll('canvas').length, remainingButtons: host.querySelectorAll('.station-hotspot').length };
      } finally {
        scene?.dispose(); restorers.reverse().forEach(restore => restore()); host.remove(); window.__stationDebug = savedDebug;
      }
    });
    assert.equal(cleanup.remainingCanvases, 0); assert.equal(cleanup.remainingButtons, 0);
    assert.equal(cleanup.delta.canvas, 1); assert(cleanup.delta.program > 0);
    assert(Object.values(cleanup.secondDelta).every(value => value === 0), 'dispose must be idempotent');
    assert(cleanup.delta.target >= 12 && cleanup.delta.texture >= 6 && cleanup.delta.material >= 10);
    assert.equal(cleanup.delta.observer, 1); assert.equal(cleanup.delta.motionRemoved, cleanup.motionAdded);
    report.tests.push({ name: 'scene disposal releases postprocessing, textures, materials and listeners once', pass: true, cleanup });
    await context.close();

    const retina = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    const retinaPage = await retina.newPage(); retinaPage.on('pageerror', error => report.errors.push(error.message));
    await retinaPage.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
    await retinaPage.waitForFunction(() => window.__stationDebug?.atmosphere().bufferWidth === 780);
    const info = await retinaPage.evaluate(() => window.__stationDebug.atmosphere());
    assert.equal(info.bufferHeight, 1688);
    report.tests.push({ name: 'high-DPI viewport keeps scene and bloom buffers at matching resolution', pass: true, info });
    await retina.close(); assert.deepEqual(report.errors, []);
  } catch (error) { report.failure = error.stack; throw error; }
  finally {
    fs.writeFileSync(path.join(output, 'atmosphere-test-report.json'), JSON.stringify(report, null, 2));
    await browser.close(); console.log(JSON.stringify(report, null, 2));
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });

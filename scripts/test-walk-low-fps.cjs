const { chromium } = require('../node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

async function run() {
  const browser = await chromium.launch({ headless: true,
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--ignore-gpu-blocklist'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
    // Deliberately deliver only ten animation frames per second. This catches
    // the old 50 ms simulation cap, which halved walking speed at this rate.
    await page.addInitScript(() => {
      // Batch callbacks onto a shared clock, as real RAF does. Independent
      // timers would measure an extra frame when the two samples straddle ticks.
      const pending = new Map();
      let nextId = 0;
      window.requestAnimationFrame = callback => { const id = ++nextId; pending.set(id, callback); return id; };
      window.cancelAnimationFrame = id => pending.delete(id);
      window.setInterval(() => {
        const callbacks = [...pending.values()]; pending.clear();
        const time = performance.now(); callbacks.forEach(callback => callback(time));
      }, 100);
    });
    await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__stationDebug);
    await page.evaluate(() => window.__stationDebug.camera('top'));
    const point = await page.evaluate(() => window.__stationDebug.project([2.1,.22255,2.5]));
    await page.mouse.click(point.x,point.y);
    await page.waitForFunction(() => window.__stationDebug.snapshot().state === 'walking');
    await page.waitForTimeout(500);
    const sample = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(time => resolve({ time, ...window.__stationDebug.snapshot() }))));
    const before = await sample();
    await page.waitForTimeout(1700);
    const after = await sample();
    const displacement = Math.hypot(after.position[0]-before.position[0],after.position[2]-before.position[2]);
    const speed = displacement / ((after.time-before.time)/1000);
    assert(Math.abs(speed - after.nominalSpeed) < after.nominalSpeed * .08, 'low FPS must preserve wall-clock walking speed: '+speed);
    const report = { pass:true, simulatedFPS:10, measuredSpeed:speed, targetSpeed:after.nominalSpeed };
    fs.writeFileSync(path.resolve(__dirname,'../../output/character-natural-walk-20261130/low-fps-test.json'),JSON.stringify(report,null,2));
    console.log(report);
  } finally { await browser.close(); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });

const { chromium } = require('../node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const output = path.resolve(__dirname, '../../output/viewfinder-applied-20261210');
fs.mkdirSync(output, { recursive: true });

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--mute-audio', '--ignore-gpu-blocklist'] });
  const report = { checks: [], errors: [] };
  try {
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
    page.on('pageerror', e => report.errors.push(e.message));
    await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__stationDebug);
    const dock = page.getByRole('complementary', { name: '场景控制' });
    const overview = dock.getByRole('button', { name: '返回全景', exact: true });
    const follow = dock.getByRole('button', { name: '跟随角色', exact: true });
    const lamp = () => page.locator('.focus-lamp').evaluate(el => ({ hue: el.getAttribute('data-hue'), strength: Number(getComputedStyle(el).getPropertyValue('--lamp-strength')), opacity: Number(getComputedStyle(el, '::after').opacity) }));
    const phase = value => page.waitForFunction(expected => document.querySelector('.scene-control-dock')?.getAttribute('data-focus-phase') === expected, value);
    assert.equal(await dock.locator('button').count(), 3);
    assert.equal(await page.getByRole('button', { name: '打个招呼', exact: true }).count(), 0);
    assert.equal(await overview.getAttribute('aria-pressed'), 'true');
    assert.equal((await lamp()).strength, 0);
    await page.waitForTimeout(250);
    assert.equal((await lamp()).strength, 0);
    report.checks.push('Only overview, follow and music remain; initial lamp stays off');

    const before = await dock.locator('.mode-button').evaluateAll(items => items.map(el => { const r = el.getBoundingClientRect(); return [r.x, r.width, r.height]; }));
    await follow.click();
    await phase('focus');
    assert(await page.evaluate(() => window.__stationDebug.snapshot().following));
    assert.equal(await follow.getAttribute('aria-pressed'), 'true');
    await phase('confirm');
    const green = [];
    for (let i = 0; i < 3; i++) { green.push(await lamp()); await page.waitForTimeout(90); }
    assert(green.every(s => s.hue === 'green' && s.strength === 1 && s.opacity === 1), 'Green must remain solid');
    await page.screenshot({ path: path.join(output, 'green-confirmation.png') });
    await phase('rest');
    assert.equal((await lamp()).opacity, 0);
    assert.equal((await lamp()).strength, 0);
    const flowers = await dock.locator('.mode-button').evaluateAll(items => items.map(el => ({ selected: el.getAttribute('aria-pressed') === 'true', flower: getComputedStyle(el.querySelector('.mode-flower')).opacity })));
    assert(flowers.every(s => s.flower === (s.selected ? '1' : '0')));
    assert.deepEqual(await dock.locator('.mode-button').evaluateAll(items => items.map(el => { const r = el.getBoundingClientRect(); return [r.x, r.width, r.height]; })), before);
    report.checks.push('Real camera follows; selected flower changes without layout shift; green holds steady then goes off');

    await overview.click(); await page.waitForTimeout(100); await follow.click(); await page.waitForTimeout(80); await overview.click();
    await phase('rest');
    assert.equal(await overview.getAttribute('aria-pressed'), 'true');
    assert.equal(await page.evaluate(() => window.__stationDebug.snapshot().following), false);
    assert.equal((await lamp()).strength, 0);
    report.checks.push('Rapid switching ends on the last requested view without stale flashes');

    await follow.click();
    await page.mouse.move(800, 300); await page.mouse.wheel(0, -80);
    await page.waitForFunction(() => [...document.querySelectorAll('.mode-button')].every(el => el.getAttribute('aria-pressed') === 'false'));
    assert.equal(await page.evaluate(() => window.__stationDebug.snapshot().following), false);
    assert.equal((await lamp()).strength, 0);
    report.checks.push('Manual zoom leaves preset selection and cancels the lamp sequence');

    await page.emulateMedia({ reducedMotion: 'reduce' }); await overview.click();
    assert.equal((await lamp()).strength, 0);
    assert.equal(await dock.getAttribute('data-focus-phase'), 'idle');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await follow.focus(); await page.keyboard.press('Enter'); await phase('rest');
    assert.equal(await follow.getAttribute('aria-pressed'), 'true');
    await page.getByRole('button', { name: '关闭背景音乐', exact: true }).click();
    assert(await page.getByRole('button', { name: '开启背景音乐', exact: true }).isVisible());
    assert(await page.locator('audio').evaluate(audio => audio.paused));
    await overview.click(); await phase('rest');
    assert(await page.locator('audio').evaluate(audio => audio.paused), 'Camera controls must not re-enable music');
    report.checks.push('Keyboard selection, reduced motion and single-click music toggling remain functional');

    const overlaps = (a, b) => a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
    for (const [width, height] of [[1600,900],[1280,800],[1241,800],[1024,768],[780,750],[390,844],[320,700]]) {
      await page.setViewportSize({ width, height }); await page.waitForTimeout(120);
      const boxes = await page.evaluate(() => {
        const box = el => { const r = el.getBoundingClientRect(); return { x:r.x, y:r.y, width:r.width, height:r.height }; };
        return { dock:box(document.querySelector('.scene-tools')), guide:box(document.querySelector('.scene-guide')), buttons:[...document.querySelectorAll('.scene-tools button')].map(box), overflow:document.documentElement.scrollWidth>innerWidth };
      });
      assert(!boxes.overflow, `${width}: horizontal overflow`);
      assert(!overlaps(boxes.dock, boxes.guide), `${width}: controls overlap guide`);
      assert(boxes.buttons.every(b => b.width >= 43.9 && b.height >= 43.9 && b.x >= 0 && b.x+b.width <= width && b.y+b.height <= height), `${width}: button target size or bounds`);
      if (width === 1600 || width <= 390) await page.screenshot({ path:path.join(output, `applied-${width}.png`) });
    }
    report.checks.push('Controls fit seven viewport sizes, with 44px targets and no guide overlap');
    assert.deepEqual(report.errors, []);
  } catch (error) { report.failure = error.stack; process.exitCode = 1; }
  finally { fs.writeFileSync(path.join(output, 'controls-checks.json'), JSON.stringify(report, null, 2)); await browser.close(); console.log(JSON.stringify(report, null, 2)); }
})();

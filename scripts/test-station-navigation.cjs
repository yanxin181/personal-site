const { chromium } = require('../node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const output = path.resolve(__dirname, '../../output/navigation-20261207');
fs.mkdirSync(output, { recursive: true });
const destinations = ['https://magic-castle-h5.yanxin1813.workers.dev/', 'https://github.com/yanxin181?tab=repositories'];

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--mute-audio', '--ignore-gpu-blocklist'] });
  const report = { tests: [], errors: [] };
  try {
    const page = await browser.newPage({ viewport: { width: 2002, height: 994 } });
    page.on('pageerror', error => report.errors.push(error.message));
    const departures = [];
    await page.exposeFunction('__navDeparture', value => departures.push(value));
    await page.addInitScript(() => window.addEventListener('beforeunload', () => {
      if (window.__stationDebug) window.__navDeparture({ actor: window.__stationDebug.snapshot(), cinematic: window.__stationDebug.arcadeTransition() });
    }));
    for (const url of destinations) await page.route(url, route => route.fulfill({ contentType: 'text/html', body: '<title>Navigation destination verified</title>' }));
    const ready = async () => {
      await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
      await page.waitForFunction(() => window.__stationDebug);
    };
    await ready();
    const nav = page.getByRole('navigation', { name: '主导航', exact: true });
    assert.equal(await nav.getByRole('link', { name: '玩游戏', exact: true }).getAttribute('href'), destinations[0]);
    assert.equal(await nav.getByRole('link', { name: 'GitHub', exact: true }).getAttribute('href'), destinations[1]);
    assert(await nav.getByRole('button', { name: '简历（整理中）', exact: true }).isDisabled());
    assert.equal(await nav.getByRole('button', { name: '简历（整理中）', exact: true }).getAttribute('title'), '简历整理中');
    report.tests.push({ name: 'three text entries have exact destinations and an explicitly unavailable resume', pass: true });

    function overlap(a, b) { return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y; }
    for (const [width, height, name] of [[2002,994,'desktop-wide'],[1440,900,'desktop'],[1024,768,'tablet'],[780,750,'compact-desktop'],[390,844,'mobile'],[320,700,'mobile-small']]) {
      await page.setViewportSize({ width, height }); await page.waitForTimeout(150);
      const boxes = await page.evaluate(() => {
        const box = selector => { const b = document.querySelector(selector).getBoundingClientRect(); return { x:b.x,y:b.y,width:b.width,height:b.height }; };
        return { nav:box('.primary-nav'),brand:box('.brand'),dock:box('.scene-tools'),guide:box('.scene-guide'),
          targets:[...document.querySelectorAll('.primary-nav a,.primary-nav button,.camera-controls button')].filter(e=>e.getBoundingClientRect().height>0).map(e=>({label:e.textContent.trim()||e.getAttribute('aria-label'),...boxElement(e)})),
          overflow:document.documentElement.scrollWidth > innerWidth };
        function boxElement(e) { const b=e.getBoundingClientRect();return {x:b.x,y:b.y,width:b.width,height:b.height}; }
      });
      assert(!boxes.overflow, `${name}: horizontal overflow`);
      assert(!overlap(boxes.nav, boxes.brand), `${name}: header overlap`);
      assert(!overlap(boxes.dock, boxes.guide), `${name}: dock overlaps guide`);
      assert(boxes.dock.x >= 0 && boxes.dock.x + boxes.dock.width <= width);
      assert(boxes.dock.y + boxes.dock.height <= height && boxes.dock.y > height / 2);
      assert(boxes.targets.every(b => b.width >= 43.9 && b.height >= 43.9 && b.x >= 0 && b.x+b.width <= width), `${name}: touch target bounds`);
      await page.screenshot({ path:path.join(output, `${name}.png`) });
      report.tests.push({ name:`${name}: navigation, guide and lower-right controls fit without overlapping`, pass:true, boxes });
    }
    await page.setViewportSize({ width:1440, height:900 });
    // ResizeObserver updates the orthographic framing on its next delivery.
    // Capture the desktop baseline only after the mobile zoom has been reset.
    await page.waitForFunction(()=>Math.abs(window.__stationDebug.arcadeTransition().zoom-1.2185)<.001);
    const initial = await page.evaluate(() => window.__stationDebug.interactions().map(p=>window.__stationDebug.project(p.destination)));
    await page.getByRole('button', { name:'跟随角色',exact:true }).click();
    await page.waitForFunction(()=>window.__stationDebug.snapshot().following);
    await page.getByRole('button', { name:'返回全景',exact:true }).click();
    await page.waitForFunction(expected=>window.__stationDebug.interactions().every((p,i)=>{const q=window.__stationDebug.project(p.destination);return Math.hypot(q.x-expected[i].x,q.y-expected[i].y)<.7}),initial);
    await page.getByRole('button', { name:'关闭背景音乐',exact:true }).click();
    await page.getByRole('button', { name:'打个招呼',exact:true }).click();
    await page.waitForFunction(()=>['turning','greeting'].includes(window.__stationDebug.snapshot().state));
    assert(await page.locator('audio').evaluate(a=>a.paused));
    report.tests.push({ name:'relocated follow, overview, greeting and music controls retain their behavior',pass:true });

    await ready();
    await page.getByRole('link', { name:'玩游戏',exact:true }).click();
    await page.waitForURL(destinations[0]);
    assert.equal(departures.at(-1).actor.interaction,null);
    assert.equal(departures.at(-1).actor.path.length,0);
    assert.equal(departures.at(-1).cinematic.active,false);
    report.tests.push({ name:'header game link opens without an actor approach or 3D camera cinematic',pass:true });
    await ready();
    const github=page.getByRole('link',{name:'GitHub',exact:true});
    await github.focus(); await page.keyboard.press('Enter');
    await page.waitForURL(destinations[1]);
    assert.equal(departures.at(-1).actor.interaction,null);
    report.tests.push({ name:'GitHub supports native keyboard navigation to the supplied repository page',pass:true });
    assert.deepEqual(report.errors,[]);
  } catch(error) { report.failure=error.stack; throw error; }
  finally { fs.writeFileSync(path.join(output,'test-report.json'),JSON.stringify(report,null,2));await browser.close();console.log(JSON.stringify(report,null,2)); }
})().catch(error=>{console.error(error);process.exitCode=1});

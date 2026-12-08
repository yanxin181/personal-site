const { chromium } = require('../node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const output = path.resolve(__dirname, '../../output/shared-navigation-transition-20261207');
fs.mkdirSync(output, { recursive:true });
const game = 'https://magic-castle-h5.yanxin1813.workers.dev/';
const github = 'https://github.com/yanxin181?tab=repositories';

(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--mute-audio','--ignore-gpu-blocklist']});
  const report={tests:[],errors:[]};
  try{
    async function setup({mobile=false,reduced=false,resume=false,brokenScene=false}={}){
      const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:900},reducedMotion:reduced?'reduce':'no-preference'});
      if(resume) await context.route('**/src/data/siteLinks.ts*',route=>route.fulfill({contentType:'application/javascript',body:`export const siteLinks={game:${JSON.stringify(game)},github:${JSON.stringify(github)},resume:'/test-resume.pdf'}` }));
      if(brokenScene) await context.route('**/models/*.glb',route=>route.abort());
      const page=await context.newPage(),departures=[];
      page.on('pageerror',e=>report.errors.push(e.message));
      await page.exposeFunction('__sharedDeparture',v=>departures.push(v));
      await page.addInitScript(()=>{
        window.__sharedFrames=[];
        function sample(){const overlay=document.querySelector('.arcade-transition');if(overlay)window.__sharedFrames.push({time:performance.now(),text:overlay.querySelector('p').textContent,opacity:Number(getComputedStyle(overlay).opacity),volume:document.querySelector('audio').volume,scene:window.__stationDebug?.snapshot(),zoom:window.__stationDebug?.arcadeTransition().zoom});requestAnimationFrame(sample)}
        requestAnimationFrame(sample);
        window.addEventListener('beforeunload',()=>{
          const music=document.querySelector('[data-music-control]');
          // The destination stub also receives init scripts; only the station
          // owns music controls and should contribute a departure snapshot.
          if(music)window.__sharedDeparture({frames:window.__sharedFrames,enabled:music.getAttribute('aria-pressed')});
        });
      });
      for(const url of [game,github,'http://127.0.0.1:5173/test-resume.pdf'])await page.route(url,route=>route.fulfill({contentType:'text/html',body:'<body style="background:#29223f"><title>Destination verified</title></body>'}));
      await page.goto('http://127.0.0.1:5173/',{waitUntil:'networkidle'});
      if(!brokenScene)await page.waitForFunction(()=>window.__stationDebug);
      return {context,page,departures};
    }
    function verify(departure,label,minimum){
      const a=departure.frames;assert(a.length>4);assert(a.every(f=>f.text===label));
      assert(a.some(f=>f.opacity>0&&f.opacity<1));assert.equal(a.at(-1).opacity,1);assert.equal(a.at(-1).volume,0);
      assert(a.at(-1).time-a[0].time>=minimum);
      const poses=a.filter(f=>f.scene);if(poses.length){assert(poses.every(f=>Math.abs(f.zoom-poses[0].zoom)<.001));assert(poses.every(f=>JSON.stringify(f.scene.position)===JSON.stringify(poses[0].scene.position)));}
    }
    for(const [label,text,url] of [['玩游戏','正在进入试玩',game],['GitHub','正在打开 GitHub',github]]){
      const {context,page,departures}=await setup();
      const link=page.getByRole('link',{name:label,exact:true});
      await link.focus();await page.keyboard.press('Enter');
      await page.waitForFunction(()=>{const e=document.querySelector('.arcade-transition');return e&&Number(getComputedStyle(e).opacity)===1});
      await page.screenshot({path:path.join(output,label==='GitHub'?'github-overlay.png':'game-overlay.png')});
      await page.waitForURL(url);assert.equal(departures.length,1);verify(departures[0],text,650);
      report.tests.push({name:`${label}: shared fade, target-specific message, still camera/actor, sound fade and one navigation`,pass:true});
      await page.goBack({waitUntil:'networkidle'});await page.waitForSelector('.primary-nav');
      assert.equal(await page.locator('.arcade-transition').count(),0);assert(Math.abs(await page.locator('audio').evaluate(a=>a.volume)-.24)<.001);
      report.tests.push({name:`${label}: browser Back restores the station`,pass:true});await context.close();
    }
    {
      const {context,page,departures}=await setup();
      const link=page.getByRole('link',{name:'GitHub',exact:true});await link.focus();await page.keyboard.press('Enter');
      await page.waitForSelector('.arcade-transition');await page.keyboard.press('Escape');
      await page.waitForFunction(()=>!document.querySelector('.arcade-transition'));
      assert(await link.evaluate(e=>document.activeElement===e));
      await page.waitForTimeout(1000);assert.equal(departures.length,0);
      assert(Math.abs(await page.locator('audio').evaluate(a=>a.volume)-.24)<.001);
      await page.getByRole('button',{name:'跟随角色',exact:true}).click();await page.waitForFunction(()=>window.__stationDebug.snapshot().following);
      report.tests.push({name:'Escape cancels pending navigation, restores source focus, sound and scene controls',pass:true});await context.close();
    }
    {
      const {context,page,departures}=await setup({mobile:true});
      await page.getByRole('button',{name:'关闭背景音乐',exact:true}).click();
      await page.getByRole('link',{name:'GitHub',exact:true}).click();
      const cancel=page.getByRole('button',{name:'取消跳转',exact:true});await cancel.waitFor();
      const box=await cancel.boundingBox();assert(box.height>=44);await cancel.click();
      await page.waitForTimeout(1000);assert.equal(departures.length,0);assert(await page.locator('audio').evaluate(a=>a.paused));
      assert.equal(await page.getByRole('button',{name:'开启背景音乐',exact:true}).getAttribute('aria-pressed'),'false');
      report.tests.push({name:'mobile cancel is at least 44px and preserves intentionally disabled music',pass:true});await context.close();
    }
    {
      // Fixture enables the future resume destination without changing the real
      // unavailable entry or inventing a resume file in the product.
      const {context,page,departures}=await setup({resume:true,reduced:true});
      await page.getByRole('link',{name:'简历',exact:true}).click();await page.waitForURL('http://127.0.0.1:5173/test-resume.pdf');
      verify(departures[0],'正在打开简历',350);
      report.tests.push({name:'configured resume automatically uses the shared overlay; reduced motion uses a shorter fade',pass:true});await context.close();
    }
    {
      const {context,page,departures}=await setup({brokenScene:true});
      await page.getByRole('link',{name:'GitHub',exact:true}).click();await page.waitForURL(github);verify(departures[0],'正在打开 GitHub',650);
      report.tests.push({name:'header transitions also work independently of failed 3D initialization',pass:true});await context.close();
    }
    {
      const {context,page,departures}=await setup();
      await page.getByRole('button',{name:'前往游戏机',exact:true}).click();await page.waitForFunction(()=>window.__stationDebug.snapshot().speed>.05);
      await page.getByRole('link',{name:'GitHub',exact:true}).click();await page.waitForSelector('.arcade-transition');await page.keyboard.press('Escape');
      await page.waitForFunction(()=>{const s=window.__stationDebug.snapshot();return s.state==='idle'&&!s.path.length},null,{timeout:25000});
      await page.waitForTimeout(1500);assert.equal(departures.length,0);
      report.tests.push({name:'canceling a header transition cannot revive an older pending arcade redirect',pass:true});await context.close();
    }
    assert.deepEqual(report.errors,[]);
  }catch(error){report.failure=error.stack;throw error}
  finally{fs.writeFileSync(path.join(output,'test-report.json'),JSON.stringify(report,null,2));await browser.close();console.log(JSON.stringify(report,null,2))}
})().catch(error=>{console.error(error);process.exitCode=1});

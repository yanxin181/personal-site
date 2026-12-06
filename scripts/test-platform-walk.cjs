const { chromium } = require('../node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const output=path.resolve(process.env.WALK_QA_OUTPUT || path.join(__dirname,'../../output/character-natural-walk-20261130'));
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));

async function run(){
  const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--ignore-gpu-blocklist']});
  const report={tests:[],errors:[]};
  try{
    const page=await browser.newPage({viewport:{width:1440,height:960}});
    page.on('pageerror',error=>report.errors.push(error.message));
    await page.goto('http://127.0.0.1:5173/',{waitUntil:'networkidle',timeout:60000});
    await page.waitForFunction(()=>window.__stationDebug,null,{timeout:45000});
    const snapshot=()=>page.evaluate(()=>window.__stationDebug.snapshot());
    const project=point=>page.evaluate(point=>window.__stationDebug.project(point),point);
    const click=async point=>{const screen=await project(point);await page.mouse.click(screen.x,screen.y);};
    const canStand=point=>page.evaluate(point=>window.__stationDebug.canStand(point[0],point[2]),point);
    const initial=await snapshot();assert.equal(initial.state,'idle');
    assert(Math.abs(initial.nominalSpeed-.7488)<.001,'expected natural walking with the approved 20% speed increase');
    assert(Math.abs(initial.walkDuration-.875)<.0001);
    assert(Math.abs(initial.cycleDistance-.84)<.0001);
    assert(initial.idleWeight>.99&&initial.walkWeight===0);
    report.tests.push({name:'loads station, character and three animation clips',pass:true,initial});
    await page.screenshot({path:path.join(output,'station-overview.png')});

    const forbidden=[['railway',[0,.22255,-5.5]],['outside',[10,.22255,10]],['building',[-3.56,.22255,-1.43]],['bench',[.35,.22255,-1.05]],['board',[3.35,.22255,.25]],['railing',[2.25,.22255,-2.85]],['arcade',[-2.34,.22255,2.38]]];
    for(const [name,point] of forbidden)assert.equal(await canStand(point),false,name+' must be blocked');
    report.tests.push({name:'railway, edges, building, bench, signs and arcade excluded',pass:true});

    await page.evaluate(()=>window.__stationDebug.camera('top'));
    const invalid=await snapshot();await click([.35,.22255,-1.05]);
    const afterInvalid=await snapshot();assert.deepEqual(afterInvalid.path,[]);assert.deepEqual(afterInvalid.position,invalid.position);
    report.tests.push({name:'clicking occupied ground does not start movement',pass:true});

    const first=[1.3,.22255,2.8];assert.equal(await canStand(first),true);
    await click(first);
    await page.waitForFunction(()=>window.__stationDebug.snapshot().state==='walking',null,{timeout:6000});
    const moving=await snapshot();assert(moving.speed>0);assert(moving.walkWeight>0);
    assert(moving.path.length>0);report.tests.push({name:'ground click starts walking and the walk clip blends in',pass:true,moving});

    // A second real pointer click must replace the target while the character moves.
    const target=[2.1,.22255,2.5];assert.equal(await canStand(target),true);
    await click(target);
    await delay(100);
    const redirected=await snapshot();assert(redirected.path.length);assert(Math.abs(redirected.path.at(-1)[0]-target[0])<.04);
    report.tests.push({name:'mid-walk click updates destination',pass:true});
    const positions=[],clearances=[];let peakSpeed=0;
    const deadline=Date.now()+20000;
    while(Date.now()<deadline){
      const state=await snapshot();positions.push(state.position);
      peakSpeed=Math.max(peakSpeed,state.speed);
      const cycleSpeed=.84*1.03155/.875;
      assert(Math.abs(state.walkRate-state.speed/cycleSpeed)<.0001,'stride clock must track movement');
      clearances.push(await page.evaluate(()=>window.__stationDebug.footClearance()));
      assert.equal(await canStand(state.position),true,'character left navigable platform');
      if(state.state==='idle'&&!state.path.length)break;
      await delay(180);
    }
    const arrived=await snapshot();assert.equal(arrived.state,'idle');
    assert(Math.hypot(arrived.position[0]-target[0],arrived.position[2]-target[2])<.045);
    assert.equal(arrived.speed,0);await delay(500);assert((await snapshot()).walkWeight<.01);
    assert((await snapshot()).idleWeight>.99);
    assert(peakSpeed>.73&&peakSpeed<.76,'approved cruise speed must be reached');
    report.tests.push({name:'approved natural walking speed keeps the animation clock matched to the stride',pass:true,peakSpeed,minFootClearance:Math.min(...clearances)});
    report.tests.push({name:'arrives, stops and returns to Idle without leaving the platform',pass:true,positions:positions.length,arrived});

    await page.getByRole('button',{name:'跟随角色',exact:true}).click();await delay(1800);
    await page.screenshot({path:path.join(output,'station-character-closeup.png')});
    const head=[arrived.position[0],arrived.position[1]+1.0,arrived.position[2]];
    await click(head);
    await page.waitForFunction(()=>window.__stationDebug.snapshot().state==='greeting',null,{timeout:3000});
    await page.waitForFunction(()=>window.__stationDebug.snapshot().state==='idle',null,{timeout:10000});
    report.tests.push({name:'clicking the character plays a single greeting',pass:true});
    await click(first);
    await page.waitForFunction(()=>window.__stationDebug.snapshot().path.length>0,null,{timeout:3000});
    assert.equal((await snapshot()).following,true);
    await page.getByRole('button',{name:'打个招呼',exact:true}).click();
    await page.waitForFunction(()=>window.__stationDebug.snapshot().state==='greeting');
    assert.deepEqual((await snapshot()).path,[]);
    await page.waitForFunction(()=>window.__stationDebug.snapshot().state==='idle',null,{timeout:10000});
    report.tests.push({name:'follow mode survives destination clicks and greeting interrupts walking',pass:true});
    await page.evaluate(()=>window.__stationDebug.camera('top'));

    // Exercise A* using an actual target across the bench, rather than only a
    // straight unobstructed route. The sampled trajectory must remain valid.
    const cells=await page.evaluate(()=>window.__stationDebug.cells());
    const behind=cells.filter(point=>point[0]>-.2&&point[0]<1.0&&point[2]<-1.9&&point[2]>-2.5);
    let obstacleTarget;
    for(const point of behind){
      const route=await page.evaluate(point=>window.__stationDebug.pathTo(point[0],point[2]),point);
      if(route&&route.length>1){obstacleTarget=point;break;}
    }
    assert(obstacleTarget,'expected reachable destination beyond the bench');
    await click(obstacleTarget);
    await page.waitForFunction(()=>window.__stationDebug.snapshot().path.length>1,null,{timeout:5000});
    const detour=await snapshot();assert(detour.path.length>1);
    await page.screenshot({path:path.join(output,'station-path-top.png')});
    const routeDeadline=Date.now()+30000;let samples=0;
    while(Date.now()<routeDeadline){
      const state=await snapshot();samples++;
      assert.equal(await canStand(state.position),true,'obstacle route entered blocked ground');
      if(state.state==='idle'&&!state.path.length)break;
      await delay(180);
    }
    const beyond=await snapshot();assert.equal(beyond.state,'idle');
    assert(Math.hypot(beyond.position[0]-obstacleTarget[0],beyond.position[2]-obstacleTarget[2])<.045);
    report.tests.push({name:'routes around the bench and stops at the selected point',pass:true,waypoints:detour.path,samples});

    await page.getByRole('button',{name:'返回全景',exact:true}).click();await delay(1500);
    const beforeDrag=await snapshot();
    await page.mouse.move(720,450);await page.mouse.down();await page.mouse.move(810,480,{steps:10});await page.mouse.up();
    assert.deepEqual((await snapshot()).path,[]);assert.deepEqual((await snapshot()).position,beforeDrag.position);
    report.tests.push({name:'camera drag does not accidentally issue a walk command',pass:true});

    await page.setViewportSize({width:390,height:844});await delay(500);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await page.screenshot({path:path.join(output,'station-mobile.png')});
    report.tests.push({name:'narrow viewport retains usable controls without horizontal overflow',pass:true});
    assert.deepEqual(report.errors,[]);

    const failed=await browser.newPage();
    await failed.route('**/models/character.glb',route=>route.abort());
    await failed.goto('http://127.0.0.1:5173/',{waitUntil:'networkidle'});
    await failed.getByRole('button',{name:'重新加载'}).waitFor({state:'visible'});
    assert.equal(await failed.locator('canvas').count(),0);
    await failed.close();
    report.tests.push({name:'failed asset loading shows a retry action and releases the canvas',pass:true});
  }catch(error){report.failure=error.stack;throw error;}
  finally{fs.writeFileSync(path.join(output,'browser-test-report.json'),JSON.stringify(report,null,2));await browser.close();console.log(JSON.stringify(report,null,2));}
}
run().catch(error=>{console.error(error);process.exitCode=1});

const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const assert = require('node:assert/strict');
const { chromium } = require('../node_modules/playwright');

const root=path.resolve(__dirname,'../../output/character-ankle-20261130');
const swingMode=process.env.ANKLE_SWING_TEST==='1';
const finalMode=process.env.ANKLE_FINAL_TEST==='1';
const template=fs.readFileSync(path.resolve(__dirname,'../../output/character-walk-20261130/validate-walk.cjs'),'utf8');
const start=template.indexOf('const html = `')+'const html = `'.length;
let html=template.slice(start,template.indexOf('const checks=',start));
html=html.replace('已导出 GLB · Three.js 骨骼动画验证','脚踝修复对比 · 同样姿势，仅显示左脚')
  .replace('Walk 走路：正面与侧面；使用导出文件实际播放，无 Blender 脚本参与变形。','列：修复前 / 平滑过渡 / 较短过渡。行：静止 / 承重 / 抬脚。');
html+=`
const swingMode=${swingMode};
const finalMode=${finalMode};
const labels=${JSON.stringify(swingMode||finalMode?['修复前','仅修权重','权重 + 抬脚协调']:['修复前','平滑过渡','较短过渡'])};
const models=[gltf,await new GLTFLoader().loadAsync('/smooth.glb'),await new GLTFLoader().loadAsync('/compact.glb')];
const mixers=models.map(model=>new THREE.AnimationMixer(model.scene));
const skinned=models.map(model=>{let mesh;model.scene.traverse(o=>{if(o.isSkinnedMesh)mesh=o});return mesh});
const clips=models.map((model,i)=>THREE.AnimationClip.findByName(model.animations,swingMode&&i===2?'Walk_AnkleFlex':'Walk'));
for(const [i,model] of models.entries()){
 if(i)scene.add(model.scene);
 model.scene.traverse(o=>{if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material])m.clippingPlanes=[new THREE.Plane(new THREE.Vector3(1,0,0),-.02)]});
}
renderer.localClippingEnabled=true;
function setPose(i,name,time){
 if(swingMode&&i===2&&name==='Walk')name='Walk_AnkleFlex';
 const mixer=mixers[i];mixer.stopAllAction();
 const action=mixer.clipAction(THREE.AnimationClip.findByName(models[i].animations,name));
 action.reset().setLoop(THREE.LoopOnce,1);action.clampWhenFinished=true;action.play();mixer.setTime(time);
 models[i].scene.updateMatrixWorld(true);skinned[i].skeleton.update();
}
function footWeight(mesh,index){
 const joints=mesh.geometry.attributes.skinIndex,weights=mesh.geometry.attributes.skinWeight;
 let value=0;for(let j=0;j<4;j++)if(mesh.skeleton.bones[joints.getComponent(index,j)].name.startsWith('Foot'))value+=weights.getComponent(index,j);
 return value;
}
function edgeJump(mesh){
 const p=mesh.geometry.attributes.position,indices=mesh.geometry.index;let max=0;const seen=new Set();
 for(let i=0;i<indices.count;i+=3)for(let j=0;j<3;j++){
  const a=indices.getX(i+j),b=indices.getX(i+(j+1)%3),key=Math.min(a,b)+':'+Math.max(a,b);
  if(seen.has(key))continue;seen.add(key);
  if(p.getY(a)<.14||p.getY(a)>.24||p.getY(b)<.14||p.getY(b)>.24)continue;
  const distance=new THREE.Vector3().fromBufferAttribute(p,a).distanceTo(new THREE.Vector3().fromBufferAttribute(p,b));
  if(distance<.015)max=Math.max(max,Math.abs(footWeight(mesh,a)-footWeight(mesh,b)));
 }
 return max;
}
const report={variants:[]};
for(let variant=0;variant<3;variant++){
 const mesh=skinned[variant],source=skinned[0],position=mesh.geometry.attributes.position;
 const current={name:variant===2&&(swingMode||finalMode)?'flex':['before','smooth','compact'][variant],vertices:position.count,triangles:mesh.geometry.index.count/3,maxShortEdgeWeightJump:edgeJump(mesh),maxInfluences:0,minShoeHeight:Infinity,maxRestDifference:0,maxRigidSoleStretch:0,maxAnkleBend:0,geometryUnchanged:true,animationUnchanged:true,correctedWalkTracks:[]};
 for(const name of ['position','normal','uv']){
  const a=mesh.geometry.attributes[name],b=source.geometry.attributes[name];
  if(a.array.length!==b.array.length||a.array.some((v,i)=>Math.abs(v-b.array[i])>1e-7))current.geometryUnchanged=false;
 }
 for(const clip of models[0].animations){
  if(finalMode&&variant===2&&clip.name==='Walk')continue;
  const other=THREE.AnimationClip.findByName(models[variant].animations,clip.name);
  if(!other||Math.abs(other.duration-clip.duration)>1e-6||other.tracks.length!==clip.tracks.length)current.animationUnchanged=false;
  else for(let i=0;i<clip.tracks.length;i++)if(clip.tracks[i].values.length!==other.tracks[i].values.length||clip.tracks[i].values.some((v,j)=>Math.abs(v-other.tracks[i].values[j])>1e-6))current.animationUnchanged=false;
 }
 if(variant===2&&(swingMode||finalMode)){
  const before=clips[0],after=clips[2];
  for(let i=0;i<before.tracks.length;i++)if(before.tracks[i].values.some((v,j)=>Math.abs(v-after.tracks[i].values[j])>1e-6))current.correctedWalkTracks.push(after.tracks[i].name);
 }
 setPose(0,'Idle',0);setPose(variant,'Idle',0);
 for(let i=0;i<position.count;i++){
  const weights=mesh.geometry.attributes.skinWeight;
  current.maxInfluences=Math.max(current.maxInfluences,[0,1,2,3].filter(j=>weights.getComponent(i,j)>1e-7).length);
  if(position.getY(i)<.31){
   const a=mesh.getVertexPosition(i,new THREE.Vector3()).applyMatrix4(mesh.matrixWorld);
   const b=source.getVertexPosition(i,new THREE.Vector3()).applyMatrix4(source.matrixWorld);
   current.maxRestDifference=Math.max(current.maxRestDifference,a.distanceTo(b));
  }
 }
 const sole=[];for(let i=0;i<position.count;i+=3)if(position.getY(i)<.065&&position.getX(i)>.04)sole.push(i);
 const getBone=name=>models[variant].scene.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(name));
 const restForward={};
 for(const side of ['L','R'])restForward[side]=new THREE.Vector3(0,0,1).applyQuaternion(getBone('Foot.'+side).getWorldQuaternion(new THREE.Quaternion()).invert());
 for(let f=0;f<=32;f++){
  setPose(variant,'Walk',clips[variant].duration*f/32);
  for(const side of ['L','R']){
   const up=getBone('Shin.'+side).getWorldPosition(new THREE.Vector3()).sub(getBone('Foot.'+side).getWorldPosition(new THREE.Vector3())).normalize();
   const forward=restForward[side].clone().applyQuaternion(getBone('Foot.'+side).getWorldQuaternion(new THREE.Quaternion()));
   current.maxAnkleBend=Math.max(current.maxAnkleBend,Math.abs(90-THREE.MathUtils.radToDeg(Math.acos(THREE.MathUtils.clamp(up.dot(forward),-1,1)))));
  }
  for(let k=0;k<sole.length;k++){
   const p=mesh.getVertexPosition(sole[k],new THREE.Vector3()).applyMatrix4(mesh.matrixWorld);current.minShoeHeight=Math.min(current.minShoeHeight,p.y);
   if(k){
    const q=mesh.getVertexPosition(sole[k-1],new THREE.Vector3()).applyMatrix4(mesh.matrixWorld);
    const rest=new THREE.Vector3().fromBufferAttribute(position,sole[k]).distanceTo(new THREE.Vector3().fromBufferAttribute(position,sole[k-1]));
    current.maxRigidSoleStretch=Math.max(current.maxRigidSoleStretch,Math.abs(p.distanceTo(q)-rest));
   }
  }
 }
 report.variants.push(current);
}
renderer.setSize(1500,1350);camera.left=-.22;camera.right=.22;camera.top=.198;camera.bottom=-.198;camera.updateProjectionMatrix();renderer.setScissorTest(true);
const samples=[['Idle',0],['Walk',1/6],['Walk',.5]];
for(let row=0;row<3;row++)for(let col=0;col<3;col++){
 models.forEach((model,i)=>model.scene.visible=i===col);setPose(col,...samples[row]);
 camera.position.set(4,.17,0);camera.lookAt(.14,.17,0);
 renderer.setViewport(col*500,1350-(row+1)*450,500,450);renderer.setScissor(col*500,1350-(row+1)*450,500,450);renderer.render(scene,camera);
 const label=document.createElement('div');label.className='label';label.style.left=col*500+'px';label.style.top=row*450+'px';label.textContent=labels[col]+' · '+['静止','承重','抬脚'][row];document.querySelector('#stage').append(label);
}
document.querySelector('#stage').style.width='1500px';document.querySelector('#stage').style.height='1350px';
window.report=report;window.ready=true;
window.renderDetail=()=>{
 document.querySelectorAll('.label').forEach(label=>label.remove());
 renderer.setSize(1000,450);renderer.setScissorTest(true);
 document.querySelector('#stage').style.width='1000px';document.querySelector('#stage').style.height='450px';
 for(let col=0;col<2;col++){
  const i=col===0?0:2;models.forEach((model,index)=>model.scene.visible=index===i);setPose(i,'Walk',.5);
  camera.position.set(4,.17,0);camera.lookAt(.14,.17,0);
  renderer.setViewport(col*500,0,500,450);renderer.setScissor(col*500,0,500,450);renderer.render(scene,camera);
  const label=document.createElement('div');label.className='label';label.style.left=col*500+'px';label.style.top='0px';label.textContent=col===0?'修复前':'修复后';document.querySelector('#stage').append(label);
 }
};
</script></html>`;

async function run(){
 const threeRoot=path.resolve(__dirname,'../node_modules/three');
 const files={'/character.glb':path.resolve(root,'../character-walk-20261130/character_walk.glb'),'/smooth.glb':path.join(root,'character_ankle_smooth.glb'),'/compact.glb':path.join(root,finalMode?'character_ankle.glb':swingMode?'character_ankle_flex.glb':'character_ankle_compact.glb')};
 const server=http.createServer((req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname;
  if(pathname==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);return}
  let file=files[pathname];
  if(pathname.startsWith('/three/')){const candidate=path.resolve(threeRoot,pathname.slice(7));if(candidate.startsWith(threeRoot+path.sep))file=candidate}
  if(!file||!fs.existsSync(file)){res.writeHead(404);res.end();return}
  res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':'application/octet-stream');fs.createReadStream(file).pipe(res);
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--ignore-gpu-blocklist']});
 try{
  const page=await browser.newPage({viewport:{width:1500,height:1410}}),errors=[];
  page.on('pageerror',error=>{errors.push(error.message);console.error(error.message)});
  await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'networkidle'});await page.waitForFunction(()=>window.ready,null,{timeout:20000});
  const report=await page.evaluate(()=>window.report);report.errors=errors;
  const prefix=finalMode?'ankle-final':swingMode?'ankle-swing':'ankle';
  await page.screenshot({path:path.join(root,prefix+'-comparison.png')});
  if(finalMode){await page.evaluate(()=>window.renderDetail());await page.locator('#stage').screenshot({path:path.join(root,'ankle-detail.png')})}
  fs.writeFileSync(path.join(root,prefix+'-validation.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
  assert.deepEqual(errors,[]);
  for(const variant of report.variants.slice(1)){
   assert(variant.geometryUnchanged&&variant.animationUnchanged);
   assert(variant.maxRestDifference<1e-5&&variant.maxRigidSoleStretch<1e-5);
   assert(variant.minShoeHeight>-.003&&variant.maxInfluences<=4);
   assert(variant.maxShortEdgeWeightJump<report.variants[0].maxShortEdgeWeightJump*.65);
  }
  if(swingMode||finalMode){
   assert(report.variants[2].maxAnkleBend<report.variants[0].maxAnkleBend-5);
   assert.equal(report.variants[2].correctedWalkTracks.length,6);
   assert(report.variants[2].correctedWalkTracks.every(name=>/^(Thigh|Shin|Foot)[LR]\.quaternion$/.test(name)));
  }
 }finally{await browser.close();server.closeAllConnections();server.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1});

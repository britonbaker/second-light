// Real input and WebGPU. All state reads go through the test-only /checks page.
const {run,open,shot,root,base}=require('./open.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs');
run(async browser=>{
 const runs=[];
 for(const [width,height,touch] of [[1440,810,false],[390,844,true]]){
  const {page,errors,notes,requests}=await open(browser,base+'checks',{viewport:{width,height},hasTouch:touch,deviceScaleFactor:1});
  const capture=async name=>{
   const v=await page.evaluate(()=>{
    const {e,p}=qaRuntime,s=qaState(),f=new Float32Array(e.memory.buffer,p,472),g=f.subarray(56);
    const v=[g[64]-.026,g[65]+.084,g[66]+g[86]],d=v.map((x,j)=>x-g[52+j]);
    const align=d.reduce((a,x,j)=>a+x*g[56+j],0)/Math.hypot(...d);
    return {world:s.world,focus:s.state.freezeAt,lift:g[91],view:g[51],watch:s.state.watch,noticed:s.state.noticed,react:s.state.react,level:s.state.layer,point:[...f.slice(25,28)],contact:s.contact,delta:align-g[59],aspect:g[103],audio:s.audio,visible:s.travel,held:s.state.held}
   });
   console.log(width,name,v.world,+v.focus.toFixed(2),v.held,v.noticed,+v.delta.toFixed(3),v.audio.mix);
   runs.push({width,height,touch,name,...v});
   await shot(page,'manual-'+width+'-'+name);
   fs.writeFileSync(root+'/review/takeover.json',JSON.stringify(runs,null,2));return v
  };
  await page.waitForFunction(()=>qaState().state.time>.6&&qaState().audio.ready===10);
  const initial=await capture('start');
  assert.equal(initial.level,6);assert.equal(initial.view,-1);assert.equal(initial.held,0);
  const pt=initial.contact.map((v,i)=>Math.round(v*[width,height][i]));
  const click=()=>touch?page.touchscreen.tap(...pt):page.mouse.click(...pt);
  if(!touch){await page.mouse.move(...pt);await page.waitForTimeout(310);await capture('aim')}
  for(const [name,n] of [['map',7],['snow',2],['hand',4]]){
   await click();await page.waitForFunction(n=>qaState().world===n&&qaState().power>.97,n,{timeout:4000});
   await page.waitForTimeout(n===7?2110:1320);
   const snap=await capture(name);assert.equal(snap.level,6);assert.equal(snap.held,1);
   if(touch && name==='hand')assert.equal(snap.noticed,1,'tap-only path leads to the print');
   if(name==='hand'&&(!snap.noticed || touch)){
    const target=snap.contact.map((v,j)=>Math.round(v*[width,height][j]));
    if(touch){
     const cdp=await page.context().newCDPSession(page);
     for(const [type,delta] of [['touchStart',40],['touchMove',15],['touchMove',0],['touchEnd',0]])await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:target[0]+delta,y:target[1]}]});
    } else await page.mouse.move(...target,{steps:3});
    await page.waitForTimeout(560);await capture('found');if(touch)assert.equal(await page.evaluate(()=>qaState().state['grip[2]']),0)
   }
  }
  await page.waitForFunction(()=>qaState().state.noticed===1,null,{timeout:2600});
  await page.keyboard.press('r');await page.waitForFunction(()=>!qaState().state.held);
  await page.keyboard.press('6');await page.waitForFunction(()=>qaState().state.layer===5);
  await page.keyboard.press('4');await page.waitForFunction(()=>qaState().state.layer===6&&!qaState().state.held);
  await page.keyboard.press('c');await page.waitForFunction(()=>qaState().world===2&&qaState().state.held);
  const city=await capture('tour');assert(Math.abs(city.focus-12.365)<.001);
  assert(!requests.some(s=>s.endsWith('.mp4')));assert.deepEqual(errors,[]);
  await page.close()
 }
}).catch(e=>{console.error(e);process.exitCode=1})

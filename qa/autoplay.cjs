// Real requestAnimationFrame and audio clocks. No seeking or injected inputs
// while the camera goes around. Read actual live frames through the QA mount.
const {run,open,root,base}=require('./open.cjs');
const fs=require('node:fs'),assert=require('node:assert/strict');
run(async browser=>{
 const audio=process.argv.includes('--sound');
 const {page,errors,requests}=await open(browser,base+'checks',{viewport:{width:1024,height:1024}});
 await page.waitForFunction(()=>qaState().mode==='live'&&qaState().audio.ready===10);
 await page.evaluate(()=>{
  const row=window.result={transitions:[],passes:[],frames:0,litLift:0,delays:[],eye:0,start:0,held:0,sound:[],flakeFrames:0};
  let last=-1,wall,priorPass=0,ended=false,startTime=0;
  const monitor=()=>{
   if(ended)return;
   const {e,p}=qaRuntime,g=new Float32Array(e.memory.buffer,p+224,416);
   const v=qaState(),t=v.state.time,now=performance.now();
   if(!wall){wall=now;row.start=t;startTime=now}
   if(v.mode!=='live'||v.state.layer!==6||g[51]!==-1)row.eye++;
   if(v.state.held)row.held++;
   if(last!==t){
    if(last>=0)row.delays.push(now-wall);
    row.frames++;
    if(v.world!==row.transitions.at(-1)?.world)row.transitions.push({world:v.world,time:+t.toFixed(4),wall:+((now-startTime)*.001).toFixed(4)});
    if(v.travel&&v.travel!==priorPass)row.passes.push({direction:v.travel,t:+t.toFixed(4)});
    if(v.world===2&&v.flakes>0)row.flakeFrames++;
    priorPass=v.travel;
    if(g[91]>.1&&g[91]<.9)row.litLift++;
    const out=v.audio.output+'-'+v.audio.mix;
    if(out!==row.sound.at(-1))row.sound.push(out);
    if(last>19&&t<1){
     row.elapsed=(now-startTime)*.001;row.complete=true;ended=true
    }
    last=t;wall=now
   }
   requestAnimationFrame(monitor)
  };
  requestAnimationFrame(monitor)
 });
 await page.waitForTimeout(3200);
 const hud=()=>page.evaluate(()=>({opacity:Number(getComputedStyle(document.querySelector('#panel')).opacity),
  film:document.querySelector('#status').hasAttribute('data-film'),hover:matchMedia('(hover:hover) and (pointer:fine)').matches}));
 const opening=await hud();
 if(audio){
  await page.locator('#sound').click();
  await page.waitForFunction(()=>qaState().audio.output==='running'&&qaState().audio.mix===0)
 }
 await page.waitForFunction(()=>result.complete,null,{timeout:35000});
 const data=await page.evaluate(()=>{
   const {delays,...v}=result,sort=delays.sort((a,b)=>a-b);
   return {...v,hz:+((v.frames-1)/v.elapsed).toFixed(2),medianMs:+sort[Math.floor(sort.length*.5)].toFixed(2),p95Ms:+sort[Math.floor(sort.length*.95)].toFixed(2)}
 });
 await page.mouse.move(625,560);
 await page.waitForFunction(()=>qaState().state.held===1);
 await page.waitForTimeout(370);
 const aiming=await hud();
 const r={browser:browser.version(),viewport:[1024,1024],opening,aiming,...data,errors,requests};
 console.log(JSON.stringify(r));
 fs.writeFileSync(root+'/review/'+(audio?'autoplay-sound':'autoplay')+'.json',JSON.stringify(r,null,2)+'\n');
 if(audio)assert(data.sound.includes('running-0'));
 assert.equal(r.eye,0);assert.equal(r.held,0);
 assert.deepEqual(r.transitions.map(v=>v.world),[1,7,2,4,1]);
 assert.deepEqual(r.passes.map(p=>p.direction),[1,-1]);
 assert(r.litLift>2&&r.flakeFrames>0);
 assert(r.frames>120&&Math.abs(20-r.start-r.elapsed)<.65);
 if(opening.hover)assert(opening.opacity<.01&&opening.film,'controls should fade');
 assert(aiming.opacity>.98&&!aiming.film,'controls should return');
 assert(!requests.some(s=>s.endsWith('.mp4')));assert.deepEqual(errors,[]);
 await page.close()
}).catch(e=>{console.error(e);process.exitCode=1});

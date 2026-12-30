// Wait in the actual interactive game, on an unmodified clock and seed.
// Observe the Web Audio nodes and the GPU draw plan without moving the mouse.
const {run,open,base,root}=require('./open.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs');
run(async browser=>{
 const {page,errors,notes}=await open(browser,base+'checks',{viewport:{width:1280,height:720}});
 await page.waitForFunction(()=>qaState().state.time>.55&&qaState().audio.ready===10);
 await page.evaluate(()=>{
  const {p,e,r}=qaRuntime;
  const read=()=>new Float32Array(e.memory.buffer,p,472);
  const cache=()=>new Uint32Array(e.memory.buffer,p+472*4,176);
  const start=AudioBufferSourceNode.prototype.start;
  window.patrol={runs:[],seed:read()[31],frames:0,drift:0,hiddenFrames:0,mismatch:0};
  AudioBufferSourceNode.prototype.start=function(...args){
    const k=this.buffer===r[242]?8:this.buffer===r[243]?9:0;
    if(k){
      const take=Math.floor(args[1]/1.84),offset=args[1]-take*1.84;
      patrol.runs.push({audio:k,seconds:performance.now()/1000-offset,offset,take,duration:args[2],seed:read()[31],direction:k===8?1:-1,draws:0,kick:0,lift:0,settled:null});
    }
    return start.apply(this,args)
  };
  let ref,rest,grip,firstRest;
  function monitor(){
   const s=read(),active=cache()[87],a=patrol.runs.at(-1);
   if(s[15]&&s[19]===4){
    patrol.frames++;
    if(s[14]>5.85){
     // Only the hand should recoil. The player's view, aperture and
     // stain stay put even during the maximum wrist deflection.
     const pose=[...s.slice(56,56+16),...s.slice(56+32,56+52),s[56+59],s[56+87]];
     if(!ref)ref=pose;
     for(let i=0;i<pose.length;i++)patrol.drift=Math.max(patrol.drift,Math.abs(pose[i]-ref[i]));
    }
    if(a){
     const pos=[...s.slice(56+52,56+55),...s.slice(56+56,56+59)];
     const age=s[56+75]<-5.60?s[56+67]-(a.direction<0?3.2:0):-1;
     if(age>=.71&&age<.878){
      grip=pos;
      if(patrol.runs.length===2){
       rest=pos;
       if(firstRest)patrol.runs[0].settled=Math.max(...firstRest.map((v,i)=>Math.abs(v-rest[i])));
      }
     }
     if(grip&&age>=.965&&age<=1.17){
      a.kick=Math.max(a.kick,Math.hypot(...pos.slice(0,3).map((x,i)=>x-grip[i])));
      a.lift=Math.max(a.lift,pos[4]-grip[4]);
     }
     if(age<0&&performance.now()/1000-a.seconds>1.82&&a.settled==null){
      if(rest)a.settled=Math.max(...pos.map((v,i)=>Math.abs(v-rest[i])));
      else if(!firstRest)firstRest=pos;
     }
    }
    if(active){
     if(!a||Math.sign(s[56+144])!==a.direction||s[56+75]>-5.60||qaState().audio.steps[0]!==a.audio)patrol.mismatch++;
     else a.draws++
    }else patrol.hiddenFrames++
   }
   if(!patrol.stop)requestAnimationFrame(monitor);
  }
  requestAnimationFrame(monitor)
 });
 const pt=await page.evaluate(()=>qaState().contact.map((v,i)=>Math.round(v*[1280,720][i])));
 await page.mouse.move(...pt);await page.waitForTimeout(330);
 for(const w of [7,2,4]){
  await page.mouse.click(...pt);await page.waitForFunction(w=>qaState().world===w&&qaState().power>.92,w);
 }
 await page.waitForFunction(()=>qaState().state.noticed&&qaState().audio.output==='running');
 await page.waitForFunction(()=>patrol.runs.length>=6,null,{timeout:65000});
 await page.waitForTimeout(1830);
 const data=await page.evaluate(()=>{patrol.stop=true;return {...patrol,active:qaState().audio.steps,held:qaState().state.held}});
 const runs=data.runs,baseTime=runs[0].seconds;
 data.gaps=runs.slice(1).map((v,i)=>+(v.seconds-runs[i].seconds).toFixed(4));
 for(const r of runs)r.seconds=+(r.seconds-baseTime).toFixed(4);
 console.log(JSON.stringify(data));
 assert.equal(runs.length,6);assert.equal(data.held,1);
 assert.equal(data.mismatch,0);assert(data.drift<.0001,'no camera, aperture or stain drift');
 assert.deepEqual(data.active,[]);assert.equal(data.seed%2,0);
 for(let i=0;i<6;i+=2)assert.notEqual(runs[i].direction,runs[i+1].direction);
 assert(runs.every(r=>r.draws>=3&&r.offset>=.119&&r.offset<.225));
 for(const [i,r] of runs.entries()){
  assert.equal(r.take,i<2?0:1+r.seed%3);
  assert(Math.abs(r.offset+r.duration-1.84)<.00001,'single take bounded');
  assert(r.kick>.12&&r.lift>.04,'upward reflex on pass '+(i+1));
  assert(r.settled!=null&&r.settled<.0001,'back on target after pass '+(i+1));
 }
 assert(Math.abs(data.gaps[0]-3.2)<.10);
 assert(data.gaps.slice(1).every(t=>t>4.90&&t<12.1));
 assert(new Set(data.gaps.slice(1)).size>2);
 assert.deepEqual(errors,[]);
 fs.writeFileSync(root+'/review/linger.json',JSON.stringify({...data,errors,notes},null,2)+'\n')
}).catch(e=>{console.error(e);process.exitCode=1});

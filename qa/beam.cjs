// Deliberately compare identical clock, pointer, camera and light states
// with and without Wide’s draw. No thresholded screenshot matching.
const {run,base,root,open}=require('./open.cjs');
const {freeze}=require('./stills.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs');
run(async browser=>{
 const rows=[],film=process.argv.includes('--film');
 for(const [width,height] of [[1280,720],[390,844]]){
  const {page,errors,notes}=await open(browser,base+'checks',{viewport:{width,height}},false,()=>{
   // Permit independent depth checks on the resolved scene before lens glow.
   const create=GPUDevice.prototype.createTexture;
   GPUDevice.prototype.createTexture=function(desc){
    if(desc.format==='rgba16float'&&desc.sampleCount===1){
      return create.call(this,{...desc,usage:desc.usage|GPUTextureUsage.COPY_SRC});
    }
    return create.call(this,desc);
   };
  });
  await freeze(page);
  const snap=process.argv[3]==='inspect';
  if(snap)await page.exposeFunction('edgeShot',async(n,d)=>fs.writeFileSync(root+'/review/'+n+'.png',Buffer.from(d.split(',')[1],'base64')));
  const data=await page.evaluate(async ({snap,film})=>{
   const {e,p,r,c,data:g,cache,player,pose}=lab;
   const ctx=picture.getContext('webgpu'),device=r[40],queue=device.queue;
   ctx.configure({device,format:navigator.gpu.getPreferredCanvasFormat(),alphaMode:'opaque',usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC});
   const W=picture.width,H=picture.height,pitch=Math.ceil(W/64)*256;
   const copy=device.createBuffer({size:pitch*H*6,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
   const total=cache[85], results=[];
   // Independent world-space check. Intersect each changed display ray
   // with the actual finite flashlight cone, limited to Wide's vicinity.
   // This includes partial intersections at the top and sides of a big face.
   function inLight(x,y,diff){
    const u=(x+.5)*2/W-1,v=1-(y+.5)*2/H;
    let dx=g[32]*u+g[36]*v+g[44]-g[48]*g[47];
    let dy=g[33]*u+g[37]*v+g[45]-g[49]*g[47];
    let dz=g[34]*u+g[38]*v+g[46]-g[50]*g[47];
    let inv=1/Math.sqrt(dx*dx+dy*dy+dz*dz);dx*=inv;dy*=inv;dz*=inv;
    // A visible ray through a cube interior indicates an incorrect depth
    // ordering. The production mesh has a .019 bevel. Leave that plus
    // one pixel at the back row for subpixel coverage and lens bloom.
    for(let box=0;box<5;box++){
     let near=0,far=1e4;
     for(let j=0;j<3;j++){
      const d=j===0?dx:j===1?dy:dz;
      const delta=g[64+4*box+j]-g[48+j],h=g[84+4*box+j]-(.019+6.5/Math.min(W,H));
      if(Math.abs(d)<1e-9){if(Math.abs(delta)>h)far=-1;continue}
      const a=(delta-h)/d,b=(delta+h)/d;
      near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b))
     }
     if(near<far)throw Error('cube '+box+' at '+x+','+y+' delta '+diff+' size '+W+' clock '+player[0]+' age '+player[14]);
    }
    const bx=g[48]-g[71],by=g[49]-(g[149]-.71),bz=g[50]-g[75];
    const span=-(dx*bx+dy*by+dz*bz),disc=span*span-(bx*bx+by*by+bz*bz)+2.54*2.54;
    if(disc<0)return false;
    const ox=g[48]-g[52],oy=g[49]-g[53],oz=g[50]-g[54];
    const offset=ox*g[56]+oy*g[57]+oz*g[58],rate=dx*g[56]+dy*g[57]+dz*g[58];
    const co2=g[59]*g[59],l=ox*dx+oy*dy+oz*dz,o2=ox*ox+oy*oy+oz*oz;
    let start=Math.max(0,span-Math.sqrt(disc)),end=span+Math.sqrt(disc);
    if(rate>0)start=Math.max(start,-offset/rate);else if(rate<0)end=Math.min(end,-offset/rate);else if(offset<0)return false;
    const farDisc=l*l-o2+17.64*17.64;
    if(farDisc<0)return false;
    start=Math.max(start,-l-Math.sqrt(farDisc));end=Math.min(end,-l+Math.sqrt(farDisc));
    if(start>end)return false;
    const a=rate*rate-co2,b=rate*offset-co2*l,c0=offset*offset-co2*o2;
    const test=t=>a*t*t+2*b*t+c0>=-1e-5;
    return test(start)||test(end)||(a<0&&-b/a>start&&-b/a<end&&test(-b/a));
   }
   const count=async mode=>{
    let drawn=0;
    const exposure=g[79],scene=r[133];
    if(scene.format!=='rgba16float'||scene.width!==W||scene.height!==H)throw Error('wrong resolved target');
    for(let i=0;i<2;i++){
     // Remove the floor contact pass together with the body.
     if(i===1&&g[75]<-4.7)g[79]=0;
     cache[85]=i===0?total:0;
     if(e.web_submit(p)!==1)throw Error('failed to render comparison');
     if(i===0)drawn=cache[87];
     const encoder=device.createCommandEncoder();
     encoder.copyTextureToBuffer({texture:ctx.getCurrentTexture()},{buffer:copy,bytesPerRow:pitch,offset:i*pitch*H},[W,H]);
     if(g[75]<-4.7)encoder.copyTextureToBuffer({texture:scene},{buffer:copy,bytesPerRow:pitch*2,offset:(2+i*2)*pitch*H},[W,H]);
     queue.submit([encoder.finish()])
    }
    cache[85]=total;g[79]=exposure;
    await copy.mapAsync(GPUMapMode.READ);
    const view=new Uint32Array(copy.getMappedRange());
    let glowOnly=0,pixels=0,visible=0,peak=0,outside=0,minY=H,maxY=0,sumX=0;const spots=[];
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
     const j=y*(pitch/4)+x;
     const a=view[j],b=view[j+(pitch/4)*H];
     if(a!==b){pixels++;let d=Math.max(Math.abs((a&255)-(b&255)),Math.abs(((a>>8)&255)-((b>>8)&255)),Math.abs(((a>>16)&255)-((b>>16)&255)));
           peak=Math.max(peak,d);if(d>9){
            const k=pitch*H/2,ix=k+j*2;
            if(g[75]<-4.7&&view[ix]===view[ix+k]&&view[ix+1]===view[ix+k+1]){glowOnly++;continue}
            visible++;minY=Math.min(y,minY);maxY=Math.max(y,maxY);sumX+=x;if(!inLight(x,y,d)){outside++;if(spots.length<10||outside%30===0)spots.push([x,y,d])}}}
    }
    if (snap && outside){
     const image=new ImageData(W,H);const a=image.data;
     for(let y=0;y<H;y++) for(let x=0;x<W;x++){
      const color=view[y*(pitch/4)+x],q=(y*W+x)*4;
      a[q]=color>>16&255;a[q+1]=color>>8&255;a[q+2]=color&255;a[q+3]=255
     }
     const cv=document.createElement('canvas');cv.width=W;cv.height=H;cv.getContext('2d').putImageData(image,0,0);
     await edgeShot('edge-'+mode+'-'+W+'-'+Math.round(player[14]*100),cv.toDataURL());
    }
    copy.unmap();
    return {drawn,pixels,glowOnly,visible,peak,outside,...(visible?{meanX:Math.round(sumX/visible),minY,maxY,modelX:+g[148].toFixed(4),modelZ:+g[150].toFixed(4)}:{}),...(outside?{spots,camera:[...g.slice(0,80)],model:[...g.slice(136,152)]}:{})}
   };
   const tick=(cmd,a=0,b=0,dt=0)=>lab.tick(cmd,a,b,dt,c[35]);
   const ev=(code,x,y,dt=0)=>{if(!e.projection_event(p,32,p+128,24,p+224,416,c.byteOffset,160,code,x,y,0,0,dt,-1,-1,0,0))throw Error('event')};
   const check=async mode=>{if(Math.abs(g[59]-(film?.967379533:.9794))>1e-6)throw Error('lens changed while aiming '+mode);results.push({mode,aim:[...pose.slice(0,3)].map(x=>+x.toFixed(3)),t:+player[0].toFixed(4),react:+player[14].toFixed(4),world:g[60],saw:player[15],...await count(mode)})};
   if(film){
    tick(1,6);
    for(const back of [false,true])for(let i=0;i<119;i++){
     const t=15.12+(back?3.20:0)+i/120;
     tick(6,t);await check(back?'film-back':'film');
     if(i%4===0){
      tick(6,t);for(let j=56;j<=58;j++)g[j]*=-1;
      await check('reversed')
     }
    }
    copy.destroy();return {W,H,results}
   }
   tick(1,5); // Keep this regression on the secondary handheld lens.
   for(const returning of [false,true])for(let i=0;i<244;i++){
    tick(6,6.87+(returning?3.20:0)+i/120);
    await check(returning?'guided-back':'guided');
   }
   const project=(nx,ny)=>ev(10,nx*innerWidth,ny*innerHeight);
   for(const what of ['held','missed','turned','right','corner','reversed','graze',...(W<H?['sky']:[]),'off','switched']){
    tick(1,5);tick(6,1.22);c[3]=0;c[8]=0;c[0]=1;c[1]=1;c[31]=0;
    const target=lab.project(g[64]-.026,g[65]+.084,g[66]+g[86]),away=[.10,.84];
    project(...(what==='missed'?away:target));
    for(let n=0;n<24;n++)ev(0,0,0,1/60);
    for(let i=0;i<3;i++){
     tick(7,9);for(let n=0;n<19;n++)ev(0,0,0,1/60)
    }
    for(let i=0;i<40&&!player[15];i++)ev(0,0,0,1/60);
    if((what==='missed')===!!player[15])throw Error('Unexpected trigger '+what+' '+player[13]+' '+player[15]);
    if(what==='turned')project(...away);
    if(what==='right')project(.9,.26);
    if(what==='corner')project(.989,.959);
    // These fringe aims intersect Wide at different points in its pass.
    if(what==='graze')project(.14,.024);
    if(what==='sky')project(.50,.001);
    if(what==='off')tick(7,70);
    if(what==='switched')tick(7,9);
    // Seed zero selects a return at 11.298 s, then an outward run
    // near 21.188 s. Walk the clock naturally through the quiet gaps.
    for(let i=0;i<1345;i++){
      ev(0,0,0,1/60);
      if(what==='reversed')for(let j=56;j<=58;j++)g[j]*=-1;
      const origin=i>=1206?1206:i>=612?612:i>=192?192:0,frame=i-origin;
      if(frame>=138)continue;
      const suffix=origin===0?'':origin===192?'-back':origin===612?'-idle-back':'-idle';
      if(what==='held'||what==='right'||frame%5===0)await check(what+suffix)
    }
   }
   copy.destroy();
   return {W,H,results}
  },{snap,film});
  const summary={};
  for(const mode of new Set(data.results.map(r=>r.mode))){
    const set=data.results.filter(r=>r.mode===mode), hits=set.filter(r=>r.visible>0);
    const first=hits[0],last=hits.at(-1);
    summary[mode]={sampled:set.length,draws:set.filter(r=>r.drawn).length,changes:set.filter(r=>r.pixels).length,hits:hits.length,peak:Math.max(...set.map(r=>r.visible)),outside:set.reduce((n,r)=>n+r.outside,0),first:first?.react||first?.t,last:last?.react||last?.t};
  }
  if(film){
   console.log([data.W,data.H],summary);
   rows.push({width,height,summary,...data,errors});await page.close();continue
  }
  // Check how the motion reads through the moving camera as well as
  // the world-space test. Ignore entry/exit where the cone clips his head.
  for(const mode of ['guided','held','guided-back','held-back','held-idle-back','held-idle']){
   const s=summary[mode],centre=data.results.filter(r=>r.mode===mode&&r.visible>=.75*s.peak);
   let lowest=0,climb=0;
   for(const r of centre){
    lowest=Math.max(lowest,r.minY);
    climb=Math.max(climb,lowest-r.minY);
   }
   s.centralSamples=centre.length;s.climbPixels=climb;
  }
  console.log(width,Object.fromEntries(Object.entries(summary).map(([k,s])=>[k,[s.draws,s.changes,s.hits,s.peak,s.outside]])),errors,notes);
  rows.push({width,height,summary,...data,errors,notes});await page.close();
 }
 const quick=rows.map(({width,height,W,H,summary,errors})=>({width,height,W,H,summary,errors}));
 fs.writeFileSync(root+'/review/'+(film?'film-beam':'beam-summary')+'.json',JSON.stringify(quick,null,2)+'\n');
 if(film){
  for(const {results,summary:q,errors} of rows){
   assert.deepEqual(errors,[]);
   for(const [key,direction] of [['film',1],['film-back',-1]]){
    const hits=results.filter(r=>r.mode===key&&r.visible>=q[key].peak*.1);
    assert(hits.length>=8&&q[key].hits>=8,'brief visible crossing');
    assert(hits.every((r,i)=>r.modelZ===-5.65&&(!i||direction*(r.modelX-hits[i-1].modelX)>0)),'fixed rear lane');
    assert.equal(q[key].outside,0,'outside the light, '+key)
   }
   assert.equal(q.reversed.changes,0)
  }
  return
 }
 fs.writeFileSync(root+'/review/beam.json',JSON.stringify(rows,null,2));
 for(const {summary:q,errors,results,W,H} of rows){
  for(const mode of ['guided','held','guided-back','held-back','held-idle-back','held-idle']){
   const direction=mode.endsWith('-back')?-1:1;
   const lit=results.filter(r=>r.mode===mode&&r.visible>.002*W*H);
   assert(lit.length>=10,'at least ten visible poses in '+mode);
   assert(lit.every(r=>r.minY>.03*H&&r.maxY<.61*H),'keep Wide behind the foreground and in frame');
   assert(lit.every((r,i)=>r.modelZ< -6.4&&(!i||direction*(r.modelX-lit[i-1].modelX)>0&&r.modelZ===lit[i-1].modelZ)),'stay in the lane facing the direction of travel');
   assert(direction*(lit.at(-1).meanX-lit[0].meanX)>.15*Math.min(W,H),'a crossing, not a stationary reveal');
   assert(q[mode].peak<.025*W*H,'keep the crossing in the distance');
   assert(q[mode].centralSamples>=6&&q[mode].climbPixels<=.01*Math.min(W,H),'no apparent rise out of the beam in '+mode);
   assert(results.filter(r=>r.mode===mode&&r.visible<20).every(r=>r.peak<22),'no isolated flashes at the beam edge');
  }
  assert.equal(errors.length,0);assert(q.guided.hits>=3&&q.held.hits>=3);
  for(const key of ['missed','reversed','off','switched','turned','corner',...(q.sky?['sky']:[])])
   for(const k of [key,key+'-back',key+'-idle',key+'-idle-back'])assert.equal(q[k].changes,0,k);
  for(const [k,m] of Object.entries(q))assert.equal(m.outside,0,'pixels beyond the flashlight in '+k);
  // Sample both aims at 60 Hz. Use the distance covered, since the
  // faster pass takes less time to cross the same part of the stage.
  const reach=mode=>{
   const samples=results.filter(r=>r.mode===mode&&r.visible>.002*W*H);
   assert(samples.length>=6,'insufficient views of '+mode);
   return {first:samples[0],peak:samples.reduce((a,b)=>a.visible>b.visible?a:b)}
  };
  const main=reach('held'),right=reach('right');
  assert(q.right.first>q.held.first&&right.first.react>main.first.react,'right-side catch should come later');
  assert(right.peak.modelX-main.peak.modelX>8.72*.12,'aims must catch distinct parts of the route');
  const returning=reach('held-back'),fromRight=reach('right-back');
  assert(fromRight.peak.react<returning.peak.react,'rightward aim catches the reverse path first');
  assert(reach('right-idle-back').peak.react<reach('held-idle-back').peak.react);
  assert(reach('right-idle').peak.react>reach('held-idle').peak.react);
  for(const mode of ['guided','held','guided-back','held-back','held-idle-back','held-idle']){
   const span=q[mode].last-q[mode].first;
   assert(span>.16&&span<.38,'brief readable encounter in '+mode);
  }
 }
})

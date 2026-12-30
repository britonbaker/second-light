// Reconstruct each joint transform that the Blood runtime sent to the GPU.
// Scan all vertices, including the four eye shells and weighted lid hinges.
// This verifies world-space clearance independently of any screen framing.
const {run,base,root,open}=require('./open.cjs'),{freeze}=require('./stills.cjs');
const fs=require('node:fs'),assert=require('node:assert/strict');
const data=fs.readFileSync(root+'/review/actual-v.bin'),n=data.length/64;
const src=new Float32Array(data.buffer,data.byteOffset,n*16);
const pos=new Float32Array(3*n),joints=new Uint16Array(4*n);
for(let i=0;i<n;i++){
 for(let j=0;j<3;j++)pos[3*i+j]=src[16*i+j];
 for(let j=0;j<4;j++)joints[4*i+j]=src[16*i+8+j];
}
function bounds({model:m,rows:r}){
 let nearest=-Infinity,radius=0,top=-Infinity,low=Infinity;
 for(let i=0;i<n;i++){
  const x=pos[3*i],y=pos[3*i+1],z=pos[3*i+2],hinge=joints[4*i+1];
  let a=0,b=0,c=0;
  if(hinge>=2560){
    const k=(hinge>>8)*16,s=(hinge&255)/255,t=r[k+3]*s;
    const rx=r[k+4],rz=r[k+6],u=x-r[k],v=y-r[k+1],w=z-r[k+2];
    const ix=rx*u+rz*w,iz=rx*w-rz*u,turn=Math.cos(t)*iz+Math.sin(t)*v;
    const size=1+r[k+7]*Math.min(s*4,1);
    a=r[k]+size*(rx*ix-rz*turn);b=r[k+1]+size*(Math.cos(t)*v-Math.sin(t)*iz);c=r[k+2]+size*(rz*ix+rx*turn)
  }else{
    for(let j=0;j<4;j++){
     const code=joints[4*i+j],s=(code&255)/255,k=(code>>8)*16;
     if(s===0)continue;
     a+=s*(x*r[k]+y*r[k+1]+z*r[k+2]+r[k+3]);
     b+=s*(x*r[k+4]+y*r[k+5]+z*r[k+6]+r[k+7]);
     c+=s*(x*r[k+8]+y*r[k+9]+z*r[k+10]+r[k+11])
    }
  }
  const dx=m[0]*a+m[4]*b+m[8]*c,dy=m[1]*a+m[5]*b+m[9]*c,dz=m[2]*a+m[6]*b+m[10]*c;
  nearest=Math.max(nearest,m[14]+dz);
  top=Math.max(top,m[13]+dy);low=Math.min(low,m[13]+dy);
  radius=Math.max(radius,dx*dx+(dy+.52)**2+dz*dz);
 }
 return {nearest,top,low,radius:Math.sqrt(radius)}
}
run(async browser=>{
 const {page,errors}=await open(browser,base+'checks',{viewport:{width:640,height:360}});await freeze(page);
 const {all,back}=await page.evaluate(async()=>{
  const {e,p,r,data:g,cache,c}=lab;
  lab.tick(1,5,0,0,c[35]); // Original 30 Hz handheld regression.
  const joints=new Float32Array(e.memory.buffer,p+4*(808+112+128+124800)+32768,288),samples=[];
  const back=Math.min(...[0,1,2,3,4].map(i=>g[66+4*i]-g[86+4*i]));
  // Include the centre of every 30 Hz film frame in the active interval
  // as well as the full set of 201 evenly spaced live poses.
  const ages=Array.from({length:201},(_,i)=>.113+1.662*i/200);
  for(let frame=0;frame<390;frame++){
   const age=(frame+.5)/30-7.076;
   if(age>.113&&age<1.775)ages.push(age)
  }
  ages.sort((a,b)=>a-b);
  for(const delay of [0,3.20])for(let i=0;i<ages.length;i++){
   const age=ages[i];
   lab.tick(6,7.076+delay+age,0,0,c[35]);
   // Force the beam onto the lane to collect the complete palette,
   // including poses that are normally culled or hidden by the room.
   g[52]=g[148];g[53]=g[149]-.52;g[54]=g[150]+5;
   g[56]=0;g[57]=0;g[58]=-1;
   if(!e.web_submit(p)||!cache[87])throw Error('missing palette at '+age);
   const sample={age,model:[...g.slice(136,152)],rows:[...joints]};
   samples.push(sample);
   // Repeat the pose with the viewer and lamp on different bearings.
   // Only mesh coverage and shading may change, never the skeleton.
   const x=5*Math.sin(11*age),y=Math.cos(6*age),z=6.5,len=Math.hypot(x,y,z);
   g[48]=g[148]-x*2;g[49]=g[149]+3*y;g[50]=g[150]+9;
   g[52]=g[148]+x;g[53]=g[149]-.52+y;g[54]=g[150]+z;
   g[56]=-x/len;g[57]=-y/len;g[58]=-z/len;
   if(!e.web_submit(p)||!cache[87])throw Error('missing alternate pose at '+age);
   if(!sample.rows.every((v,j)=>v===joints[j]))throw Error('joints tracked the viewer or lamp');
   if(i%10===0)await r[42].onSubmittedWorkDone()
  }
  return {all:samples,back}
 });
 await page.close();assert.deepEqual(errors,[]);
 assert.equal(all.length,502);
 const reports=[];
 for(const sign of [1,-1]){
 const samples=sign===1?all.slice(0,251):all.slice(251);
  assert(samples.every((q,i)=>q.model[14]===samples[0].model[14]&&(!i||sign*(q.model[12]-samples[i-1].model[12])>0)));
  const lane=samples[0].model[14],speed=(samples.at(-1).model[12]-samples[0].model[12])/1.662;
  assert(Math.abs(lane+6.45)<.00001&&Math.abs(speed-18.25*sign)<.0001,'unexpected run speed or lane');
  const closed=[1,0,0,0,0,1,0,0,0,0,1,0];
  const height=samples[0].model[13],scale=samples[0].model[5];
  assert(Math.abs(scale-.138)<1e-6,'keep the original size');
  let flex=0;
  for(const {age,model:m,rows:r} of samples){
   assert(Math.abs(m[12]-samples[0].model[12]-speed*(age-samples[0].age))<.00003,'speed changed');
   assert(m[13]===height&&m[1]===0&&m[5]===scale,'vertical travel or banking');
   assert(m[8]===sign*scale&&m[9]===0&&m[10]===0,'head should follow the lane with zero pitch');
   for(let bone=4;bone<=9;bone++)
     assert(closed.every((v,j)=>Math.abs(r[16*bone+j]-v)<1e-7),'head, jaw or pupil swivelled');
   for(let bone=0;bone<5;bone++)
    for(let j=4;j<8;j++)assert(r[16*bone+j]===samples[0].rows[16*bone+j],'spine moved vertically');
   flex=Math.max(flex,Math.abs(r[11]-samples[0].rows[11])*scale);
  }
  assert(flex>.025,'trailing body should still move');
  const boxes=samples.map(bounds),nearest=Math.max(...boxes.map(x=>x.nearest));
  const bottom=Math.min(...boxes.map(x=>x.low)),highestBottom=Math.max(...boxes.map(x=>x.low));
  const top=Math.max(...boxes.map(x=>x.top)),topChange=top-Math.min(...boxes.map(x=>x.top));
  const report={poses:samples.length,filmFrames:samples.length-201,vertices:n,speed,lane,height,scale,jawClosed:true,alternatePoses:samples.length,forward:[sign,0,0],flex,checks:n*samples.length,back,nearest,gap:back-nearest,radius:Math.max(...boxes.map(x=>x.radius)),top,bottom,highestBottom,topChange};
  console.log(report);reports.push(report);
  assert(report.radius<1.34,'mesh escaped sphere used for culling');
  assert(bottom>.02&&highestBottom<.045,'keep a small gap directly above the floor');
  assert(highestBottom-bottom<1e-6&&topChange<1e-6,'the silhouette must stay level');
  // Measured on the Winter build using the same 502 poses and the
  // current five blocks. The original room ended much nearer the viewer.
  const winterGap=sign===1?2.286335:2.277803;
  assert(Math.abs(back+3.408)<1e-6,'district footprint changed');
  assert(Math.abs(report.gap-winterGap)<.02,'preserve distance to Winter back row');
  assert(Math.abs(bottom-.031551)<.0001&&Math.abs(top-1.444293)<.002,'match Winter height');
 }
 assert.equal(reports[0].height,reports[1].height);
 assert.equal(reports[0].bottom,reports[1].bottom);
 fs.writeFileSync(root+'/review/clearance.json',JSON.stringify(reports,null,2));
});

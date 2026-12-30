// Intercept the physical byte views at the copy boundary. The Wasm-side
// vector can be correct even if storage is released before writeBuffer.
const {run,base,root}=require('./open.cjs');
const fs=require('node:fs'),assert=require('node:assert/strict');
run(async browser=>{
 const page=await browser.newPage({viewport:{width:1280,height:720}});
 await page.addInitScript(()=>{
  const send=GPUQueue.prototype.writeBuffer;window.submitted=[];
  GPUQueue.prototype.writeBuffer=function(buf,off,data,...args){
   if(off>0){
    const item={offset:off,bytes:data.byteLength,type:data.constructor.name,head:Array.from(data.slice(0,16)),length:buf.size};
    if(window.submitted.length<2)item.values=Array.from(data);
    else item.hash=crypto.subtle.digest('SHA-256',data).then(b=>Array.from(new Uint8Array(b),i=>i.toString(16).padStart(2,'0')).join(''));
    window.submitted.push(item)
   }
   return send.call(this,buf,off,data,...args)
  }
 });
 await page.goto(base);await page.waitForSelector('#player[data-state=live]');
 const copied=await page.evaluate(()=>Promise.all(window.submitted.map(async entry=>({...entry,hash:entry.hash?await entry.hash:null}))));
 assert.equal(copied.length,4);const [actor,faces,snow,tris]=copied;
 // v19 Winter district, including each rooftop, full snow and index buffers.
 assert.equal(snow.hash,'1c4d5963bbeae02df2b09ee2a5f0a59443db430978e4ccd96d62df845b9f876a');
 assert.equal(tris.hash,'a28c23d998981dedb9a6f97979452b8011e551d20d1c716f9c15e43a1cdd4eef');
 const nv=actor.values.length/16,ni=faces.values.length,baseVertex=actor.offset/64;
 assert.equal(nv,43986);assert.equal(ni,263808);
 const seen=new Set(),bones=new Set(),parts=[0,0,0,0,0];
 for(let i=0;i<nv;i++){
   const v=actor.values.slice(16*i,16*(i+1));
   assert(v.every(Number.isFinite));assert.equal(v[3],13);assert.equal(v[7],2);
   const part=v[15];assert(Number.isInteger(part)&&part>=0&&part<=4);
   assert(Math.abs(Math.hypot(...v.slice(4,7))-1)<.00001,'non-unit normal at '+i);
   assert(v.slice(12,15).every(x=>x>=0&&x<=1));
   let sum=0;
   for(const code of v.slice(8,12)){
     assert(Number.isInteger(code)&&code>=0&&code<18*256);
     sum+=code&255;
     if(code&255)bones.add(code>>8);
   }
   assert.equal(sum,255);seen.add(part);parts[part]++;
 }
 assert.equal(bones.size,18);assert.deepEqual([...seen],[0,1,2,3,4]);
 assert.deepEqual(parts.slice(1),[922,922,922,922]);assert(Number.isInteger(baseVertex));
 assert(faces.values.every(i=>i>=baseVertex&&i<baseVertex+nv));
 fs.writeFileSync(root+'/review/actual-v.bin',Float32Array.from(actor.values));
 fs.writeFileSync(root+'/review/actual-i.bin',Uint32Array.from(faces.values,x=>x-baseVertex));
 assert.equal(actor.bytes+actor.offset,actor.length);assert.equal(faces.bytes+faces.offset,faces.length);
 const report={verifiedVertices:nv,verifiedIndices:ni,bones:bones.size,eyeCount:seen.size-1,parts,browser:browser.version(),buffers:copied.map(({values,...entry})=>entry)};
 fs.writeFileSync(root+'/review/uploads.json',JSON.stringify(report,null,2));
 console.log('Verified all',nv,'vertices and',ni,'indices. Snow starts at',snow.head.slice(0,4))
})

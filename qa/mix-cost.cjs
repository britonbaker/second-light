// Run exactly the two production stereo step banks. Compilation and
// warmup are excluded. None of this code is part of the game.
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const prev=process.env.SL_PREVIOUS||path.resolve(root,'..','blood-snow-district-v19');
function setup(dir){
 const bytes=fs.readFileSync(path.join(dir,'site/light.wasm'));
 const mod=new WebAssembly.Module(bytes);
 const api=new WebAssembly.Instance(mod,{env:new Proxy({},{get:()=>()=>{throw Error('unexpected host call')}})}).exports;
 const table=api.memory.grow(1)*65536;
 assert.equal(api.projection_tracks(table,24),1);
 const [hz,total,cap,,...order]=new Uint32Array(api.memory.buffer,table,24);
 assert.equal(hz,48000);assert.equal(total,10);
 const a=api.memory.grow(Math.ceil(16*cap/65536))*65536,b=a+8*cap;
 return function mix(){
  const begin=performance.now();
  for(let k=8;k<=9;k++)assert.equal(api.projection_sound(a,order[k]*2,b,order[k]*2,k),0);
  return +(performance.now()-begin).toFixed(4);
 };
}
const runs={Winter:setup(prev),Blood:setup(root)};
const report={version:process.version,units:'ms to synthesize 14.72 s of stereo PCM',data:{Winter:[],Blood:[]}};
for(let i=-6;i<16;i++)for(const key of ['Winter','Blood','Blood','Winter']){
 const dt=runs[key]();
 if(i>=0)report.data[key].push(dt)
}
for(const [key,data] of Object.entries(report.data)){
 const a=data.slice().sort((a,b)=>a-b);
 console.log(key,report[key]={median:a[15],p95:a[30]});
}
fs.writeFileSync(path.join(root,'review/mix-cost.json'),JSON.stringify(report,null,2)+'\n');
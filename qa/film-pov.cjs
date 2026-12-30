// Check the shipping module directly, independently of timing or GPU speed.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const m=new WebAssembly.Module(fs.readFileSync(root+'/site/light.wasm'));
const api=new WebAssembly.Instance(m,{env:new Proxy({},{get:(_,name)=>()=>{throw Error('host '+name)}})}).exports;
const p=api.memory.grow(1)*65536;
function state(i,aspect){
 const start=p+4096*i,memory=new Float32Array(api.memory.buffer,start,632);
 memory.fill(0);
 const player=memory.subarray(0,32),pose=memory.subarray(32,56),g=memory.subarray(56,472),c=memory.subarray(472);
 g[103]=aspect;c[35]=1024;
 const tick=(cmd,a=0,b=0,dt=0)=>assert.equal(api.projection_step(start,32,start+128,24,start+224,416,cmd,a,b,dt,1024),1);
 const event=(code,x=0,y=0,id=0,flags=0,dt=0)=>assert.equal(api.projection_event(start,32,start+128,24,start+224,416,start+1888,160,code,x,y,id,flags,dt,-1,-1,0,0),1);
 const at=t=>{tick(1,6);tick(6,t)};
 const project=(a,b,c)=>{const q=i=>g[i]*a+g[i+4]*b+g[i+8]*c+g[i+12];return [.5+.5*q(0)/q(3),.5-.5*q(1)/q(3)]};
 const print=()=>project(g[64]-.026,g[65]+.084,g[66]+g[86]);
 return {player,pose,g,c,tick,event,at,project,print}
}
const peak=(a,b)=>a.reduce((v,x,i)=>Math.max(v,Math.abs(x-b[i])),0);
const report={};
for(const aspect of [1,16/9,390/844,844/390,3/4]){
 const live=state(0,aspect),record=state(1,1);
 const {g,player,tick,at,print}=live;
 const stats={direct:0,eye:0,source:0,carriage:0,spot:0,mount:0,blackout:0,mismatch:0,first:0,second:0,worlds:[]};
 const worst={};
 for(let i=0;i<480;i++){
  const t=(i+.5)/24;at(t);record.tick(13,t);
  assert(g.every(Number.isFinite)&&g[51]===-1);
  const a=g.slice();
  if(i===0||a[60]!==stats.worlds.at(-1)[1])stats.worlds.push([i,a[60]]);
  if(a[75]<-5)stats[a[144]>0?'first':'second']++;
  const limit=(k,err)=>{if(err>stats[k]){stats[k]=err;worst[k]=i}};
  if(aspect===1)limit('direct',peak(a,record.g));
  else limit('eye',peak(a.subarray(48,51),record.g.subarray(48,51)));
  if(i===354)assert(print().every(v=>v>.04&&v<.96));
  tick(10);
  assert.equal(player[9],1);
  limit('eye',peak(a.subarray(0,16),g.subarray(0,16)));
  limit('source',peak(a.subarray(52,55),g.subarray(52,55)));
  limit('carriage',peak(a.subarray(392,416),g.subarray(392,416)));
  limit('spot',peak(a.subarray(56,60),g.subarray(56,60)));
  limit('mount',peak(a.subarray(120,136),g.subarray(120,136)));
  limit('blackout',Math.abs(a[55]-g[55]));if(g[60]!==a[60])stats.mismatch++;
 }
 assert.equal(stats.direct,0);assert.equal(stats.eye,0);
 assert(stats.source<.00001&&stats.spot<.00001&&stats.mount<.00001,'continuous transfer');
 assert.equal(stats.carriage,0);assert.equal(stats.blackout,0);assert.equal(stats.mismatch,0);
 assert.deepEqual(stats.worlds,[[0,1],[199,7],[253,2],[331,4]]);
 assert.equal(stats.first,40);assert.equal(stats.second,40);
 console.log(aspect,'480 poses, max transfer error',Math.max(stats.source,stats.spot,stats.mount));
 report[aspect]={...stats,worst};
}
fs.writeFileSync(root+'/review/film-pov.json',JSON.stringify(report,null,2)+'\n');

// Run from the source tree after blood run -- windows and qa/shot-live.cjs.
// All windows stay hidden. The device probe reads real PCM on a paused
// handle, then streams only silence to exercise the system's playback clock.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),cwd=path.resolve(process.env.SL_PLAY_DIR||root+'/out/win/play');
const exe=path.join(cwd,'Second Light.exe');
const call=(program,args,env)=>{
 const r=spawnSync(program,args,{windowsHide:true,cwd,env:{...process.env,...env},timeout:52000,maxBuffer:20*1024*1024});
 if(r.error)throw r.error;
 assert.equal(r.status,0,JSON.stringify([args,env,r.status,r.signal,r.stderr?.toString().slice(0,250)]));
 return r.stdout
};
const run=(n,env={})=>call(exe,[],{SL_TEST:String(n),SL_LENGTH:'1',SL_WIDTH:'1024',SL_HEIGHT:'1024',...env});
const stats=bytes=>Array.from({length:bytes.length/8},(_,i)=>Number(bytes.readBigUInt64LE(i*8)));
const [device,nonzero,errors,draws]=stats(run(5));
assert.equal(errors,0);assert.equal(draws,19);
if(device)assert(nonzero>3000);
console.log('Device and input',device,nonzero,errors,draws);
const report={device,nonzero,errors,draws,window:null,mixes:[],frames:[]};
if(!process.argv.includes('--quick')){
 const [,renders,phase,a,b,c,d,end,sent,frames,elapsed,longest,worst,hz,f1,f2]=stats(run(2));
 const ms=v=>+(v*1000/hz).toFixed(3);
 report.window={renders,phase,atMs:[a,b,c,d,end],sent,frames,duration:ms(elapsed),longestMs:ms(longest),longestFrame:worst,firstMs:ms(f1),secondMs:ms(f2)};
 console.log('Window and message queue',report.window);
 assert.equal(phase,7);assert.equal(renders,frames+3);
 assert(b>8240&&c>b&&d>c&&end>d);
 if(device)assert(sent>=960000,'a full score');
 assert(Math.abs(end-20000)<750,'real loop should last 20 seconds');
}
const mod=new WebAssembly.Module(fs.readFileSync(root+'/site/light.wasm'));
const api=new WebAssembly.Instance(mod,{env:new Proxy({},{get:(_,key)=>()=>{throw Error('unexpected import '+key)}})}).exports;
const table=api.memory.grow(1)*65536;assert.equal(api.projection_tracks(table,24),1);
const [rate,count,maximum,,...sizes]=Array.from(new Uint32Array(api.memory.buffer,table,24));
assert.equal(rate,48000);assert.equal(count,10);
const a=api.memory.grow(Math.ceil(16*maximum/65536))*65536,b=a+8*maximum;
for(let k=0;k<count;k++){
 const n=sizes[k]*2,out=run(4,{SL_SOUND:String(k)});
 assert.equal(out.byteLength,4*n);
 const pcm=new Float32Array(out.buffer,out.byteOffset,n);
 assert.equal(api.projection_sound(a,n,b,n,k),0);
 const dst=new Float32Array(api.memory.buffer,b,n);
 let changes=0,sse=0,peak=0,signal=0;
 for(let i=0;i<n;i++){
  const delta=Math.abs(dst[i]-pcm[i]);if(delta)changes++;
  peak=Math.max(peak,delta);sse+=delta*delta;signal+=dst[i]*dst[i]
 }
 const rms=Math.sqrt(sse/n),relative=Math.sqrt(sse/signal);
 report.mixes.push({k,n,changes,peak,rms,relative});
 console.log('PCM',k,n,changes,peak.toPrecision(3),relative.toPrecision(3));
 assert(peak<.001&&relative<.0005,'native PCM mismatch '+k)
}
for(const frame of [58,173,181,217,296,354,375,448]){
 const raw=run(1,{SL_FRAME:String(frame)});
 assert.equal(raw.length,1024*1024*4);
 const web=call('ffmpeg',['-v','error','-nostdin','-i',root+'/review/view-1024-'+frame+'.png','-f','rawvideo','-pix_fmt','bgra','-'],{});
 assert.equal(web.length,raw.length);
 let sum=0,peak=0,bad=0;
 for(let i=0;i<raw.length;i+=4)for(let c=0;c<3;c++){
  const dif=Math.abs(raw[i+c]-web[i+c]);sum+=dif;
  peak=Math.max(peak,dif);if(dif>8)bad++
 }
 const mae=sum/(1024*1024*3);
 console.log('Frame',frame,mae,peak,bad);
 report.frames.push({frame,mae,peak,bad});
 assert(mae<.5&&bad<4096,'check native frame '+frame+' against Chrome')
}
if(!process.argv.includes('--quick'))fs.writeFileSync(root+'/review/native.json',JSON.stringify(report,null,2)+'\n');

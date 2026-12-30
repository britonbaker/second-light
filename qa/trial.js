// Injected only into the two QA routes. Production has no window hooks.
// The adapter is captured before either version starts asynchronous work.
const trialErrors=[];
let trialDevice,trialAdapter;
const requestDevice=GPUAdapter.prototype.requestDevice;
GPUAdapter.prototype.requestDevice=async function(opts={}){
 if(location.search==='?clock'){
   if(!this.features.has('timestamp-query'))throw Error('timestamp-query unavailable');
   opts={...opts,requiredFeatures:['timestamp-query']}
 }
 trialAdapter=this.info?.architecture||this.info?.vendor||'WebGPU';
 trialDevice=await requestDevice.call(this,opts);
 trialDevice.addEventListener('uncapturederror',e=>trialErrors.push(e.error.message));
 return trialDevice
};
function accessV4({e,p}){
 const words=e.memory.buffer;
 let addr=p;
 const take=(T,n)=>{const v=new T(words,addr,n);addr+=n*T.BYTES_PER_ELEMENT;return v};
 const player=take(Float32Array,32),aim=take(Float32Array,24),data=take(Float32Array,416);
 const state=take(Uint32Array,176),c=take(Float32Array,160);
 addr+=4*(112+128)+32768;
 const field=take(Float32Array,124800),drops=take(Float32Array,67200);
 const abi=[player.byteOffset,32,aim.byteOffset,24,data.byteOffset,416];
 const ok=x=>{if(!x)throw Error('failed Wasm invocation')};
 const gpu={draw(){ok(e.web_submit(p))},prepare(){},done:()=>trialDevice.queue.onSubmittedWorkDone(),release(){}};
 return {gpu,motor:{data,state,c,aim,player,drops,
    configure(...args){ok(e.projection_quality(c.byteOffset,160,...args))},
    event(cmd,a,b,id,flags=0,dt=0,elapsed=-1,active=-1,queued=0,cost=0){
      ok(e.projection_event(...abi,c.byteOffset,160,cmd,a,b,id,flags,dt,elapsed,active,queued,cost))
    },
    tick(...args){ok(e.projection_step(...abi,...args))},
    render(dest){
      if(dest===gpu){gpu.draw();return state[83]/8}
      return e.projection_draw(drops.byteOffset,drops.length,state.byteOffset,state.length,data.byteOffset,data.length,c[38],field.byteOffset,field.length)
    }
 }}
}
window.trial=async({side,copy=false,adaptive=false})=>{
 const deck=document.getElementById('player');
 const begin=performance.now();
 while(deck.dataset.state==='boot'){
   if(performance.now()-begin>20000)throw Error('loading timeout');
   await new Promise(ok=>setTimeout(ok,10))
 }
 if(deck.dataset.state!=='live')throw Error('Unexpected mode '+deck.dataset.state+' '+trialErrors.join(','));
 const canvas=document.querySelector('canvas');
 const {motor,gpu}=accessV4(window.qaRuntime);
 const device=trialDevice,adapter=trialAdapter,errors=trialErrors;
 const options={width:1200,touch:0,cores:12,memory:8,lock:adaptive?0:side===1080?6:side===720?4:2};
 motor.configure(0,1200,12,8,options.lock);
 motor.event(9,innerWidth,innerHeight,0,2);
 gpu.prepare();
 const ctx=canvas.getContext('webgpu');
 if(copy)ctx.configure({device,format:navigator.gpu.getPreferredCanvasFormat(),alphaMode:'opaque',usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC});
 motor.tick(1,5,0,0,side);
 function frame(t,host=gpu){motor.tick(6,t,0,0,side);return motor.render(host)}
 frame(1.43);await gpu.done();
 const ready=performance.now()-begin;
 window.finish=async()=>{await gpu.done();readback?.destroy();if(gpu.release)gpu.release();else {ctx.unconfigure();device.destroy()}return errors};
 let readback;
 window.snapshot=async j=>{
   const pitch=Math.ceil(canvas.width*4/256)*256;
   const buffer=readback??=device.createBuffer({size:pitch*canvas.height,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
   const n=frame(j/30);
   const g=motor.data.slice(),ranges=motor.state.slice(50,51+2*motor.state[50]),drops=motor.drops.slice();
   const encoder=device.createCommandEncoder();
   encoder.copyTextureToBuffer({texture:ctx.getCurrentTexture()},{buffer,bytesPerRow:pitch},[canvas.width,canvas.height]);
   device.queue.submit([encoder.finish()]);
   await buffer.mapAsync(GPUMapMode.READ);
   const pixels=new Uint8Array(buffer.getMappedRange().slice(0));
   buffer.unmap();
   return {pixels,g,ranges,drops:drops.slice(0,n*8)}
 };
 window.reconfigure=async()=>{
   const {c}=motor;
   motor.event(1,1200,1020,0,2);motor.event(6,0,0,7);
   const sizes=[];
   let revision=-1;
   const pump=async()=>{
     if(c[47]===revision)return;
     revision=c[47];gpu.prepare();motor.render(gpu);await gpu.done();
     sizes.push([canvas.width,canvas.height,c[35],c[36],c[37],c[38],c[16]])
   };
   await pump();
   for(let i=0;i<320;i++){motor.event(0,0,0,0,0,.033,-1,-1,0,29);await pump()}
   for(let i=0;i<1700;i++){motor.event(0,0,0,0,0,.016,-1,-1,0,5);await pump()}
   return sizes
 };
 window.gpuClock=async(cycles=3)=>{
   // Record only the body from the first render pass to the end of the
   // output pass. No asset copies or JS timers are included.
   const n=390,queries=device.createQuerySet({type:'timestamp',count:2*n});
   const size=16*n;
   const temp=device.createBuffer({size,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC});
   const output=device.createBuffer({size,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
   const orig=GPUCommandEncoder.prototype.beginRenderPass;
   let index=-1,pass=0;
   GPUCommandEncoder.prototype.beginRenderPass=function(desc){
     if(index>=0){
       pass++;
       if(pass===1)desc={...desc,timestampWrites:{querySet:queries,beginningOfPassWriteIndex:index*2}};
       if(pass===7+motor.state[49])desc={...desc,timestampWrites:{querySet:queries,endOfPassWriteIndex:index*2+1}}
     }
     return orig.call(this,desc)
   };
   try{
     const data=[];
     for(let k=-1;k<cycles;k++){
       for(index=0;index<n;index++){
         pass=0;frame(index/30);
         if(pass!==7+motor.state[49])throw Error('pass count '+pass);
         if(index%12===11)await gpu.done()
       }
       index=-1;
       const enc=device.createCommandEncoder();
       enc.resolveQuerySet(queries,0,2*n,temp,0);
       enc.copyBufferToBuffer(temp,0,output,0,size);
       device.queue.submit([enc.finish()]);
       await output.mapAsync(GPUMapMode.READ);
       const times=new BigUint64Array(output.getMappedRange()),ms=[];
       for(let j=0;j<n;j++){
         if(times[2*j]===0n||times[2*j+1]<times[2*j])throw Error('unusable timestamps');
         ms.push(Number(times[2*j+1]-times[2*j])*1e-6)
       }
       output.unmap();
       if(k>=0)data.push(ms)
     }
     return data
   }finally{
     GPUCommandEncoder.prototype.beginRenderPass=orig;
     temp.destroy();output.destroy();queries.destroy()
   }
 };
 window.timing=async({cycles=1,batch=1,only='',count=390})=>{
   const empty={draw(){}},host=only?empty:gpu;
   let peak=0;
   const warm=only?3:1;
   const a=only==='snow'?105:0,b=only==='snow'?172:count;
   const rounds=[];
   for(let k=-warm;k<cycles;k++){
     let cpu=0,snow=0,nsnow=0,sum=0;
     const times=[];
     const begin=performance.now();
     for(let j=a;j<b;j++){
       const start=performance.now();
       const drops=frame(j/30,host);
       const submit=performance.now()-start;
       if(!only&&((j-a+1)%batch===0||j===b-1))await gpu.done();
       if(batch===1&&!only)times.push(performance.now()-start);
       peak=Math.max(peak,drops);sum+=drops;
       if(drops){snow+=submit;nsnow++}
       cpu+=submit
     }
     const duration=performance.now()-begin;
     if(k>=0)rounds.push({ms:duration/(b-a),cpu:cpu/(b-a),snow:snow/nsnow,nsnow,sum,peak,times})
   }
   return rounds
 };
 return {side,ready,adapter,options,errors,canvas:canvas.width,height:canvas.height}
};

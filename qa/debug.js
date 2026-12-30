// Test-only reads inside the new mount. Recreate views after memory growth.
window.qaState=()=>{
    const {e,p,r}=window.qaRuntime;
    let a=p;
    const take=(T,n)=>{const v=new T(e.memory.buffer,a,n);a+=n*T.BYTES_PER_ELEMENT;return v};
    const player=take(Float32Array,32),aim=take(Float32Array,24),data=take(Float32Array,416);
    const cache=take(Uint32Array,176),c=take(Float32Array,160);
    a+=4*(112+128+124800+67200)+32768;
    const [status,revision,draws,activeFrames,skipped,flakes,buffered,ready,playing,shots,raf,compiled,uploaded,variants,warming,warmed,local,media]=take(Uint32Array,18);
    a+=64;
    const [origin,,cost]=take(Float64Array,3);
    const xyz=[data[64]-.026,data[65]+.084,data[66]+data[86]];
    const project=i=>data[i]*xyz[0]+data[4+i]*xyz[1]+data[8+i]*xyz[2]+data[12+i];
    const point=[.5+.5*project(0)/project(3),.5-.5*project(1)/project(3)];
    const steps=Array.from({length:16},(_,i)=>r[244+i]?.buffer).filter(Boolean).map(b=>b===r[242]?8:b===r[243]?9:0).filter(Boolean);
    const ctx=r[220],audio={mix:playing-1,ready,output:ctx?.state||'idle',presses:shots,steps};
    const travel=data[60]===4&&data[75]<-4.7&&data[79]>0?Math.sign(data[144]):0;
    return {mode:['boot','live','film','pending'][status],revision,side:c[35],draws,activeFrames,skipped,flakes,buffered,started:c[0],raf,
      compiled,uploaded,variants,warming,warmed,local,media,world:data[60],power:data[55],contact:point,travel,
      state:Object.fromEntries(Object.entries(f).map(([k,i])=>[k,player[i]])),
      audio,aim:Array.from(aim.slice(0,3)),time:playing&&ctx?.state==='running'?ctx.currentTime-origin:-1,
      quality:Array.from(c.slice(32,49)),rack:Array.from(c.slice(0,30)),cost}
  };

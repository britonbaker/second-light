// QA only. Observe the native streaming result and first game instance.
// Do not wrap the methods used by the Wasm binding layer.
if(window.WebAssembly?.instantiateStreaming){
  const start=WebAssembly.instantiateStreaming,Instance=WebAssembly.Instance;
  let table,game;
  const refresh=()=>{
    if(!(table&&game))return;
    const context=table.get(39);
    if(!context||context[1]!==game.memory)return;
    const r=new Proxy([],{
      get(a,k){if(k==='length')return table.length;
        if(k==='slice')return (i,j)=>Array.from({length:j-i},(_,n)=>table.get(i+n));
        return table.get(Number(k))}
    });
    window.qaRuntime={e:game,p:context[2],r,table};
  };
  WebAssembly.instantiateStreaming=async function(...args){
    const o=await start(...args);
    if(o.instance.exports.handles){table=o.instance.exports.handles;refresh()}
    return o
  };
  WebAssembly.Instance=new Proxy(Instance,{construct(target,args,c){
    const o=Reflect.construct(target,args,c);
    if(o.exports.projection_step&&!game){game=o.exports;queueMicrotask(refresh)}
    return o
  }});
}

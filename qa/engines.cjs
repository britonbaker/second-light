// Engine matrix. A Windows WebKit runner is a separate test from Safari.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),pw=require(process.env.PW_CORE||'playwright-core');
const root=path.resolve(__dirname,'..'),base='http://127.0.0.1:'+Number(process.argv[2])+'/';
const offline=pathToFileURL(root+'/out/Second Light.html').href;
const folder=path.join(root,'review','offline');
fs.mkdirSync(folder,{recursive:true});
for(const [from,name] of [['out/local.html','Second Light.html'],['site/film.mp4','film.mp4'],['site/portrait.mp4','portrait.mp4']]){
 fs.copyFileSync(path.join(root,from),path.join(folder,name))
}
const sibling=pathToFileURL(path.join(folder,'Second Light.html')).href;
// Run the unmodified audio worker even on engines without a GPU adapter.
// This fixture is separate from the network and playback checks below.
async function verifyWorker(browser){
 const p=await browser.newPage();
 try{
   await p.route(base+'audio-only',r=>{
     const html=fs.readFileSync(root+'/site/index.html','utf8').replace('<script id="binary"','<script type="text/plain" id="binary"');
     return r.fulfill({status:200,contentType:'text/html',body:html})
   });
   await p.goto(base+'audio-only');
   const out=await p.evaluate(async()=>{
     const source=document.getElementById('binary'),data=document.getElementById('w');
     const module=await WebAssembly.compile(await (await fetch(source.dataset.module)).arrayBuffer());
     const url=URL.createObjectURL(new Blob([source.text],{type:'text/javascript'}));
     const worker=new Worker(url,{name:data.href});
     const clips=[];let timer,started=false;
     try{
       await new Promise((resolve,reject)=>{
         timer=setTimeout(()=>reject(Error('worker did not complete')),10000);
         worker.onerror=e=>reject(Error('worker '+e.message));
         worker.onmessageerror=()=>reject(Error('invalid message'));
         worker.onmessage=({data})=>{
           if(!started){
             if(data!==1)return reject(Error('worker handshake'));
             started=true;worker.postMessage([module,40]);return
           }
           if(!data){resolve();return}
           const {k,left,right,rate}=data;
           if(rate!==48000||left.length!==right.length)return reject(Error('channel metadata'));
           const samples=new Float32Array(left.length*2);
           samples.set(left);samples.set(right,left.length);
           clips.push(crypto.subtle.digest('SHA-256',samples).then(digest=>({
             k,frames:left.length,sha256:[...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('')
           })))
         }
       });
       return {mixes:(await Promise.all(clips)).sort((a,b)=>a.k-b.k),bytes:new TextEncoder().encode(source.text).length}
     }finally{clearTimeout(timer);worker.terminate();URL.revokeObjectURL(url)}
   });
   const expected=JSON.parse(fs.readFileSync(root+'/qa/sound.json','utf8')).mixes.sort((a,b)=>a.k-b.k);
   assert.deepEqual(out.mixes,expected);
   assert.equal(out.bytes,66);
   return {matched:out.mixes.length,scriptBytes:out.bytes}
 }finally{await p.close()}
}
async function probe(browser,engine,kind){
 const phone=kind!=='wide';
 const p=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1366,height:768},hasTouch:phone});
 const report={engine,kind,errors:[],requests:[]};
 p.setDefaultTimeout(12000);
 p.on('pageerror',e=>report.errors.push(e.message.slice(0,140)));
 p.on('request',req=>{if(req.url().startsWith('http'))report.requests.push(new URL(req.url()).pathname)});
 try {
  await p.goto(kind==='offline'?offline:kind==='sibling'?sibling:base);
  await p.waitForSelector('#player:not([data-state=boot])');
  report.state=await p.locator('#player').getAttribute('data-state');
  if(report.state==='live'){
   await p.waitForSelector('#toggle[aria-label="Pause"]');
   if(phone)await p.touchscreen.tap(115,436);else await p.mouse.move(410,374);
   await p.waitForFunction(()=>document.getElementById('status').textContent==='Manual');
   report.pixels=await p.evaluate(()=>{const c=document.querySelector('canvas');return [c.width,c.height]});
   assert(!report.requests.some(x=>x.endsWith('.mp4')));
   report.ok=true
  }else{
   const meta=()=>p.evaluate(()=>{const v=document.querySelector('video');return {lens:v.dataset.lens,file:v.currentSrc.startsWith('data:')?'data':v.currentSrc.split('/').at(-1),width:v.videoWidth,height:v.videoHeight,time:v.currentTime,error:v.error?.code||0,muted:v.muted,paused:v.paused,save:!!document.querySelector('html[data-unavailable] #recording[download]')}});
   const started=()=>p.waitForFunction(()=>document.querySelector('video').currentTime>.12||document.querySelector('html[data-unavailable] #recording[download]'),null,{timeout:6000}).catch(()=>{});
   await started();report.video=await meta();
   if(report.video.paused&&await p.locator('#entry').isVisible()){
    await p.locator('#entry').click();await started();report.video=await meta();report.manual=true
   }
   if(report.video.save){
    const [file]=await Promise.all([p.waitForEvent('download',{timeout:6000}),p.locator('#recording').click()]);
    report.saved=fs.readFileSync(await file.path()).equals(fs.readFileSync(root+'/assets/'+(phone?'portrait':'film')+'.mp4'));
   }
   if(engine==='webkit'&&kind!=='offline'){
    await p.waitForTimeout(630);
    await p.screenshot({path:root+'/review/kit-'+kind+'.png'});
    report.video=await meta();
   }
   if(report.video.time>.1)report.decoded=await p.evaluate(async()=>{
    const v=document.querySelector('video');
    if(!v.requestVideoFrameCallback)return null;
    return Promise.race([new Promise(res=>v.requestVideoFrameCallback((_,m)=>res([m.width,m.height]))),new Promise(res=>setTimeout(()=>res(null),950))]);
   });
   const shape=phone?[640,1280]:[1280,720];
   // The Windows port can report a presentation size for file://.
   // Check decoded frames first, then pair playback and the selected file.
   const matches=report.decoded?report.decoded[0]===shape[0]&&report.decoded[1]===shape[1]:engine==='webkit'?
    (kind==='sibling'?report.video.file==='portrait.mp4':Math.abs(report.video.width/report.video.height-shape[0]/shape[1])<.005):
     report.video.width===shape[0]&&report.video.height===shape[1];
   report.ok=!!(report.video.time>.1&&matches&&!report.video.error&&report.video.lens===(phone?'tall':'wide'))||!!report.saved;
   if(kind==='tall')assert(!report.requests.includes('/film.mp4'));
  }
 }catch(e){report.problem=e.message.slice(0,146)}
 finally{await p.close()}
 return report
}
(async()=>{
 const output=[];
 for (const engine of ['chromium','webkit','firefox']){
  const browser=await pw[engine].launch(engine==='chromium'?{channel:'chrome',headless:true,args:['--enable-gpu','--mute-audio']}:{headless:true});
  try {
   const worker=await verifyWorker(browser);
   const item={engine,version:browser.version(),worker,runs:[]};output.push(item);
   console.log(engine,item.version,worker);
   for(const kind of ['wide','tall','sibling','offline']){
    const row=await probe(browser,engine,kind);item.runs.push(row);
    console.log(kind,row.state,row.ok,row.problem||'',row.saved?'save':row.video?.width||row.pixels,row.errors);
    fs.writeFileSync(root+'/review/engines.json',JSON.stringify(output,null,2));
   }
  } finally {await browser.close()}
 }
 assert(output.every(e=>e.runs.every(r=>r.ok&&r.errors.length===0)));
})().catch(e=>{console.error(e.message.slice(0,500));process.exitCode=1});

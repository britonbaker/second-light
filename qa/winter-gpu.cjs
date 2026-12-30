// Use the original projector camera at identical times for every build.
// Inject the existing local QA probes in memory, never edit prior releases.
const {run,base,root}=require('./open.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const original=process.env.SL_PREVIOUS||path.resolve(root,'..','blood-snow-district-v19');
const read=p=>fs.readFileSync(p,'utf8');
const crossing=process.env.SL_SHOT==='crossing';
const clock=crossing?read(root+'/qa/trial.js')
 .replace('const n=390,queries','const n=48,queries')
 .replace('pass=0;frame(index/30);','pass=0;frame(7.823+(index%24)*.004+(index>=24?3.20:0));if(motor.data[60]!==4||!motor.state[87])throw Error("Wide culled "+index);')
 :read(root+'/qa/trial.js')
 .replace('const n=390,queries','const n=70,queries')
 .replace('pass=0;frame(index/30);','pass=0;motor.tick(13,(260.5+index)/24,0,0,side);if(motor.data[60]!==2||motor.data[55]<.90||motor.data[63]!==1)throw Error("wrong pose "+index);const particles=motor.render(gpu);if(!particles)throw Error("empty city");');
const setup=read(root+'/qa/observe.js')+'\n'+clock;
const quantiles=arr=>{const a=[...arr].sort((a,b)=>a-b),rank=f=>+a[Math.ceil(a.length*f)-1].toFixed(3);return {n:a.length,median:rank(.50),p95:rank(.95)}};
run(async browser=>{
 const result={version:browser.version(),units:'GPU ms per frame, first through last pass',frames:crossing?['7.823..7.915','11.023..11.115']:[260,329],runs:[]};
 for(const build of process.argv.slice(3).length?process.argv.slice(3):['Winter','Blood','Blood','Winter']){
  const dir=(build==='Winter'?original:root)+'/site/';
  const page=await browser.newPage({viewport:{width:1024,height:1024}});
  const issues=[];page.on('pageerror',e=>issues.push(e.message.slice(0,180)));
  page.on('console',m=>{if(m.type()==='error')issues.push(m.text().slice(0,180))});
  await page.route(base+'**',r=>{
   const name=new URL(r.request().url()).pathname.slice(1);
   if(name==='bench')return r.fulfill({contentType:'text/html',body:read(dir+'index.html').replace('</head>',()=>'<script>'+setup+'</script></head>')});
   if(name==='scene.bin'||name==='light.wasm')return r.fulfill({contentType:name.endsWith('wasm')?'application/wasm':'application/octet-stream',path:dir+name});
   return r.abort()
  });
  await page.goto(base+'bench?clock');
  await page.waitForSelector('#player:not([data-state=boot])',{timeout:15000});
  await page.keyboard.press('Space');
  const metrics=await page.evaluate(async()=>{
    const info=await window.trial({side:1080});
    const samples=await gpuClock(5);
    const errors=await finish();
    return {info,samples,errors}
  });
  await page.close();
  assert.deepEqual([...metrics.errors,...issues],[]);
  const run={build,...metrics.info,...quantiles(metrics.samples.flat())};
  console.log(JSON.stringify(run));result.runs.push({...run,samples:metrics.samples});
 }
 for(const name of new Set(result.runs.map(r=>r.build))){
   const q=quantiles(result.runs.filter(r=>r.build===name).flatMap(r=>r.samples.flat()));
   console.log(name,q);result[name]=q
 }
 fs.writeFileSync(path.join(root,'review',crossing?'crossing-gpu.json':'winter-gpu.json'),JSON.stringify(result,null,2));
});
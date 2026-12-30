// Probe native Wasm script loading with the very same browser bridge.
// Look for a working mount. Do not infer execution from a successful GET.
const {run,base,root}=require('./open.cjs');
const fs=require('node:fs'),assert=require('node:assert/strict');
run(async browser=>{
 const html=fs.readFileSync(root+'/site/index.html','utf8');
 const host=html.match(/<script id="binary"[^>]*>([^<]*)<\/script>/)[1];
 const code=fs.readFileSync(root+'/out/refs.wasm');
 const report={version:browser.version(),bootBytes:Buffer.byteLength(host),host,tests:[]};
 const imports=WebAssembly.Module.imports(new WebAssembly.Module(code));
 report.bindings=[...new Set(imports.map(i=>i.module))];
 const unavailable=['javascript-disabled','wasm-missing','streaming-missing'];
 for(const mode of ['application/wasm','module',...unavailable,'standard']){
  const page=await browser.newPage({viewport:{width:854,height:480},javaScriptEnabled:mode!=='javascript-disabled'});
  const messages=[],requests=[],errors=[];
  page.on('console',m=>{if(m.type()==='error')messages.push(m.text().slice(0,260))});
  page.on('request',r=>{if(r.url().startsWith('http'))requests.push(new URL(r.url()).pathname)});
  page.on('pageerror',e=>errors.push(e.message.slice(0,180)));
  if(mode==='wasm-missing')await page.addInitScript(()=>Object.defineProperty(globalThis,'WebAssembly',{value:undefined}));
  if(mode==='streaming-missing')await page.addInitScript(()=>Object.defineProperty(WebAssembly,'instantiateStreaming',{value:undefined}));
  if(unavailable.includes(mode)&&mode!=='javascript-disabled')await page.addInitScript(()=>{
    // Loading the data URL would be invisible to the HTTP request log.
    globalThis.fetch=()=>{throw Error('unexpected bridge fetch')};
  });
  const bare=mode==='application/wasm'||mode==='module';
  const content=bare?html.replace('<script id="binary"','<script type="'+mode+'" src="./refs.wasm" id="binary"').replace(host,''):html;
  await page.route(base+'entry',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:content}));
  await page.route(base+'refs.wasm',r=>r.fulfill({contentType:'application/wasm',body:code}));
  await page.goto(base+'entry');
  if(mode==='standard')await page.waitForSelector('#player[data-state=live]');
  else if(bare)await page.waitForTimeout(1400);
  const state=await page.locator('#player').getAttribute('data-state');
  const fallback=await page.locator('#recording').isVisible();
  const poster=await page.locator('#still').evaluate(img=>[img.naturalWidth,img.naturalHeight]);
  if(mode==='standard'){assert.equal(fallback,false);assert.equal(state,'live');assert.deepEqual(errors,[])}
  assert.deepEqual(poster,[1280,720]);
  const sample={mode,state,requests,messages,errors,fallback,poster};
  if(unavailable.includes(mode)){
    assert(fallback);assert.deepEqual(errors,[]);
    assert(!requests.some(p=>p.endsWith('.wasm')||p.endsWith('.bin')));
    assert.equal(await page.locator('#vertical').isVisible(),false);
    await page.setViewportSize({width:390,height:844});
    await page.waitForSelector('#vertical',{state:'visible'});
    assert(!await page.locator('#recording').isVisible());
    assert.equal(await page.locator('#vertical').getAttribute('href'),'./portrait.mp4');
    assert(!requests.some(p=>p.endsWith('.mp4')));
    sample.phoneLink='portrait.mp4';
  }
  report.tests.push(sample);console.log(mode,state,requests,errors.map(e=>e.slice(0,70)),fallback);
  await page.close();
 }
 fs.writeFileSync(root+'/review/entry.json',JSON.stringify(report,null,2)+'\n');
});

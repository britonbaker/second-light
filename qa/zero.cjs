// Test observable execution independently of the game's host imports.
// An unreachable start traps only after a real instantiation. The final
// control starts exactly those bytes through the supported browser API.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const pw=require(process.env.PW_CORE||'playwright-core');
const root=path.resolve(__dirname,'..');
const base='http://127.0.0.1:'+Number(process.argv[2])+'/';
const trap=Buffer.from('0061736d01000000010401600000030201000801000a05010300000b','hex');
assert(WebAssembly.validate(trap));assert.throws(()=>new WebAssembly.Instance(new WebAssembly.Module(trap)),WebAssembly.RuntimeError);
const refs=fs.readFileSync(root+'/out/refs.wasm'),html=fs.readFileSync(root+'/site/index.html','utf8');
const output={imports:[...new Set(WebAssembly.Module.imports(new WebAssembly.Module(refs)).map(i=>i.module))],browsers:[]};
(async()=>{
 for(const type of ['chromium','firefox','webkit']){
 const browser=await pw[type].launch(type==='chromium'?{channel:'chrome',headless:true,args:['--enable-gpu','--mute-audio']}:{headless:true});
 try{
 const report={type,version:browser.version(),probes:[]};output.browsers.push(report);
 for(const mode of ['application/wasm','wasm','module','module-inline','module-game','api-control']){
 const p=await browser.newPage({viewport:{width:720,height:720}});
 const errors=[],messages=[],requests=[];
 p.on('console',e=>{if(e.type()==='error')messages.push(e.text().slice(0,200).replaceAll(base,'/'))});
 p.on('request',e=>{if(e.url().startsWith(base))requests.push(e.url().slice(base.length))});
 p.on('pageerror',e=>errors.push(e.message.slice(0,180)));
 let file=mode==='module-inline'?'data:application/wasm;base64,'+trap.toString('base64'):'trap.wasm';
 let body='<script type="'+(mode.startsWith('module')?'module':mode)+'" src="'+file+'"></script>';
 if(mode==='module-game')body=html.replace(/<script id="binary"([^>]*)>[^<]*<\/script>/,'<script type="module" src="./refs.wasm" id="binary"$1></script>');
 if(mode==='api-control')body='<script>WebAssembly.instantiateStreaming(fetch("trap.wasm")).catch(e=>{document.title=e.name})</script>';
 await p.route(base+'zero',r=>r.fulfill({body,contentType:'text/html; charset=utf-8'}));
 for(const [f,b] of [['trap.wasm',trap],['refs.wasm',refs]])await p.route(base+f,r=>r.fulfill({body:b,contentType:'application/wasm'}));
 await p.goto(base+'zero');await p.waitForLoadState('load');
 if(mode==='api-control')await p.waitForFunction(()=>document.title==='RuntimeError',null,{timeout:4000});
 else if(mode==='module-game')await p.waitForTimeout(900);
 else await p.waitForTimeout(130);
 const state=await p.evaluate(()=>({title:document.title,player:document.querySelector('#player')?.dataset.state}));
 report.probes.push({mode,requests,errors,messages,...state});
 console.log(type,mode,requests.join(' '),errors.length,messages.length,state.player||state.title||'-');
 await p.close()
 }
 }finally{await browser.close()}
 }
 fs.writeFileSync(root+'/review/zero.json',JSON.stringify(output,null,2)+'\n');
})()
const {base,root,open,run,shot}=require('./open.cjs');
const fs=require('node:fs'),assert=require('node:assert/strict');
run(async browser=>{
 const results=[];
 for(const kind of ['no-adapter','device-denied','interrupted-scene','gpu-lost','reduced','workers-off','safe-replay']){
  const page=await browser.newPage({viewport:{width:1024,height:576}});
  const requests=[],errors=[],notes=[];page.setDefaultTimeout(10500);
  page.on('request',r=>{if(r.url().startsWith('http'))requests.push(new URL(r.url()).pathname)});
  page.on('pageerror',e=>errors.push(e.message.slice(0,150)));
  page.on('console',m=>{if(['error','warning'].includes(m.type()))notes.push(m.text().slice(0,150))});
  await page.addInitScript(k=>{
    if(k==='no-adapter')GPU.prototype.requestAdapter=async()=>null;
    if(k==='device-denied')GPUAdapter.prototype.requestDevice=async()=>{throw Error('simulated device refusal')};
    if(k==='reduced')Object.defineProperty(navigator,'hardwareConcurrency',{value:2});
    if(k==='workers-off')Object.defineProperty(self,'Worker',{value:undefined});
  },kind);
  if(kind==='interrupted-scene')await page.route('**/scene.bin',r=>r.fulfill({contentType:'application/octet-stream',body:Buffer.from([0,1,2,3,4,5,6])}));
  await page.goto(base+'checks');
  const mode=async()=>page.locator('#player').getAttribute('data-state');
  await page.waitForSelector('#player:not([data-state=boot])');let initial=await mode(),detail={};
  if(kind==='gpu-lost'){assert.equal(initial,'live');await page.evaluate(()=>qaRuntime.r[40].destroy())}
  if(['gpu-lost','no-adapter','device-denied','interrupted-scene'].includes(kind)){
    await page.waitForFunction(()=>document.querySelector('video').currentTime>.2);
    assert.equal(await mode(),'film');
    if(['no-adapter','device-denied'].includes(kind))assert(!requests.some(x=>x.endsWith('bin')||x.endsWith('wasm')));
    assert(!requests.includes('/portrait.mp4'));
    detail={continued:true};
  }else{
    assert.equal(initial,'live');
    if(kind==='reduced'){
     // Check the low-core ceiling at startup, then verify that the active
     // size follows the governor through the two sweeps and into the snow.
     const initialProfile=await page.evaluate(()=>[picture.width,picture.height,qaState().quality[4],qaState().quality[1]]);
     assert.deepEqual(initialProfile,[720,405,1,1]);
     // The snow cue itself is at 10.50 s. Allow time for its first visible frame.
     await page.waitForFunction(()=>qaState().world===2&&qaState().flakes>0,null,{timeout:16000});
     detail=await page.evaluate(()=>[picture.width,picture.height,qaState().quality[4],qaState().flakes,qaState().quality[0],qaState().quality[1]]);
     assert.equal(detail[5],1);assert([0,1].includes(detail[4]));
     assert.deepEqual(detail.slice(0,3),detail[4]===1?[720,405,1]:[576,324,1]);
     assert(detail[3]>0);await shot(page,'reduced');
    } else if(kind==='workers-off'){
     await page.waitForFunction(()=>qaState().audio.ready===10);await page.locator('#sound').click();
     await page.waitForFunction(()=>qaState().audio.output==='running');detail=await page.evaluate(()=>qaState().audio);
    } else {
     await page.mouse.move(320,271);
     await page.waitForFunction(()=>qaState().state.held===1);
     for(const [w,h] of [[1728,720],[320,700],[1920,540],[412,915],[915,412],[1365,768],[360,740],[1024,576]]){
       await page.setViewportSize({width:w,height:h});
       await page.waitForFunction(([w,h])=>Math.abs(picture.width/picture.height-w/h)<.008,[w,h]);
       const q=await page.evaluate(()=>[qaState().state.held,qaState().mode,picture.width,picture.height]);
       assert.equal(q[1],'live');assert(q[2]*q[3]<=1168000);detail[w]=q
     }
     await page.keyboard.press('r');await page.waitForFunction(()=>qaState().state.held===0);
     await page.keyboard.press('4');await page.waitForFunction(()=>qaState().state.layer===6);
     await page.keyboard.press('6');await page.waitForFunction(()=>qaState().state.layer===5);
    }
    assert(!requests.some(p=>p.endsWith('.mp4')));
  }
  const row={kind,initial,final:await mode(),detail,errors,notes,requests};
  results.push(row);console.log(kind,initial,row.final,errors,notes.slice(0,1));
  assert.deepEqual(errors,[]);await page.close();
  fs.writeFileSync(root+'/review/resilience.json',JSON.stringify(results,null,2));
 }
});

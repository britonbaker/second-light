const {run,base,open,root}=require('./open.cjs');
const fs=require('node:fs'),assert=require('node:assert/strict');
run(async browser=>{
 const {page,notes,errors}=await open(browser,base);
 const list=['stage','post'];
 const info=await page.evaluate(async source=>{
  const gpu=await navigator.gpu.requestAdapter(),device=await gpu.requestDevice();
  try{return await Promise.all(source.map(async code=>Array.from((await device.createShaderModule({code}).getCompilationInfo()).messages,x=>[x.lineNum,x.linePos,x.type,x.message])))}finally{device.destroy()}
 },list.map(k=>fs.readFileSync(root+'/assets/'+k+'.wgsl','utf8')));
 const state=await page.locator('#player').getAttribute('data-state');
 console.log({state,notes,errors},JSON.stringify(info).slice(0,700));
 assert.deepEqual(info,[[],[]]);assert.equal(state,'live');assert.deepEqual(errors,[])
})
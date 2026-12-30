// Local still proofs of the exact GPU program used for the square movie.
const {run,base,root,open}=require('./open.cjs'), {freeze}=require('./stills.cjs');
const assert=require('node:assert/strict'), fs=require('node:fs');
run(async browser=>{
 const size=Number(process.env.SL_PROOF_SIZE||720),macro=!!process.env.SL_CITY;
 const {page,errors,notes}=await open(browser,base+'checks',{viewport:{width:size,height:size},deviceScaleFactor:1});
 page.on('console',m=>{if(/error|warning/.test(m.type()))console.log(m.text().slice(0,750))});
 console.log('init',await page.locator('#player').getAttribute('data-state'),errors,notes);
 await freeze(page);
 const rows=[];
 for(const frame of process.argv.slice(3).map(Number)){
   const state=await page.evaluate(async ({index,macro})=>{
     lab.tick(macro?14:13,(index+.5)/24,0,0,lab.c[35]);
     await lab.present();
     return {frame:index,mode:lab.data[60],power:lab.data[55],wide:lab.cache[87],flakes:lab.cache[83]/8,eye:Array.from(lab.data.slice(48,52)),lamp:Array.from(lab.data.slice(52,60)),hand:lab.project(-2.145,.584,.014),grip:lab.project(...lab.data.slice(132,135))};
   },{index:frame,macro});
   rows.push(state);
   await page.screenshot({path:root+'/review/'+(macro?'close-':'look-')+frame+'.png',type:'png'});
 }
 fs.writeFileSync(root+'/review/look.json',JSON.stringify(rows,null,2));
 console.log('frames',rows.map(r=>[r.frame,r.mode,r.wide||r.flakes].join('/')).join(', '),'errors',errors,'notes',notes);assert.deepEqual(errors,[]);
});

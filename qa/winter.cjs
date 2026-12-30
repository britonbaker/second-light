// Exercise the actual player path, not the two recording cameras.
const {run,base,root,open,shot}=require('./open.cjs'),{freeze}=require('./stills.cjs');
const assert=require('node:assert/strict');
run(async browser=>{
 const times=[.63,7.32,9.5,10.78,11.42,12.365,13.12,14.68,15.59,18.79];
 for(const [width,height] of [[1280,720],[390,844]]) {
  const {page,errors,notes,requests}=await open(browser,base+'checks',{viewport:{width,height},deviceScaleFactor:1});
  await freeze(page);
  let samples=[];
  for(const time of times) {
   const data=await page.evaluate(t=>lab.time(t),time);
   samples.push([time,data[0],data[1]]);
   if(data[0]===2 && data[1]>.2)await shot(page,'winter-'+width+'-'+time);
  }
  assert.ok(samples.some(x=>x[1]===2&&x[2]>.85));
  console.log(width,JSON.stringify(samples),errors,notes,requests);
  assert.deepEqual(errors,[]);
  await page.close();
 }
});
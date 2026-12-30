// Exercise the actual stand-alone game using the public controls only.
const {run,open,root,shot}=require('./open.cjs'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
run(async browser=>{
 const url=pathToFileURL(process.argv[3]||root+'/out/Second Light.html').href;
 const {page,errors,requests}=await open(browser,url,{viewport:{width:1280,height:800}});
 assert.equal(await page.locator('#player').getAttribute('data-state'),'live');
 await page.keyboard.press('c');
 await page.waitForFunction(()=>document.getElementById('status').textContent==='Manual');
 await page.waitForTimeout(455);
 await shot(page,'delivered-city');
 await page.keyboard.press('r');
 await page.waitForFunction(()=>document.getElementById('status').textContent==='Auto');
 assert.deepEqual(errors,[]);
 assert.deepEqual(requests,[]);
 console.log('Passed offline Chrome', browser.version(), 'City, replay and zero network requests');
});

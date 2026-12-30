// Production documents, no runtime instrumentation. Controls, viewport,
// recording fallback, and the two offline launch paths.
const {base,root,local,open,run,shot}=require('./open.cjs');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs'),assert=require('node:assert/strict');
const folder=root+'/review/offline';
fs.mkdirSync(folder,{recursive:true});
for(const [from,name] of [['out/local.html','Second Light.html'],['site/film.mp4','film.mp4'],['site/portrait.mp4','portrait.mp4']])
 fs.copyFileSync(root+'/'+from,folder+'/'+name);
const sibling=pathToFileURL(folder+'/Second Light.html').href;
run(async browser=>{
 const results=[];
 for(const film of [false,true])for(const [kind,url] of [['web',base],['single',local],['pair',sibling]]){
  const {page,requests,notes,errors}=await open(browser,url,{viewport:{width:1366,height:768}},film);
  page.setDefaultTimeout(5500);
  const doc=fn=>page.evaluate(fn),click=s=>page.locator('#'+s).click(),key=s=>page.keyboard.press(s);
  const title=s=>page.locator('#'+s).getAttribute('aria-label');
  const state=await page.locator('#player').getAttribute('data-state'),summary={kind,state,requests,notes,errors};
  console.log(kind,state);assert.equal(state,film?'film':'live');
  if(film){
   await page.waitForFunction(()=>film.currentTime>.18);
   const meta=await doc(()=>[film.videoWidth,film.videoHeight,film.muted,film.controls,film.loop,film.playsInline,film.duration,film.error?.code||0]);
   assert.deepEqual(meta,[1280,720,true,true,true,true,20,0]);summary.video=meta;
   assert(!requests.includes('/portrait.mp4'));
   await page.setViewportSize({width:390,height:844});
   await page.waitForFunction(()=>film.videoWidth===640&&film.videoHeight===1280&&film.currentTime>.27&&!film.paused);
   await doc(()=>{film.pause();film.currentTime=15.59});
   await page.waitForFunction(()=>film.readyState>=2&&!film.seeking);
   if(kind==='web')await shot(page,'film-tall');
   await page.setViewportSize({width:844,height:390});
   await page.waitForFunction(()=>film.videoWidth===1280&&film.readyState>=2&&!film.seeking).catch(async e=>{console.log(await doc(()=>[film.readyState,film.videoWidth,film.currentTime,film.paused,film.preload,film.error?.code]));throw e});
   const still=await doc(()=>[film.currentTime,film.paused]);assert.ok(still[1]&&Math.abs(still[0]-15.59)<.15,'preserve pause '+still);
   await doc(()=>film.play());await page.waitForFunction(()=>film.currentTime>8);
   if(kind==='web'){
    assert(!requests.includes('/light.wasm')&&!requests.includes('/scene.bin'));
    await shot(page,'fallback');
   }
  }else{
   assert.equal(await title('toggle'),'Pause');assert.equal(await title('sound'),'Enable sound');
   await page.waitForTimeout(220);
   const shape=async()=>doc(()=>{const r=picture.getBoundingClientRect();return [r.x,r.y,r.width,r.height,picture.width,picture.height,document.documentElement.scrollWidth,document.documentElement.scrollHeight]});
   summary.area=await shape();assert.deepEqual(summary.area,[0,0,1366,768,1366,768,1366,768]);
   assert(!await page.locator('#entry').isVisible());
   assert.equal(await page.locator('#status').innerText().then(x=>x.toLowerCase()),'auto');
   if(kind==='web'){
    await shot(page,'game');
    await click('sound');await page.waitForSelector('#sound[aria-label="Mute"]');
    await click('sound');assert.equal(await title('sound'),'Unmute');
    await key('m');assert.equal(await title('sound'),'Mute');
    await click('toggle');assert.equal(await title('toggle'),'Resume');
    await page.setViewportSize({width:390,height:844});await page.waitForFunction(()=>picture.width<picture.height);
    summary.paused=await shape();assert.deepEqual(summary.paused,[0,0,390,844,390,844,390,844]);
    await click('entry');assert.equal(await title('toggle'),'Pause');
    await click('info');assert(await page.locator('#help').isVisible());await shot(page,'help-phone');
    await key('Escape');assert(!await page.locator('#help').isVisible());
    await page.addStyleTag({content:'#safe{inset:48px 0 34px 0 !important}'});
    await page.setViewportSize({width:391,height:844});await page.waitForFunction(()=>document.querySelector('#toggle').offsetTop===58);
    const safe=await doc(()=>[toggle.offsetTop,meter.offsetTop+meter.offsetHeight,picture.getBoundingClientRect().height]);
    assert.deepEqual(safe,[58,800,844]);summary.safe=safe;
    await page.addStyleTag({content:'#safe{inset:0 59px 21px !important}'});
    await page.setViewportSize({width:844,height:390});await page.waitForFunction(()=>picture.width>picture.height);
    summary.notch=await doc(()=>[expand.offsetLeft+expand.offsetWidth,meter.offsetLeft,picture.getBoundingClientRect().width]);
    assert.deepEqual(summary.notch,[775,69,844]);
    await page.addStyleTag({content:'#safe{inset:0!important}'});
    await page.setViewportSize({width:1536,height:864});await page.waitForFunction(()=>picture.width===1440);
    summary.large=await shape();
    await click('expand');await page.waitForFunction(()=>document.fullscreenElement?.id==='screen');
    await page.waitForSelector('#expand[aria-label="Exit full screen"]');assert.equal(await title('expand'),'Exit full screen');await click('expand');await page.waitForFunction(()=>!document.fullscreenElement);
    await key('r');await page.waitForTimeout(460);await key('h');
    assert.equal(await page.locator('#toggle').count(),0);
    await key('h');await key('p');await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('FPS'));
    await key('p');await key('f');assert.match(await page.locator('#hint').textContent(),/for light/);
    await key('f');await key('Space');await page.waitForSelector('#entry');await key('Space');
    await page.waitForSelector('#toggle[aria-label="Pause"]');await key('r');
    await page.mouse.move(612,415);await page.waitForFunction(()=>document.querySelector('#status').textContent==='Manual');
    await page.mouse.click(612,415);await page.waitForTimeout(400);
    await page.mouse.move(1800,960);await page.waitForFunction(()=>document.querySelector('#status').textContent==='Auto');
   }
   assert.equal(await page.locator('#player').getAttribute('data-state'),'live');
   assert(!requests.includes('/film.mp4')&&!requests.includes('/portrait.mp4'));
  }
  if(kind!=='web')assert.deepEqual(requests,[]);
  assert.deepEqual(errors,[]);
  results.push(summary);await page.close();
 }
 fs.writeFileSync(root+'/review/release-game.json',JSON.stringify({version:browser.version(),results},null,2));
 console.log('All production, fullscreen, safe area, audio, interaction, offline and fallback checks passed');
});

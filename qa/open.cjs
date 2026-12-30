const {chromium}=require("playwright-core");
const fs=require("node:fs"),path=require("node:path"),{pathToFileURL}=require('node:url');
const base='http://127.0.0.1:'+Number(process.argv[2])+'/';
const root=path.resolve(__dirname,'..');
const local=pathToFileURL(root+'/out/Second Light.html').href;
const view={width:960,height:885};
const waitReady=async page=>page.waitForSelector('#player:not([data-state=boot])',{timeout:19000});
const shot=async(page,name)=>page.screenshot({path:root+'/review/'+name+'.png'});
const open=async(browser,href,opts={},film=false,setup=null)=>{
 const page=await browser.newPage({viewport:view,...opts});
 const errors=[],notes=[],requests=[];
 page.on('pageerror',e=>{errors.push(e.message.slice(0,230));console.error('pageerror',e.message.slice(0,180))});
 page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,160));if(['info','warning'].includes(msg.type())&&notes.length<10)notes.push(msg.text().slice(0,160))});
 page.on('request',req=>{const u=req.url();if(u.startsWith('http'))requests.push(new URL(u).pathname)});
 if(setup)await page.addInitScript(setup);
 if(film)await page.addInitScript(()=>Object.defineProperty(navigator,'gpu',{value:undefined}));
 await page.goto(href);await waitReady(page);
 return {page,errors,notes,requests}
};
const run=async fn=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--disable-background-timer-throttling','--mute-audio']});
 try{await fn(browser)}finally{await browser.close()}
};
module.exports={base,root,local,open,shot,run,view};

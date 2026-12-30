const {run,base,root,open,shot}=require('./open.cjs');
const fs=require('node:fs');
const freeze=async page=> {
 if(await page.locator('#player').getAttribute('data-state')!=='live')throw Error("no WebGPU");
 await page.keyboard.press('Space');
 await page.evaluate(()=>{const {e,p,r}=qaRuntime;
 const floats=new Float32Array(e.memory.buffer,p);
 window.lab={e,p,r,floats,player:floats.subarray(0,32),pose:floats.subarray(32,56),data:floats.subarray(56,472),
    cache:new Uint32Array(e.memory.buffer,p+472*4,176),c:floats.subarray(648,808),
    tick(...args){if(!e.projection_step(p,32,p+128,24,p+224,416,...args))throw Error('bad tick')},
    async present(){if(!e.web_submit(p))throw Error('bad submit');await r[42].onSubmittedWorkDone();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))},
    project(x,y,z){const g=this.data;const f=i=>g[i]*x+g[4+i]*y+g[8+i]*z+g[12+i];return [.5+.5*f(0)/f(3),.5-.5*f(1)/f(3)]},
    async time(t){this.player[9]=0;this.tick(6,t,0,0,this.c[35]);await this.present();return [this.data[60],this.data[55],this.data[87],this.data[103],this.project(-1.226,.649,.85)].flat().map(x=>+x.toFixed(3))}
 };
 document.getElementById('panel').style.visibility='hidden'
 })
}
module.exports={freeze};
if(require.main===module)run(async browser=>{
 const {page,errors,notes,requests}=await open(browser,base+'checks',{viewport:{width:1280,height:720}});
 await page.waitForTimeout(530);
 console.log('initial',errors,notes,requests,await page.evaluate(()=>[document.querySelector('main').dataset.state,window.qaRuntime&&qaState().state.time,picture.width,picture.height,window.qaRuntime&&qaState().state.held]));
 await shot(page,'auto');
 await freeze(page);
 for(const [width,height,times] of [[1280,720,[.7,1.28,1.82,2.64,4.64,6.97,7.32,7.85,8.63,10.4]],[390,844,[.88,2.6,4.6,6.97,7.32,7.85,9.52]],[844,390,[1.04,2.63,6.95,7.85,9]],[800,800,[1.04,2.63,6.95,7.85]]]){
 await page.setViewportSize({width,height});await page.waitForTimeout(150);
 for (const t of times){
  const state=await page.evaluate(t=>lab.time(t),t);console.log(width,t,state.join(' '));
  if (width===1280 && t===.7) await page.screenshot({path:'review/cover.jpg',type:'jpeg',quality:86});
  await shot(page,'still-'+width+'-'+t)
 }}
 console.log(errors,notes);
});

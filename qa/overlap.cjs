// Four real GPU draws at the same pose. Preserve the camera, rig, highlight
// response and room lights. Aim the torch away and shutter the slide in turn.
const {run,base,root,open}=require('./open.cjs'),{freeze}=require('./stills.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),{execFileSync}=require('node:child_process');
const size=720;
const decode=path=>execFileSync('ffmpeg',['-v','error','-i',path,'-pix_fmt','rgb24','-f','rawvideo','-'],{maxBuffer:3*size*size+4096});
const y=(buf,i)=>(.2126*buf[i]+.7152*buf[i+1]+.0722*buf[i+2])/255;
const median=a=>a.sort((a,b)=>a-b)[Math.floor(a.length/2)];
run(async browser=>{
 const {page,errors}=await open(browser,base+'checks',{viewport:{width:size,height:size},deviceScaleFactor:1});
 await freeze(page);
 const results=[];
 for(const frame of [179,181,185,239]){
  const images=[];
  for(const mode of ['fixed','slide','lens','both']){
   await page.evaluate(async({frame,mode})=>{
    lab.tick(13,(frame+.5)/24,0,0,lab.c[35]);
    if(mode==='fixed'||mode==='lens')lab.data[395]=0;
    if(mode==='fixed'||mode==='slide')for(let j=56;j<59;j++)lab.data[j]*=-1;
    await lab.present();
   },{frame,mode});
   const path=root+'/review/lights-'+frame+'-'+mode+'.png';
   await page.screenshot({path,type:'png'});images.push(decode(path));
  }
  const [baseImg,slide,lens,both]=images;
  const gain=[],soloA=[],soloB=[],combined=[];let litA=0,litB=0;
  for(let i=0;i<both.length;i+=3){
   const dark=y(baseImg,i),a=y(slide,i),b=y(lens,i),ab=y(both,i);
   if(a-dark>.10&&b-dark<.03)litA++;
   if(b-dark>.10&&a-dark<.03)litB++;
   if(a-dark<.10||b-dark<.10)continue;
   gain.push(ab-Math.max(a,b));soloA.push(a);soloB.push(b);combined.push(ab);
  }
  const sample={frame,overlap:gain.length,slideOnly:litA,lensOnly:litB,medianSlide:median(soloA),
    medianLens:median(soloB),medianBoth:median(combined),medianGain:median(gain),
    brighterFraction:gain.filter(v=>v>1/255).length/gain.length};
  console.log(sample);results.push(sample);
  assert(gain.length>3500 && litA>2000 && litB>2000,'separate footprints and overlap');
  assert(sample.medianGain>.025 && sample.brighterFraction>.85,'visible extra light in the overlap');
 }
 assert.deepEqual(errors,[]);
 fs.writeFileSync(root+'/review/overlap.json',JSON.stringify(results,null,2)+'\n');
});

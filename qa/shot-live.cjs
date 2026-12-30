const {run,base,root,open,shot}=require('./open.cjs'),{freeze}=require('./stills.cjs');
const fs=require('node:fs'),assert=require('node:assert/strict');
const frames=[10,58,132,166,173,181,197,217,251,275,296,321,345,354,359,375,393,448,474];
run(async browser=>{
 const report=[];
 for(const [width,height] of [[1024,1024],[1440,810],[390,844]]){
 const {page,errors}=await open(browser,base+'checks',{viewport:{width,height},deviceScaleFactor:1});
 const initial=await page.evaluate(()=>qaState());
 console.log(width,height,initial.mode,initial.world,initial.state.layer);
 await freeze(page);
 const results=[];
 for(const frame of frames){
  const data=await page.evaluate(async frame=>{
    await lab.time((frame+.5)/24);
    const g=lab.data;
    return {frame,layer:lab.player[1],world:g[60],survey:g[51],lift:g[91],t:g[83],aspect:g[103],hand:lab.project(g[64]-.026,g[65]+.084,g[66]+g[86]),torch:lab.project(g[132],g[133],g[134]),lane:g[75],snow:qaState().flakes};
  },frame);
  assert.equal(data.layer,6);assert.equal(data.survey,-1);assert(Math.abs(data.aspect-width/height)<.0001);
  results.push(data);await shot(page,'view-'+width+'-'+frame)
 }
 await page.close();assert.deepEqual(errors,[]);report.push({width,height,results});
 fs.writeFileSync(root+'/review/shot-live.json',JSON.stringify(report,null,2));
 }
});
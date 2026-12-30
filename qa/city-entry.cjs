const {run,base,open,shot,root}=require('./open.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs');
run(async browser=>{
 const report=[];
 for(const [width,height,touch] of [[1366,768,false],[390,844,true],[844,390,true],[375,667,true],[1024,576,false]]){
  const {page,errors,notes}=await open(browser,base+'checks',{viewport:{width,height},hasTouch:touch});
  page.setDefaultTimeout(5300);
  const state=()=>page.evaluate(()=>{const s=qaState();return [s.world,s.state.held,s.power,s.state.worldTime,s.state.pause,s.state.layer,s.state.world]});
  const inCity=()=>page.waitForFunction(()=>{const s=qaState();return s.world===2&&s.state.held===1&&s.power===1});
  const select=async id=>touch?page.locator('#'+id).tap():page.locator('#'+id).click();
  if(!touch){
   await page.keyboard.press('c');await inCity();
   await page.keyboard.press('r');await page.waitForFunction(()=>qaState().state.held===0);
  }
  await select('info');await page.locator('#district').waitFor({state:'visible'});
  await shot(page,'city-help-'+width);
  await select('district');await inCity();
  const at=await state();
  await page.waitForTimeout(690);
  const after=await state();console.log(width,at,after);
  await shot(page,'city-stay-'+width);
  assert.equal(after[0],2);assert.equal(after[2],1);assert.ok(after[3]>at[3]);
  await page.keyboard.press('Enter');await page.waitForFunction(()=>qaState().world===4&&qaState().power>.97);
  await page.keyboard.press('r');
  await page.waitForFunction(()=>qaState().state.held===0);
  assert.deepEqual(errors,[]);
  report.push({width,height,touch,at,after,errors,notes});
  await page.close();
 }
 fs.writeFileSync(root+'/review/city-entry.json',JSON.stringify(report,null,2))
});
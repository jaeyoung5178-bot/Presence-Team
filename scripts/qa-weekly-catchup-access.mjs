import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {ACTORS,ACCESS_SCOPES,fixture,catchupStore,catchupRecord,WEEK_START} from './fixtures/weekly-catchup-fixture.mjs';
process.env.QA_LIBRARY_ONLY='1';
process.env.PRESENCE_QA_OUT||='/tmp/weekly-catchup-access-20261130/local';
const qa=await import('./qa-weekly-catchup.mjs');
const require=createRequire(import.meta.url),{chromium,webkit}=require('/Users/jaeyoung5178/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
await mkdir(qa.output,{recursive:true});const reports=[];
async function check(name,fn){try{await fn();reports.push({name,pass:true});console.log('PASS',name);}catch(error){reports.push({name,pass:false,error:error.stack});console.error('FAIL',name,error.message);}}
const weekPath=owner=>'userPreferences/'+owner+'/weeklyCatchups/'+WEEK_START;
async function enter(page,role){await qa.fullAppSetup(page,role,{records:catchupStore()});if(role!=='member'){await page.locator('[data-tlh-view="catchup"]').click();await page.locator('[data-catchup-note="good"]').waitFor();}}
async function emit(page,path,value,error=false,stale=false){await page.evaluate(({path,value,error,stale})=>{if(!error)__qaSDKDocs[path]=value;const rows=stale?__qaSDKCallbacks.get(path)||[]:[...__qaSDKSubscribers.get(path)||[]];for(const item of rows){if(error){const e=Error('Permission denied');e.code='PERMISSION_DENIED';item.onError?.(e);}else item.callback(structuredClone(value));}},{path,value,error,stale});await page.waitForTimeout(30);}
async function scope(page,key){await page.locator('[data-catchup-team]').selectOption(key);await page.waitForTimeout(60);}
async function assertReadOnly(page){assert(await page.locator('[data-catchup-note]').evaluateAll(rows=>rows.length===5&&rows.every(row=>row.readOnly)));assert(await page.locator('[data-catchup-override]').evaluateAll(rows=>rows.every(row=>row.readOnly||row.disabled)));const save=page.locator('[data-catchup-save]');assert.equal(await save.isVisible(),false,'foreign records have no write action');assert.equal(await page.locator('[data-catchup-reset]').isDisabled(),true);}
try{for(const engine of(process.env.QA_ENGINES||'chromium').split(',')){
 const browser=await(engine==='webkit'?webkit.launch({headless:true}):chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'}));
 try{
  for(const width of(process.env.QA_WIDTHS||'390,1024,1440').split(',').map(Number))for(const role of(process.env.QA_ROLES||'member,leader,admin,youngwave').split(','))await check(engine+' access '+role+' '+width,async()=>{
   const {page,context,errors}=await qa.newPage(browser,width);
   try{
    await enter(page,role);
    if(role==='member'){await page.evaluate(()=>{goTab('tlhome');tlhSetView('catchup');});assert.equal(await page.locator('[data-catchup-note]').count(),0);assert.equal(await page.evaluate(()=>__qaSDKReads.filter(path=>path.includes('/weeklyCatchups/')).length),0);return;}
    await qa.assertStats(page,fixture().expected[role]);
    if(role==='admin'){
     assert.deepEqual(await page.locator('[data-catchup-team] option').evaluateAll(options=>options.map(option=>option.value)),['presence','fuse','youngwave']);
     await page.locator('[data-catchup-note="good"]').fill('내 팀 저장 전 초안');
     for(const item of ACCESS_SCOPES.slice(1)){
      await scope(page,item.teamKey);await qa.assertStats(page,fixture().expected[item.teamKey==='fuse'?'leader':'youngwave']);await assertReadOnly(page);
      if(width===390&&item.teamKey==='fuse')await page.screenshot({path:qa.output+'/'+engine+'-admin-fuse-readonly-390.png',fullPage:true,animations:'disabled'});
      assert.equal(await page.locator('[data-catchup-note="good"]').inputValue(),'합성 '+item.teamKey+' 좋은 점');
      assert.equal(await page.locator('[data-catchup-week]').inputValue(),WEEK_START);
     }
     await scope(page,'presence');assert.equal(await page.locator('[data-catchup-note="good"]').inputValue(),'내 팀 저장 전 초안');
    }else{
     assert.equal(await page.locator('[data-catchup-team]').count(),0,'leader has no other-team selector');
     await page.evaluate(()=>weeklyCatchupSelectTeam('presence'));assert.equal(await page.locator('[data-catchup-team]').count(),0);
     assert(await page.locator('[data-catchup-note]').evaluateAll(rows=>rows.every(row=>!row.readOnly)));
     const reads=await page.evaluate(()=>__qaSDKReads.filter(path=>path.includes('/weeklyCatchups/')));assert(reads.every(path=>path.startsWith('userPreferences/'+ACTORS[role].uid+'/weeklyCatchups/')),'leader reads only own owner leaf');
    }
    await qa.geometry(page,'#tlWeeklyCatchupMount');assert.deepEqual(await page.evaluate(()=>__qaSDKWrites),[]);
    await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:qa.output+'/'+engine+'-'+role+'-'+width+'.png',fullPage:true,animations:'disabled'});assert.deepEqual(errors,[]);
   }finally{await context.close();}
  });
  await check(engine+' admin foreign read-only, stale listeners, copy cleanup and own CAS',async()=>{
   const {page,context,errors}=await qa.newPage(browser,390);
   try{
    await enter(page,'admin');await page.locator('[data-catchup-note="good"]').fill('내 팀 보호 초안');
    await scope(page,'fuse');await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw Error('Synthetic clipboard denied');}}}));
    await page.locator('[data-catchup-copy]').click();await page.locator('[data-catchup-copy-preview]').waitFor();
    assert.match(await page.locator('[data-catchup-copy-preview]').inputValue(),/합성 fuse 좋은 점/);
    await emit(page,weekPath('umqn54ujf'),catchupRecord('fuse',WEEK_START,{revision:3,notes:{good:'갱신된 퓨즈',regret:'',people:'',request:'',action:''}}));assert.equal(await page.locator('[data-catchup-copy-preview]').count(),0,'authoritative update removes stale plaintext');
    await page.locator('[data-catchup-copy]').click();await page.locator('[data-catchup-copy-preview]').waitFor();await emit(page,weekPath('umqn54ujf'),null);assert.equal(await page.locator('[data-catchup-copy-preview]').count(),0,'delete removes stale plaintext');assert.match(await page.locator('[data-catchup-status]').innerText(),/아직 저장/);
    await emit(page,weekPath('umqn54ujf'),catchupRecord('fuse'));await page.locator('[data-catchup-copy]').click();await page.locator('[data-catchup-copy-preview]').waitFor();await emit(page,weekPath('umqn54ujf'),null,true);assert.equal(await page.locator('[data-catchup-copy-preview]').count(),0,'read denial removes stale plaintext');assert.doesNotMatch(await page.locator('[data-catchup-status]').innerText(),/아직 저장/,'denial is not empty data');
    await scope(page,'youngwave');await emit(page,weekPath('umqn54ujf'),catchupRecord('fuse',WEEK_START,{notes:{good:'늦은 퓨즈 비밀',regret:'',people:'',request:'',action:''}}),false,true);assert.equal(await page.locator('[data-catchup-note="good"]').inputValue(),'합성 youngwave 좋은 점','late old-owner callback cannot replace selected team');
    await page.evaluate(()=>{window.__qaRejectClipboard=null;Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:()=>new Promise((resolve,reject)=>__qaRejectClipboard=reject)}});});await page.locator('[data-catchup-copy]').click();await emit(page,weekPath('umqna7jpj'),null,true);await page.evaluate(()=>__qaRejectClipboard(Error('Late clipboard denied')));await page.waitForTimeout(40);assert.equal(await page.locator('[data-catchup-copy-preview]').count(),0,'late clipboard rejection cannot recreate forbidden text');
    await scope(page,'presence');assert.equal(await page.locator('[data-catchup-note="good"]').inputValue(),'내 팀 보호 초안');await page.locator('[data-catchup-save]').click();await page.waitForFunction(()=>__qaSDKWrites.length===1);assert.equal(await page.evaluate(()=>__qaSDKWrites[0].path),weekPath('admin'));
    await scope(page,'fuse');await emit(page,weekPath('umqn54ujf'),catchupRecord('fuse'));await page.locator('[data-catchup-copy]').click();await page.evaluate(()=>{me={uid:'qa-hero',name:'합성 IC',role:'IC',status:'active'};renderTLHome();});assert.equal(await page.locator('[data-catchup-copy-preview]').count(),0,'actor change clears private fallback');
    assert.deepEqual(errors,[]);
   }finally{await context.close();}
  });
  await check(engine+' delayed clipboard cannot revive a changed team/week/record/actor',async()=>{
   for(const kind of['update','delete','week','team','actor']){
    const {page,context,errors}=await qa.newPage(browser,390);try{
     await enter(page,'admin');await scope(page,'fuse');await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:()=>new Promise((resolve,reject)=>window.__qaRejectClipboard=reject)}}));await page.locator('[data-catchup-copy]').click();
     if(kind==='update')await emit(page,weekPath('umqn54ujf'),catchupRecord('fuse',WEEK_START,{revision:3}));
     if(kind==='delete')await emit(page,weekPath('umqn54ujf'),null);
     if(kind==='week'){await page.locator('[data-catchup-week]').fill('2026-11-30');await page.locator('[data-catchup-week]').dispatchEvent('change');}
     if(kind==='team')await scope(page,'youngwave');
     if(kind==='actor')await page.evaluate(()=>{me={uid:'qa-hero',name:'합성 IC',role:'IC',status:'active'};renderTLHome();});
     await page.evaluate(()=>__qaRejectClipboard(Error('Late synthetic clipboard denial')));await page.waitForTimeout(35);assert.equal(await page.locator('[data-catchup-copy-preview]').count(),0,kind+' blocks stale private clipboard fallback');assert.deepEqual(errors,[]);
    }finally{await context.close();}
   }
  });
  for(const patch of[{teamKey:'youngwave'},{weekStart:'2026-11-16',weekEnd:'2026-11-22'},{ownerUid:'umqna7jpj'}])await check(engine+' mismatched record '+JSON.stringify(patch),async()=>{
   const {page,context}=await qa.newPage(browser,390);try{await enter(page,'admin');await scope(page,'fuse');await emit(page,weekPath('umqn54ujf'),catchupRecord('fuse',WEEK_START,patch));assert.equal(await page.locator('[data-catchup-note="good"]').inputValue(),'','mismatched private content is not displayed');assert.match(await page.locator('[data-catchup-status]').innerText(),/확인|다르|맞|권한|기록/);assert.deepEqual(await page.evaluate(()=>__qaSDKWrites),[]);}finally{await context.close();}
  });
 }finally{await browser.close();}
}}finally{await qa.closeFixtureServer();await writeFile(qa.output+'/access-proof.json',JSON.stringify({syntheticOnly:true,productionAuthUsed:false,productionWrites:0,reports},null,2));}
console.log('ACCESS_REPORT',qa.output+'/access-proof.json');if(reports.some(row=>!row.pass))process.exitCode=1;

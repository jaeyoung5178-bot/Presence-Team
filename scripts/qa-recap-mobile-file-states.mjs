import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
process.env.QA_LIBRARY_ONLY='1';process.env.PRESENCE_QA_OUT||='/tmp/weekly-catchup-access-20261130/mobile-file-states';
const qa=await import('./qa-weekly-catchup.mjs');
const require=createRequire(import.meta.url),{chromium,webkit}=require('/Users/jaeyoung5178/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
await mkdir(qa.output,{recursive:true});const reports=[];
async function check(name,fn){try{await fn();reports.push({name,pass:true});console.log('PASS',name);}catch(error){reports.push({name,pass:false,error:error.stack});console.error('FAIL',name,error.message);}}
async function setup(page,legacy=false){
 await page.goto(qa.asset('/__presence_weekly_catchup_qa__.html'));
 await page.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;background:#123e35;font:16px Arial}#qa-lab{max-width:1160px;margin:auto}</style><div id="qa-lab"></div>');
 await page.addStyleTag({url:qa.asset('/assets/presence-recap-lab.css')});await page.addScriptTag({url:qa.asset('/assets/presence-recap-lab.js')});
 await page.evaluate(legacy=>{
  window.__qaActor={uid:'synthetic-owner',name:'합성 팀장',role:'TL',status:'active'};window.__qaAllowed=true;window.__qaMode='good';window.__qaCalls=0;window.__qaGeneration=0;window.__qaCreated=[];window.__qaRevoked=[];window.__qaShareCalls=[];
  const create=URL.createObjectURL.bind(URL),revoke=URL.revokeObjectURL.bind(URL);URL.createObjectURL=blob=>{const url=create(blob);__qaCreated.push(url);return url;};URL.revokeObjectURL=url=>{__qaRevoked.push(url);return revoke(url);};
  const originalClick=HTMLAnchorElement.prototype.click;window.__qaOriginalAnchorClick=originalClick;
  window.__qaSnapshot={status:'ready',selectedUid:'synthetic-owner',permissions:{canExportRecap:true,exportLabel:'FUSE 우리 팀'},permittedMembers:[{uid:'synthetic-owner',name:'합성 팀장'},{uid:'synthetic-member',name:'합성 팀원'}],weeks:[]};
  window.__qaArtifact=()=>{const generation=++__qaGeneration;return {blob:new Blob(['Synthetic PPTX fixture '+generation]),fileName:'Presence_2026-01_2026-12_FUSE_긴_파일명_넘침을_확인하는_합성_리캡_자료_'+generation+'.pptx',sync:()=>{if(__qaMode==='scope-error')throw Object.assign(Error('조회 범위가 바뀌었어요.'),{code:'recap/export-scope'});}};};
  Object.defineProperty(navigator,'canShare',{configurable:true,value:undefined});Object.defineProperty(navigator,'share',{configurable:true,value:undefined});
  const env={actor:()=>__qaActor,canView:()=>__qaAllowed,month:'2026-11',snapshot:__qaSnapshot,loadMonth:async()=>__qaSnapshot,onTargetChange:uid=>{__qaSnapshot={...__qaSnapshot,selectedUid:uid};}};
  const prepare=()=>{__qaCalls++;if(__qaMode==='false')return Promise.resolve(false);if(__qaMode==='throw')return Promise.reject(Error('Synthetic preparation failure'));if(__qaMode==='pending')return new Promise((resolve,reject)=>{window.__qaResolve=resolve;window.__qaReject=reject;});return Promise.resolve(__qaArtifact());};
  if(legacy)env.onDownloadRecap=prepare;else env.onPrepareRecap=prepare;
  window.__qaLab=PresenceRecapLab.mount(document.getElementById('qa-lab'),env);
 },legacy);
}
const ready=page=>page.locator('[data-lab-save-recap]').waitFor();
const prepare=async page=>{await page.locator('[data-lab-download-recap]').click();await ready(page);};
try{for(const engine of(process.env.QA_ENGINES||'chromium,webkit').split(',')){
 const browser=await(engine==='webkit'?webkit.launch({headless:true}):chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'}));
 try{
  await check(engine+' prepare failure, explicit retry, duplicate guard and stale month',async()=>{
   const {page,context,errors}=await qa.newPage(browser,390);try{await setup(page);
    await page.evaluate(()=>__qaMode='false');await page.locator('[data-lab-download-recap]').click();await page.waitForFunction(()=>document.querySelector('.prl-download-panel')?.classList.contains('is-error'));assert.equal(await page.locator('[data-lab-save-recap]').count(),0);assert.equal(await page.evaluate(()=>__qaCreated.length),0);
    await page.evaluate(()=>__qaMode='pending');await page.locator('[data-lab-download-recap]').click();assert.equal(await page.locator('[data-lab-download-recap]').isDisabled(),true);await page.locator('[data-lab-download-recap]').dispatchEvent('click');assert.equal(await page.evaluate(()=>__qaCalls),2,'pending preparation cannot start twice');
    await page.locator('[data-lab-month]').fill('2026-10');await page.locator('[data-lab-month]').dispatchEvent('change');await page.evaluate(()=>__qaResolve(__qaArtifact()));await page.waitForTimeout(40);assert.equal(await page.locator('[data-lab-save-recap]').count(),0,'stale month preparation never becomes usable');
    await page.evaluate(()=>__qaMode='good');await prepare(page);assert.equal(await page.locator('[data-lab-share-recap]').count(),0,'unsupported file share stays save-only');assert.equal(await page.evaluate(()=>__qaCreated.length),0,'preparation does not create/download URLs');assert.deepEqual(errors,[]);
   }finally{await context.close();}
  });
  await check(engine+' snapshot time, reprepare cleanup, native share outcomes and long filename geometry',async()=>{
   const {page,context,errors}=await qa.newPage(browser,390);try{await setup(page);await page.evaluate(()=>{
    Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true});Object.defineProperty(navigator,'share',{configurable:true,value:payload=>{__qaShareCalls.push({name:payload.files[0].name,active:navigator.userActivation?.isActive});return Promise.reject(Object.assign(Error('Synthetic cancel'),{name:__qaMode==='share-error'?'NotAllowedError':'AbortError'}));}});
   });await prepare(page);const stamp=await page.locator('.prl-download-panel>small').first().innerText(),file=await page.locator('.prl-download-file').innerText();
    await page.evaluate(()=>__qaLab.update({...__qaSnapshot,unrelatedSourceRevision:2}));assert.equal(await page.locator('.prl-download-panel>small').first().innerText(),stamp,'same-context update preserves honest snapshot timestamp');
    await page.locator('[data-lab-share-recap]').click();await page.waitForFunction(()=>document.querySelector('.prl-download-panel')?.textContent.includes('공유를 취소'));assert.equal(await page.locator('.prl-download-panel').evaluate(el=>el.classList.contains('is-error')),false);assert.equal(await page.evaluate(()=>__qaShareCalls[0].active),true);
    await page.evaluate(()=>__qaMode='share-error');await page.locator('[data-lab-share-recap]').click();await page.waitForFunction(()=>document.querySelector('.prl-download-panel')?.textContent.includes('공유하지 못'));assert.equal(await page.locator('[data-lab-save-recap]').isEnabled(),true);
    await page.evaluate(()=>{HTMLAnchorElement.prototype.click=function(){throw Error('Synthetic browser refused anchor');};});await page.locator('[data-lab-save-recap]').click();await page.locator('[data-lab-open-recap]').waitFor();assert.equal(await page.evaluate(()=>__qaCreated.length),1);assert.equal(await page.locator('[data-lab-open-recap]').getAttribute('href'),await page.evaluate(()=>__qaCreated[0]));
    await page.clock.setFixedTime(new Date('2026-11-30T01:15:00+09:00'));await page.evaluate(()=>__qaMode='pending');await page.locator('[data-lab-download-recap]').click();assert.equal(await page.locator('[data-lab-save-recap]').count(),0,'old prepared file unavailable during refresh');assert.equal(await page.evaluate(()=>__qaRevoked.length),1,'old URL revoked at reprepare start');await page.evaluate(()=>{__qaMode='good';__qaResolve(__qaArtifact());});await ready(page);assert.notEqual(await page.locator('.prl-download-file').innerText(),file);assert.notEqual(await page.locator('.prl-download-panel>small').first().innerText(),stamp);
    assert.notEqual(await page.locator('[data-lab-save-recap]').evaluate(el=>getComputedStyle(el).backgroundColor),await page.locator('[data-lab-download-recap]').evaluate(el=>getComputedStyle(el).backgroundColor),'ready save is the single primary action');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);assert(await page.locator('.prl-materials button').evaluateAll(rows=>rows.every(el=>{const r=el.getBoundingClientRect();return r.width>=44&&r.height>=44&&r.right<=innerWidth+1;})));assert.equal(await page.locator('.prl-download-file').evaluate(el=>el.scrollWidth>el.clientWidth+1),false);await page.locator('.prl-materials').screenshot({path:qa.output+'/'+engine+'-390-long-filename-ready.png'});assert.deepEqual(errors,[]);
   }finally{await context.close();}
  });
  await check(engine+' permission/scope invalidation, canShare exception, target switch and disposal',async()=>{
   const {page,context,errors}=await qa.newPage(browser,390);try{await setup(page);await page.evaluate(()=>Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>{throw Error('Synthetic unsupported files');}}));await prepare(page);assert.equal(await page.locator('[data-lab-share-recap]').count(),0);
    await page.evaluate(()=>__qaMode='scope-error');await page.locator('[data-lab-save-recap]').click();assert.equal(await page.locator('[data-lab-save-recap]').count(),0);assert.equal(await page.evaluate(()=>__qaCreated.length),0,'stale context cannot create URL');
    await page.evaluate(()=>__qaMode='good');await prepare(page);await page.locator('[data-lab-member]').selectOption('synthetic-member');await page.waitForTimeout(40);assert.equal(await page.locator('[data-lab-save-recap]').count(),0,'target switch invalidates artifact');
    await prepare(page);await page.evaluate(()=>{HTMLAnchorElement.prototype.click=function(){};});await page.locator('[data-lab-save-recap]').click();assert.equal(await page.evaluate(()=>__qaCreated.length),1);await page.evaluate(()=>{__qaActor.role='IC';__qaLab.update(__qaSnapshot);});assert.equal(await page.locator('[data-lab-save-recap]').count(),0);assert.equal(await page.evaluate(()=>__qaRevoked.length),1,'role change revokes artifact URL');
    await prepare(page);await page.evaluate(()=>{__qaActor={uid:'another-user',role:'IC',status:'active'};__qaLab.update(__qaSnapshot);});assert.equal(await page.locator('#qa-lab').innerHTML(),'','account change clears private UI');
    await setup(page);await prepare(page);await page.evaluate(()=>{HTMLAnchorElement.prototype.click=function(){};});await page.locator('[data-lab-save-recap]').click();await page.evaluate(()=>__qaLab.dispose());assert.equal(await page.evaluate(()=>__qaRevoked.length),1);assert.equal(await page.locator('#qa-lab').innerHTML(),'');assert.deepEqual(errors,[]);
   }finally{await context.close();}
  });
  await check(engine+' legacy false is a visible retryable failure',async()=>{
   const {page,context,errors}=await qa.newPage(browser,390);try{await setup(page,true);await page.evaluate(()=>__qaMode='false');await page.locator('[data-lab-download-recap]').click();await page.waitForFunction(()=>document.querySelector('.prl-download-panel')?.classList.contains('is-error'));assert.doesNotMatch(await page.locator('.prl-download-panel').innerText(),/다운로드를 요청/);assert.equal(await page.locator('[data-lab-download-recap]').isEnabled(),true);assert.deepEqual(errors,[]);}finally{await context.close();}
  });
 }finally{await browser.close();}
}}finally{await qa.closeFixtureServer();await writeFile(qa.output+'/file-state-proof.json',JSON.stringify({syntheticOnly:true,productionAuthUsed:false,productionWrites:0,physicalDeviceShareTested:false,reports},null,2));}
console.log('STATE_REPORT',qa.output+'/file-state-proof.json');if(reports.some(row=>!row.pass))process.exitCode=1;

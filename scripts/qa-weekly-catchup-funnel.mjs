import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {ACTORS,fixture,catchupStore,WEEK_START} from './fixtures/weekly-catchup-fixture.mjs';
import {expectedRows} from './fixtures/weekly-catchup-share-fixture.mjs';
import {CAMP_PATH,HUB_MODEL_PATH,HUB_APP_PATH,PERIOD,EXPECTED_FUNNEL,LABELS,campCandidates,funnelRecords,yearBoundaryCandidates,EXPECTED_YEAR} from './fixtures/weekly-catchup-funnel-fixture.mjs';
import {inspectCanvasPng} from './fixtures/png-proof.mjs';

process.env.QA_LIBRARY_ONLY='1';
process.env.PRESENCE_QA_OUT||='/Users/jaeyoung5178/Documents/ChatGPT/리캡/output/weekly-catchup-funnel-20261201/local';
const qa=await import('./qa-weekly-catchup.mjs');
const require=createRequire(import.meta.url),{chromium,webkit}=require('/Users/jaeyoung5178/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const groups=new Set((process.env.QA_GROUPS||'oracle,matrix,live,files').split(','));
const reports=[],sourceProof={};await mkdir(qa.output,{recursive:true});
const sha=text=>createHash('sha256').update(text).digest('hex');
const scope={actorUid:'admin',recordOwnerUid:'admin',teamKey:'presence',sourceStatus:'ready'};
const keys=Object.keys(EXPECTED_FUNNEL),normalized=value=>String(value).normalize('NFC').replace(/\s+/g,'');
async function check(name,fn){try{await fn();reports.push({name,pass:true});console.log('PASS',name);}catch(error){reports.push({name,pass:false,error:error.stack});console.error('FAIL',name,error.message);}}

// Execute the real Hub source, not a reimplementation of its algorithm. Only
// normalizeResumeURL's unrelated import is stubbed, avoiding all network/SDK use.
async function hubOracle(){
 const modelPath=process.env.PRESENCE_HUB_MODEL||HUB_MODEL_PATH,appPath=process.env.PRESENCE_HUB_APP||HUB_APP_PATH;
 const model=await readFile(modelPath,'utf8'),app=await readFile(appPath,'utf8');
 assert.equal(sha(model),'c1347629334012d2a7d1a42465089337294351025d7a643edf79b52fc2f5a766','oracle is the independently verified current public Hub model');
 assert.match(model,/export function metrics\(candidates,start,end=start\)/);
 const allSource=app.match(/const all=\(\)=>Object\.values\(data\.candidates\|\|\{\}\)\.filter\(c=>!c\.deleted\)/)?.[0];
 assert(allSource,'real Hub all() deleted filter must be inspected, not guessed');
 const executable=model.replace(/^import .*normalizeResumeURL.*;\s*$/m,'const normalizeResumeURL=()=>null;');
 assert.doesNotMatch(executable,/^import /m,'no unreviewed runtime imports in oracle');
 const hub=await import('data:text/javascript;base64,'+Buffer.from(executable).toString('base64'));
 sourceProof.hub={modelPath,modelSHA256:sha(model),modelBytes:Buffer.byteLength(model),publicModelURL:'https://hub.presence.co.kr/recruiting/model.js?v=20261118-training1',publicAppURL:'https://hub.presence.co.kr/recruiting/app.js?v=20261130-reminders1',currentPublicBytesIndependentlyVerified:true,appPath,appSHA256:sha(app),allSource,oracleImportStub:'normalizeResumeURL only; unused by metrics'};
 const provenancePath='/private/tmp/presence-recruiting-oracle-provenance-20261201.json';
 const provenance=JSON.parse(await readFile(provenancePath,'utf8'));assert.equal(provenance.sha256,sha(model));assert.equal(provenance.exactBytesEqual,true);
 await writeFile(qa.output+'/hub-source-provenance.json',JSON.stringify(provenance,null,2));sourceProof.hub.staticProvenance=qa.output+'/hub-source-provenance.json';
 const oracle=raw=>{const active=runInNewContext(allSource+';all()',{data:{candidates:raw}});return {active,metrics:(period=PERIOD)=>hub.metrics(active,period.start,period.end)};};oracle.model=hub;return oracle;
}
let oracle;
async function runOracle(){
 oracle=await hubOracle();
 const C=require('../assets/presence-workspace-core.js'),R=require('../assets/presence-weekly-catchup-recruiting.js');
 const values=(result)=>Object.fromEntries(keys.map(key=>[key,result.fields[key]?.total]));
 await check('real Hub source, hand count and catch-up use the same weekly event grain',async()=>{
  const raw=campCandidates(),hub=oracle(raw).metrics();
  assert.deepEqual({opened:hub.opens,booked:hub.booked,showed:hub.showed,starter:hub.starter,absent:hub.absent,rejected:hub.rejected},EXPECTED_FUNNEL);
  const projected=R.projectCandidates(raw),actual=R.summarizeCamp(projected,PERIOD,scope,C);
  assert.deepEqual(values(actual),EXPECTED_FUNNEL);
  for(const candidate of Object.values(projected)){assert.deepEqual(Object.keys(candidate).sort(),['deleted','events']);for(const event of Object.values(candidate.events))assert(Object.keys(event).every(key=>['type','day','at'].includes(key)));}
  assert.doesNotMatch(JSON.stringify(projected),/합성 후보|01000000000|개인정보|example\.invalid/,'minimal projection contains no candidate personal data');
  sourceProof.oracleExpected=EXPECTED_FUNNEL;sourceProof.actual=values(actual);
 });
 await check('actual Hub transition and sheet reconciliation writers feed the weekly reader without a mirror schema',async()=>{
  const sheetPath=HUB_MODEL_PATH.replace(/model\.js$/,'sheet-sync-model.js'),sheetSource=await readFile(sheetPath,'utf8');
  assert.doesNotMatch(sheetSource,/^import /m);const sheet=await import('data:text/javascript;base64,'+Buffer.from(sheetSource).toString('base64'));
  let row={id:'synthetic-writer',status:'new',events:{},interviewDate:'2026-12-10'};
  row=oracle.model.transition(row,'opened','2026-11-23');row=oracle.model.transition(row,'booked','2026-11-24');
  row=sheet.reconcileShowup(row,{showed:true,interviewDate:'2026-11-26',hash:'synthetic',row:1,sheet:'synthetic'});
  let raw={writer:row},hub=oracle(raw).metrics(),actual=values(R.summarizeCamp(R.projectCandidates(raw),PERIOD,scope,C));
  assert.deepEqual(actual,{opened:1,booked:1,showed:1,starter:0,absent:0,rejected:0});assert.equal(hub.showed,actual.showed);
  row=sheet.reconcileShowup(row,{showed:false,interviewDate:'2026-11-26',hash:'synthetic2',row:1,sheet:'synthetic'});
  actual=values(R.summarizeCamp(R.projectCandidates({writer:row}),PERIOD,scope,C));assert.equal(actual.showed,0,'unchecking a sheet showup removes its occurrence event');
  sourceProof.hub.actualWriter={sheetPath,sheetSHA256:sha(sheetSource),transitionSource:'same current Hub model',productionWrites:0};
 });
 await check('Hub outcome ordering, duplicate events and truthy deletion agree',async()=>{
  const raw=campCandidates();raw.gamma.events.tie={type:'booked',day:'2026-11-26',at:10};raw.delta.deleted='legacy-deletion-marker';
  const hub=oracle(raw).metrics(),actual=values(R.summarizeCamp(R.projectCandidates(raw),PERIOD,scope,C));
  assert.equal(hub.absent,0,'equal timestamps prefer later inserted event');
  assert.equal(hub.rejected,0,'Hub excludes every truthy deleted candidate');
  assert.deepEqual(actual,{opened:hub.opens,booked:hub.booked,showed:hub.showed,starter:hub.starter,absent:hub.absent,rejected:hub.rejected});
 });
 await check('legacy event timestamp coercion matches the real Hub sort, including null ties',async()=>{
  for(const [first,last,expected]of[['200','100','rejected'],[null,'0','absent'],['100','200','absent']]){
   const raw={legacy:{events:{open:{type:'opened',day:PERIOD.start,at:1},first:{type:'rejected',day:PERIOD.start,at:first},last:{type:'absent',day:PERIOD.start,at:last}}}};
   const hub=oracle(raw).metrics(),actual=R.summarizeCamp(R.projectCandidates(raw),PERIOD,scope,C);assert.equal(actual.fields.absent.total,hub.absent);assert.equal(actual.fields.rejected.total,hub.rejected);assert.equal(actual.fields[expected].total,1);
  }
 });
 await check('empty confirmed source is zero; pending/error sources are unknown per field',async()=>{
  const empty=R.summarizeCamp({},PERIOD,scope,C);assert.deepEqual(values(empty),Object.fromEntries(keys.map(key=>[key,0])));
  for(const sourceStatus of['loading','error']){const result=R.summarizeCamp(R.projectCandidates(campCandidates()),PERIOD,{...scope,sourceStatus},C);for(const key of keys)assert.equal(result.fields[key].total,null,sourceStatus+' '+key);assert.equal(result.status,sourceStatus);}
  const extra={daily:funnelRecords().daisoRecruitDaily,dailyStatus:'ready'},actual=R.summarizeCamp(R.projectCandidates(campCandidates()),PERIOD,scope,C,extra);assert.deepEqual(values(actual),EXPECTED_FUNNEL,'daily reference is not added to Crew Camp totals');assert(actual.daily.length>0,'existing explicit daily entries can remain a separate source-labelled reference');
 });
 await check('scope gate runs before touching private source and rejects a forged admin target',async()=>{
  const poison=new Proxy({},{get(){throw Error('private source was accessed');},ownKeys(){throw Error('private source was enumerated');}});
  for(const patch of[{actorUid:'umqn54ujf'},{actorUid:'umqna7jpj'},{actorUid:'qa-hero'},{teamKey:'fuse',recordOwnerUid:'umqn54ujf'},{teamKey:'youngwave',recordOwnerUid:'umqna7jpj'},{recordOwnerUid:'foreign'}])assert.equal(R.summarizeCamp(poison,PERIOD,{...scope,...patch},C).enabled,false);
 });
 await check('KST event date, year boundaries and scalar schedule dates never replace occurrence date',async()=>{
  const period={start:'2026-12-28',end:'2027-01-03'},raw=yearBoundaryCandidates(),hub=oracle(raw).metrics(period);
  assert.deepEqual({opened:hub.opens,booked:hub.booked,showed:hub.showed,starter:hub.starter,absent:hub.absent,rejected:hub.rejected},EXPECTED_YEAR);
  assert.deepEqual(values(R.summarizeCamp(R.projectCandidates(raw),period,scope,C)),EXPECTED_YEAR);
  assert.throws(()=>R.summarizeCamp({}, {start:period.start,end:'2027-01-04'},scope,C));
  const imported=campCandidates().imported;assert.deepEqual(values(R.summarizeCamp(R.projectCandidates({imported}),PERIOD,scope,C)),Object.fromEntries(keys.map(key=>[key,0])));
 });
 await check('malformed event dates are signalled; raw counter/negative payloads do not fabricate a count',async()=>{
  const raw={bad:{events:{a:{type:'opened',day:'2026-11-23junk'},b:{type:'booked',day:'2026-11-31'},c:{type:'showed',day:null},d:{type:'starter',day:-1},e:{type:'opened',day:'2026-11-24',count:-100},f:{type:'opened',day:'2026-11-24',count:999999}}}};
  const actual=R.summarizeCamp(R.projectCandidates(raw),PERIOD,scope,C);assert.equal(actual.fields.opened.total,1);assert.equal(actual.fields.booked.total,0);assert(actual.invalidEvents>=4,'invalid source cannot silently look fully complete');
 });
}
async function capture(page){await page.evaluate(()=>{
 window.__funnelCopies=[];window.__funnelDraws=[];window.__funnelRevokes=[];
 Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>__funnelCopies.push(text)}});
 Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>false});
 const fill=CanvasRenderingContext2D.prototype.fillText;CanvasRenderingContext2D.prototype.fillText=function(text,x,y,...rest){if(this.canvas.width>=900)__funnelDraws.push({text:String(text),x,y,font:this.font});return fill.call(this,text,x,y,...rest);};
 const revoke=URL.revokeObjectURL.bind(URL);URL.revokeObjectURL=url=>{__funnelRevokes.push(url);return revoke(url);};
 });}
async function enter(page,role,{records={},holdCamp=false}={}){
 await qa.fullAppSetup(page,role,{records:{...catchupStore(),...funnelRecords(),...records}});await capture(page);
 await page.evaluate(({path,holdCamp})=>{window.__funnelReadStart=__qaSDKReads.length;if(holdCamp){const on=DB.on;DB.on=(p,callback,onError)=>{if(p===path){window.__funnelHeld={callback,onError};__qaSDKReads.push(p);return ()=>{window.__funnelHeldOff=true;};}return on(p,callback,onError);};}},{path:CAMP_PATH,holdCamp});
 if(role!=='member'){await page.locator('[data-tlh-view="catchup"]').click();await page.locator('[data-catchup-note="good"]').waitFor();await page.waitForTimeout(80);}
}
async function uiCounts(page,expected=EXPECTED_FUNNEL){for(const key of keys){const text=(await page.locator('[data-catchup-recruiting="'+key+'"]').innerText()).trim();assert.equal(text,expected[key]===null?'—':String(expected[key]),'UI '+key);}}
async function copied(page){await page.locator('[data-catchup-copy]').click();return page.evaluate(()=>__funnelCopies.at(-1));}
function textCounts(text,expected=EXPECTED_FUNNEL){for(const key of keys){assert.match(text,new RegExp(LABELS[key]+'[^\\n\\d—]*'+expected[key]+'(?:건|명|\\b)'),'copy '+key);}}
async function image(page){await page.locator('[data-catchup-image-prepare]').click();await page.locator('[data-catchup-image-download]').first().waitFor({timeout:25000});}
async function emit(page,value,{error=false}={}){await page.evaluate(({path,value,error})=>{__qaSDKDocs[path]=value;for(const item of __qaSDKSubscribers.get(path)||[])if(error)item.onError?.(Object.assign(Error('Synthetic permission denied'),{code:'PERMISSION_DENIED'}));else item.callback(structuredClone(value));},{path:CAMP_PATH,value,error});await page.waitForTimeout(40);}
async function absent(page){assert.equal(await page.locator('[data-catchup-recruiting]').count(),0);assert.doesNotMatch(await page.locator('#tlWeeklyCatchupMount').innerText(),/리쿠르팅|이력서 열람|쇼업|스타터/);}
async function matrix(browser,engine){
 for(const width of(process.env.QA_WIDTHS||'390,1024,1440').split(',').map(Number))for(const role of(process.env.QA_ROLES||'member,leader,admin,youngwave').split(','))await check(engine+' source scope and responsive UI '+role+' '+width,async()=>{
  const {page,context,errors}=await qa.newPage(browser,width);try{
   await enter(page,role);
   if(role==='member'){await page.evaluate(()=>{goTab('tlhome');tlhSetView('catchup');});assert.equal(await page.locator('[data-catchup-note]').count(),0);assert.equal(await page.evaluate(path=>__qaSDKReads.filter(p=>p===path).length,CAMP_PATH),0);return;}
   await qa.assertStats(page,fixture().expected[role]);
   for(const member of expectedRows(role)){const row=page.locator('[data-catchup-member="'+member.uid+'"]');assert.match(await row.innerText(),new RegExp(member.name));}
   if(role==='admin'){
    await uiCounts(page);textCounts(await copied(page));assert.equal(await page.evaluate(path=>__qaSDKReads.filter(p=>p===path).length,CAMP_PATH),1,'one lazy private leaf subscription');
    for(const target of['fuse','youngwave']){await page.locator('[data-catchup-team]').selectOption(target);await page.waitForTimeout(60);await absent(page);assert.doesNotMatch(await copied(page),/이력서 열람|리쿠르팅|스타터|쇼업/);assert.equal(await page.evaluate(path=>__qaSDKSubscribers.get(path)?.size||0,CAMP_PATH),0,'private listener disposed outside admin own scope');}
    await page.locator('[data-catchup-team]').selectOption('presence');await page.waitForTimeout(60);await uiCounts(page);
   }else{await absent(page);assert.equal(await page.evaluate(path=>__qaSDKReads.filter(p=>p===path).length,CAMP_PATH),0,'non-admin never reads private recruiting leaf');}
   await qa.geometry(page,'#tlWeeklyCatchupMount');
   const fonts=await page.locator('[data-catchup-recruiting], [data-catchup-member]>b, [data-catchup-member-stat]').evaluateAll(rows=>rows.map(el=>({text:el.textContent,font:parseFloat(getComputedStyle(el).fontSize),line:parseFloat(getComputedStyle(el).lineHeight)})));
   // Large, one-line KPI figures are display type; the 1.45 body-text gate
   // applies to member rows, while display figures need a non-clipping line box.
   assert(fonts.every(x=>width>600||x.font>=16&&x.line/x.font>=(x.font>=24?1.2:1.45)),'mobile body data is 16px / 1.45; large KPI display line boxes do not clip');
   assert.deepEqual(errors,[]);await page.screenshot({path:qa.output+'/'+engine+'-'+role+'-'+width+'.png',fullPage:true,animations:'disabled'});
   reports.push({name:engine+' '+role+' '+width+' typography evidence',pass:true,fonts});
  }finally{await context.close();}
 });
}
async function live(browser,engine){await check(engine+' source loading/error/empty, live notes, week and listener race',async()=>{
 const {page,context,errors}=await qa.newPage(browser,390);try{
  await enter(page,'admin',{holdCamp:true});await uiCounts(page,Object.fromEntries(keys.map(key=>[key,null])));
  await page.evaluate(()=>{window.__funnelPrevious=__funnelHeld;__funnelHeld.onError(Error('Synthetic permission denied'));});await uiCounts(page,Object.fromEntries(keys.map(key=>[key,null])));assert.match(await page.locator('.pwc-recruiting').innerText(),/불러오지|확인 필요|연결/);
  await page.locator('[data-catchup-recruiting-retry]').click();await uiCounts(page,Object.fromEntries(keys.map(key=>[key,null])));await page.evaluate(raw=>__funnelPrevious.callback(raw),campCandidates());await uiCounts(page,Object.fromEntries(keys.map(key=>[key,null])));
  await page.evaluate(raw=>__funnelHeld.callback(raw),campCandidates());await uiCounts(page);
  await page.evaluate(()=>__funnelHeldOff=false);
  const note='리쿠르팅이 갱신되어도 보존할 합성 초안';await page.locator('[data-catchup-note="good"]').fill(note);await page.locator('[data-catchup-note="good"]').evaluate(el=>el.setSelectionRange(3,8));
  await image(page);const next=campCandidates();next.pending.events.late={type:'booked',day:'2026-11-28',at:100};await page.evaluate(raw=>__funnelHeld.callback(raw),next);await uiCounts(page,{...EXPECTED_FUNNEL,booked:4});assert.equal(await page.locator('[data-catchup-image-download]').count(),0);assert((await page.evaluate(()=>__funnelRevokes.length))>0);
  assert.equal(await page.locator('[data-catchup-note="good"]').inputValue(),note);assert.deepEqual(await page.locator('[data-catchup-note="good"]').evaluate(el=>[el.selectionStart,el.selectionEnd]),[3,8]);
  await page.locator('[data-catchup-week]').fill('2026-12-28');await page.locator('[data-catchup-week]').dispatchEvent('change');await page.evaluate(raw=>__funnelHeld.callback(raw),yearBoundaryCandidates());await uiCounts(page,EXPECTED_YEAR);
  await page.locator('[data-catchup-team]').selectOption('fuse');await page.waitForTimeout(50);assert.equal(await page.evaluate(()=>__funnelHeldOff),true);await page.evaluate(raw=>__funnelHeld.callback(raw),campCandidates());await absent(page);
  await page.locator('[data-catchup-team]').selectOption('presence');await page.waitForTimeout(50);await page.evaluate(raw=>{__funnelHeld.callback(raw);window.__funnelTabLate=__funnelHeld;__funnelHeldOff=false;goTab('sale');__funnelTabLate.callback(raw);},campCandidates());
  assert.equal(await page.evaluate(()=>__funnelHeldOff),true,'leaving TL Home disposes the private source listener');assert.equal(await page.evaluate(()=>Object.keys(state.weeklyCatchupCampCandidates||{}).length),0,'leaving the feature clears projected private state');
  await page.evaluate(()=>{goTab('tlhome');tlhSetView('catchup');});await page.locator('[data-catchup-note="good"]').waitFor();await page.evaluate(raw=>{__funnelHeld.callback(raw);window.__funnelActorLate=__funnelHeld;__funnelHeldOff=false;},campCandidates());
  await page.evaluate(({actor,raw})=>{me=actor;goTab('tlhome');tlhSetView('catchup');renderTLHome();__funnelActorLate.callback(raw);},{actor:ACTORS.leader,raw:campCandidates()});await absent(page);assert.equal(await page.evaluate(()=>__funnelHeldOff),true,'actor change disposes the personal admin source');assert.equal(await page.evaluate(()=>Object.keys(state.weeklyCatchupCampCandidates||{}).length),0,'late prior-actor source cannot repopulate state');
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
 });}
async function files(browser,engine){await check(engine+' actual PNG and copy have the same selected-period funnel; ready empty is zero',async()=>{
 const {page,context,errors}=await qa.newPage(browser,390);try{
  await enter(page,'admin');await uiCounts(page);const text=await copied(page);textCounts(text);await image(page);
  const draws=await page.evaluate(()=>__funnelDraws),paint=normalized(draws.map(x=>x.text).join(''));
  for(const key of keys.slice(0,4)){const index=draws.findIndex(x=>x.text===LABELS[key]);assert(index>=0,'PNG '+key+' label');assert.equal(draws[index+1]?.text,String(EXPECTED_FUNNEL[key])+(key==='opened'?'건':'명'),'PNG value is painted next to the correct '+key+' label');}
  for(const key of keys.slice(4))assert(paint.includes(normalized(LABELS[key]+EXPECTED_FUNNEL[key]+'명')),'PNG matching '+key+' outcome');assert.doesNotMatch(paint,/01000000000|合成候補|개인정보|example\.invalid/);
  const files=[];for(let i=0;i<await page.locator('[data-catchup-image-download]').count();i++){const pending=page.waitForEvent('download');await page.locator('[data-catchup-image-download="'+i+'"]').click();const download=await pending,path=qa.output+'/'+engine+'-admin-funnel-page-'+(i+1)+'.png';await download.saveAs(path);const proof=inspectCanvasPng(await readFile(path));assert.equal(proof.width,1080);assert(proof.height<=2400);files.push({path,suggestedFilename:download.suggestedFilename(),...proof});}
  reports.push({name:engine+' real PNG evidence',pass:true,files,paintedLabels:keys.map(key=>LABELS[key]),nativeOSShareTested:false});
  await page.locator('.pwc-recruiting').evaluate(el=>el.scrollIntoView({behavior:'instant',block:'center'}));await page.evaluate(()=>new Promise(requestAnimationFrame));await page.screenshot({path:qa.output+'/'+engine+'-admin-390-funnel-viewport.png',animations:'disabled'});
  await emit(page,{});await uiCounts(page,Object.fromEntries(keys.map(key=>[key,0])));assert.equal(await page.locator('[data-catchup-image-download]').count(),0);textCounts(await copied(page),Object.fromEntries(keys.map(key=>[key,0])));
  await emit(page,null,{error:true});await uiCounts(page,Object.fromEntries(keys.map(key=>[key,null])));assert.doesNotMatch(await copied(page),/(?:이력서 열람|부킹|쇼업|스타터|부재|거절)[^\n]*:\s*0/,'source permission error is never zero');assert.deepEqual(errors,[]);
 }finally{await context.close();}
 });}

try{
 if(groups.has('oracle'))await runOracle();
 if([...groups].some(g=>g!=='oracle'))for(const engine of(process.env.QA_ENGINES||'chromium').split(',')){
  const browser=await(engine==='webkit'?webkit.launch({headless:true}):chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'}));try{
   if(groups.has('matrix'))await matrix(browser,engine);if(groups.has('live'))await live(browser,engine);if(groups.has('files'))await files(browser,engine);
  }finally{await browser.close();}
 }
}finally{await qa.closeFixtureServer();await writeFile(qa.output+'/funnel-proof.json',JSON.stringify({base:qa.base,syntheticOnly:true,productionAuthUsed:false,productionWrites:0,physicalDeviceShareTested:false,sourceProof,reports},null,2));}
console.log('FUNNEL_REPORT',qa.output+'/funnel-proof.json');if(reports.some(row=>!row.pass))process.exitCode=1;

import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {fixture,ACTORS,CONFIGS,FIXED_NOW,WEEK_START,WEEK_END} from './fixtures/weekly-catchup-fixture.mjs';

// No production auth or data is used. All communication outside static assets is
// blocked before navigation. Writes below are deliberately in-memory mock writes.
const require=createRequire(import.meta.url);
const {chromium,webkit}=require('/Users/jaeyoung5178/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
const output=process.env.PRESENCE_QA_OUT||'/tmp/presence-weekly-catchup-qa';
await mkdir(output,{recursive:true});
const results=[],network=[],failures=[];
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2','.ico':'image/x-icon'};
const server=createServer(async(req,res)=>{
  try {
    if(req.method!=='GET'){res.writeHead(405);res.end();return;}
    const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname);
    const path=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
    if(path!==root&&!path.startsWith(root+sep))throw Error('path boundary');
    res.setHeader('Content-Type',mime[extname(path)]||'application/octet-stream');
    res.setHeader('Cache-Control','no-store');
    res.end(await readFile(path));
  } catch {res.statusCode=404;res.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base=process.env.PRESENCE_QA_URL||'http://127.0.0.1:'+server.address().port;
const origin=new URL(base).origin;
const asset=path=>new URL(path,base.endsWith('/')?base:base+'/').href;
const viewport=width=>({width,height:width===390?844:width===1024?768:900});
const roles=(process.env.QA_ROLES||'member,leader,admin,youngwave').split(',');
const widths=(process.env.QA_WIDTHS||'390,1024,1440').split(',').map(Number);
const engines=(process.env.QA_ENGINES||'chromium').split(',');

async function run(name,fn) {
  try {await fn();results.push({name,pass:true});console.log('PASS',name);}
  catch(error){const row={name,pass:false,error:error.stack||String(error)};failures.push(row);results.push(row);console.error('FAIL',name,error.message);}
}

async function newPage(browser,width,timezoneId='Asia/Seoul') {
  const context=await browser.newContext({viewport:viewport(width),timezoneId,locale:'ko-KR',serviceWorkers:'block'});
  const page=await context.newPage();
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(req.method()==='GET'&&url.origin===origin&&url.pathname==='/__presence_weekly_catchup_qa__.html')
      return route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>'});
    const staticAsset=req.method()==='GET'&&url.origin===origin&&
      !/firebase|identitytoolkit|securetoken|\.json(?:$|\?)/i.test(url.href)&&
      (url.pathname==='/'||url.pathname.endsWith('/index.html')||/\.(?:html|js|mjs|css|svg|webp|png|jpe?g|woff2?|ttf|ico)$/i.test(url.pathname));
    if(staticAsset)return route.continue();
    network.push({method:req.method(),origin:url.origin,path:url.pathname,blocked:true});
    return route.abort('blockedbyclient');
  });
  await page.clock.setFixedTime(new Date(FIXED_NOW));
  return {page,context,errors};
}

async function componentSetup(page,role,{sourceStatus='ready',docError=false,docPending=false,docs={},weekStart,now,teamName}={}) {
  await page.goto(asset('/__presence_weekly_catchup_qa__.html'));
  // Only real component assets load here. Full-app integration is a separate
  // pass, so background timers cannot masquerade as component behavior.
  await page.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><style>html{color-scheme:light}body{margin:0;padding:24px;background:#f7f5ee;color:#173e32;font:16px/1.5 Arial,sans-serif}main{max-width:1160px;margin:auto}button,input,textarea,select{font:inherit}*{box-sizing:border-box}@media(max-width:600px){body{padding:16px}}</style><main><div id="qa-catchup"></div></main>');
  await page.addStyleTag({url:asset('/assets/presence-weekly-catchup.css')});
  await page.addScriptTag({url:asset('/assets/presence-workspace-core.js')});
  await page.addScriptTag({url:asset('/assets/presence-team-weekly-recap.js')});
  await page.addScriptTag({url:asset('/assets/presence-weekly-catchup-model.js')});
  await page.addScriptTag({url:asset('/assets/presence-weekly-catchup.js')});
  await page.evaluate(({role,fx,actors,configs,sourceStatus,docError,docPending,docs,weekStart,now,teamName})=>{
    const host=document.getElementById('qa-catchup');
    window.__qaFx=fx;window.__qaRole=role;window.__qaSourceStatus=sourceStatus;
    window.__qaDocs=structuredClone(docs);window.__qaDocError=docError;window.__qaDocPending=docPending;
    window.__qaWriteFail=false;window.__qaConflict=false;window.__qaOptimisticFailure=false;window.__qaOptimisticStatus=null;window.__qaWrites=[];
    window.__qaReads=[];window.__qaListeners=new Map();
    const actor=actors[role],config={...(configs[role]||{teamKey:'fuse',teamName:'퓨즈'}),...(teamName?{teamName}:{})};
    const source=()=>({actor,members:fx.people.filter(person=>role==='admin'||person.teamKey===config.teamKey),sales:fx.sales});
    const advance=(date,amount)=>new Date(Date.parse(date+'T00:00:00Z')+amount*86400000).toISOString().slice(0,10);
    window.__qaMetrics=period=>{
      if(__qaSourceStatus!=='ready')return {sales:null,fieldDays:null,avg:null,participants:null,missingDays:0,conflictDays:0,recordedDays:0,days:[],sourceStatus:__qaSourceStatus};
      const sum=PresenceTeamWeeklyRecap.summarize(source(),period,30);
      const days=Array.from({length:7},(_,offset)=>{const date=advance(period.start,offset),day=PresenceTeamWeeklyRecap.summarize(source(),{start:date,end:date},30);return {date,sales:day.avg==null?null:day.sales,fieldDays:day.days,missing:0,conflicts:0,status:date>'2026-11-30'?'future':day.days?'complete':'missing'};});
      return {sales:sum.avg==null?null:sum.sales,fieldDays:sum.avg==null?null:sum.days,avg:sum.avg,participants:sum.participants,rows:sum.rows.map(row=>({uid:row.uid,name:row.name,sales:row.sales,days:row.days,avg:row.avg})),missingDays:0,conflictDays:0,recordedDays:sum.days,days,sourceStatus:'ready'};
    };
    window.__qaEmit=(week,value)=>{for(const item of __qaListeners.get(week)||[])item.onValue(structuredClone(value));};
    window.__qaMakeEnv=()=>({
      actor,config,teamName:config.teamName,authorized:role!=='member',
      sourceStatus:__qaSourceStatus,now:()=>now?Date.parse(now):Date.now(),weekStart,
      metrics:__qaMetrics,
      subscribe:(week,onValue,onError)=>{
        __qaReads.push(week);const item={onValue,onError},set=__qaListeners.get(week)||new Set();set.add(item);__qaListeners.set(week,set);
        queueMicrotask(()=>{if(!set.has(item)||__qaDocPending)return;if(__qaDocError){const error=Error('Permission denied');error.code='PERMISSION_DENIED';onError(error);}else onValue(structuredClone(__qaDocs[week]||null));});
        return ()=>set.delete(item);
      },
      save:async(week,value,expectedRevision)=>{
        if(__qaOptimisticFailure){
          const provisional={...structuredClone(value),revision:Number(expectedRevision||0)+1};
          __qaEmit(week,provisional);
          await new Promise(resolve=>setTimeout(resolve,20));
          __qaOptimisticStatus=host.querySelector('[data-catchup-status]')?.textContent||'';
          const error=Error('합성 트랜잭션을 저장하지 못했어요.');error.code='NETWORK_ERROR';throw error;
        }
        if(__qaWriteFail){const error=Error('합성 저장 연결을 확인해 주세요.');error.code='NETWORK_ERROR';throw error;}
        if(__qaConflict||Number(__qaDocs[week]?.revision||0)!==Number(expectedRevision||0)){const error=Error('Synthetic revision conflict');error.code='catchup/conflict';throw error;}
        const record={...structuredClone(value),revision:Number(expectedRevision||0)+1};
        __qaWrites.push({week,value:record,expectedRevision});__qaDocs[week]=record;
        queueMicrotask(()=>__qaEmit(week,record));return structuredClone(record);
      },
    });
    window.__qaUpdate=()=>PresenceWeeklyCatchup.update(host,__qaMakeEnv());
    window.__qaRemount=()=>{PresenceWeeklyCatchup.dispose(host);PresenceWeeklyCatchup.mount(host,__qaMakeEnv());};
    PresenceWeeklyCatchup.mount(host,__qaMakeEnv());
  },{role,fx:fixture(),actors:ACTORS,configs:CONFIGS,sourceStatus,docError,docPending,docs,weekStart,now,teamName});
  if(role!=='member')await page.locator('[data-catchup-week]').waitFor();
  await page.waitForTimeout(60);
}

const stat=async(page,name)=>{
  const text=(await page.locator('[data-catchup-stat="'+name+'"]').innerText()).trim();
  if(/^[—–-]$/.test(text))return null;
  const match=text.replaceAll(',','').match(/-?\d+(?:\.\d+)?/);
  return match?Number(match[0]):null;
};

async function assertStats(page,expected) {
  assert.equal(await stat(page,'sales'),expected.sales,'sales KPI');
  assert.equal(await stat(page,'fieldDays'),expected.fieldDays,'field-days KPI');
  const value=await stat(page,'avg');
  if(expected.avg==null)assert.equal(value,null,'AVG without records');
  else assert(Math.abs(value-expected.avg)<0.006,'AVG KPI '+value+' vs '+expected.avg);
}

async function geometry(page,scope='#qa-catchup') {
  const report=await page.evaluate(scope=>{
    const root=document.querySelector(scope);if(!root)return {missing:true};
    const shown=el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return (!el.checkVisibility||el.checkVisibility())&&r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none';};
    const controls=[...root.querySelectorAll('button,input:not([type="hidden"]),textarea,select,summary')].filter(shown);
    const touching=[];
    if(innerWidth<=1024)for(let a=0;a<controls.length;a++)for(let b=a+1;b<controls.length;b++){
      const first=controls[a],second=controls[b];if(first.contains(second)||second.contains(first))continue;
      const x=first.getBoundingClientRect(),y=second.getBoundingClientRect(),overlapX=Math.min(x.right,y.right)-Math.max(x.left,y.left),overlapY=Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top);
      const gap=overlapX>1?Math.max(x.top,y.top)-Math.min(x.bottom,y.bottom):overlapY>1?Math.max(x.left,y.left)-Math.min(x.right,y.right):Infinity;
      if(gap<7.9)touching.push({first:first.outerHTML.slice(0,100),second:second.outerHTML.slice(0,100),gap});
    }
    const supportSelectors='.pwc-eyebrow,.pwc-days li>span,.pwc-days li>small,.pwc-source-tag,.pwc-private-tag,.pwc-manual-tag,.pwc-note>span>small';
    return {
      overflow:document.documentElement.scrollWidth>innerWidth+1,
      clipped:controls.filter(el=>{const r=el.getBoundingClientRect();return r.left< -1||r.right>innerWidth+1;}).map(el=>el.outerHTML.slice(0,160)),
      small:controls.filter(el=>{const r=el.getBoundingClientRect();return r.width<43.9||r.height<43.9;}).map(el=>({html:el.outerHTML.slice(0,100),width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height})),
      smallText:innerWidth<=600?controls.filter(el=>el.matches('input,textarea,select')&&parseFloat(getComputedStyle(el).fontSize)<16).map(el=>el.outerHTML.slice(0,100)):[],
      tinySupport:[...root.querySelectorAll(supportSelectors)].filter(shown).filter(el=>parseFloat(getComputedStyle(el).fontSize)<12).map(el=>({text:el.textContent,size:getComputedStyle(el).fontSize})),
      touching,
    };
  },scope);
  assert.equal(report.overflow,false,'document horizontal overflow');
  assert.deepEqual(report.clipped,[],'clipped controls');assert.deepEqual(report.small,[],'44px targets');assert.deepEqual(report.smallText,[],'16px mobile fields');
  assert.deepEqual(report.touching,[],'8px interactive gaps');assert.deepEqual(report.tinySupport,[],'12px supporting labels');
  return report;
}

async function save(page) {
  await page.locator('[data-catchup-save]').click();
  await page.waitForFunction(()=>window.__qaWrites.length>0);
  await page.waitForTimeout(30);
}

async function componentMatrix(browser,engine) {
  for(const width of widths)for(const role of roles)await run(engine+' component '+role+' '+width,async()=>{
    const {page,context,errors}=await newPage(browser,width);
    try {
      await componentSetup(page,role);
      if(role==='member'){
        assert.equal(await page.locator('[data-catchup-week]').count(),0,'IC receives no catch-up controls');
        assert.deepEqual(await page.evaluate(()=>__qaReads),[],'IC does not subscribe to leader notes');
        assert.deepEqual(await page.evaluate(()=>__qaWrites),[]);
      } else {
        assert.equal(await page.locator('[data-catchup-week]').inputValue(),WEEK_START,'default previous KST week');
        assert.match(await page.locator('#qa-catchup').innerText(),/11[./]23.*11[./]29/s,'period label');
        await assertStats(page,fixture().expected[role]);
        assert.equal(await page.locator('[data-catchup-note]').count(),5,'five weekly prompts');
        await geometry(page);
        await page.screenshot({path:output+'/'+engine+'-'+role+'-'+width+'.png',fullPage:true,animations:'disabled'});
      }
      assert.deepEqual(errors,[],'unhandled browser errors');
    } finally {await context.close();}
  });
}

async function behavior(browser,engine) {
  await run(engine+' long team title and large manual value geometry',async()=>{
    const {page,context}=await newPage(browser,390);
    try {
      await componentSetup(page,'leader',{teamName:'프레젠스와 함께 성장하는 아주 긴 이름의 팀'});
      await page.getByText('공유할 수치 조정',{exact:true}).click();
      await page.locator('[data-catchup-override="sales"]').fill('999999999');
      await page.locator('[data-catchup-override="fieldDays"]').fill('1');
      await geometry(page);
      const cards=await page.locator('.pwc-metric').evaluateAll(elements=>elements.every(element=>{const box=element.getBoundingClientRect();return [...element.querySelectorAll('strong,span')].filter(child=>child.checkVisibility()).every(child=>{const inner=child.getBoundingClientRect();return inner.left>=box.left-1&&inner.right<=box.right+1;});}));
      assert.equal(cards,true,'large values and badges stay inside cards');
      await page.screenshot({path:output+'/'+engine+'-long-content-390.png',fullPage:true,animations:'disabled'});
    } finally {await context.close();}
  });
  await run(engine+' live input, manual override, reset and notes preservation',async()=>{
    const {page,context,errors}=await newPage(browser,390);
    try {
      await componentSetup(page,'leader');
      const good=page.locator('[data-catchup-note="good"]');
      await good.fill('합성 메모: 늦은 집계가 와도 작성하던 내용과 커서를 유지합니다.');
      await good.focus();await good.evaluate(el=>el.setSelectionRange(4,7));
      const previous=await page.evaluate(()=>{const el=document.querySelector('[data-catchup-note="good"]');return {selection:[el.selectionStart,el.selectionEnd]};});
      await page.evaluate(()=>{
        const person=__qaFx.users['qa-seohee'];__qaFx.sales['late-entry']={uid:person.uid,name:person.name,date:'2026-11-27',count:3,checked:true,t:3};
        window.__qaFocusedNode=document.querySelector('[data-catchup-note="good"]');__qaUpdate();
      });
      await assertStats(page,{sales:9,fieldDays:6,avg:1.5});
      assert.equal(await good.inputValue(),'합성 메모: 늦은 집계가 와도 작성하던 내용과 커서를 유지합니다.');
      assert.equal(await page.evaluate(()=>document.activeElement===__qaFocusedNode),true,'live update preserves focused node');
      assert.deepEqual(await good.evaluate(el=>[el.selectionStart,el.selectionEnd]),previous.selection,'live update preserves selection');
      await page.getByText('공유할 수치 조정',{exact:true}).click();
      await page.locator('[data-catchup-override="sales"]').fill('12');
      await page.locator('[data-catchup-override="fieldDays"]').fill('4');
      await assertStats(page,{sales:12,fieldDays:4,avg:3});
      await page.evaluate(()=>{__qaFx.sales['late-entry'].count=5;__qaUpdate();});
      await assertStats(page,{sales:12,fieldDays:4,avg:3});
      await page.locator('[data-catchup-reset]').click();
      await assertStats(page,{sales:11,fieldDays:6,avg:11/6});
      assert.equal(await good.inputValue(),'합성 메모: 늦은 집계가 와도 작성하던 내용과 커서를 유지합니다.');
      for(const name of ['sales','fieldDays','avg'])assert.equal(await page.locator('[data-catchup-override="'+name+'"]').inputValue(),'','reset clears override '+name);
      await page.locator('[data-catchup-override="sales"]').fill('0');
      assert.equal(await stat(page,'sales'),0,'explicit manual zero is not empty');
      await page.locator('[data-catchup-reset]').click();
      assert.deepEqual(await page.evaluate(()=>__qaWrites),[],'editing never writes raw sales or auto-saves unexpectedly');
      await geometry(page);assert.deepEqual(errors,[]);
      await page.screenshot({path:output+'/'+engine+'-live-edit-390.png',fullPage:true,animations:'disabled'});
    } finally {await context.close();}
  });

  await run(engine+' weekly save, new-week access, reconnect and dirty drafts',async()=>{
    const {page,context,errors}=await newPage(browser,1440);
    try {
      await componentSetup(page,'admin');
      const values={good:'서로의 성과를 구체적으로 축하했습니다.',regret:'합성 보완점',people:'특이사항 없는 합성 사례',request:'',action:'다음 주 합성 액션플랜'};
      for(const [key,value]of Object.entries(values))await page.locator('[data-catchup-note="'+key+'"]').fill(value);
      await save(page);
      const saved=await page.evaluate(()=>structuredClone(__qaDocs));
      await page.evaluate(()=>__qaRemount());await page.waitForTimeout(40);
      for(const[key,value]of Object.entries(values))assert.equal(await page.locator('[data-catchup-note="'+key+'"]').inputValue(),value,'saved note restored '+key);
      const good=page.locator('[data-catchup-note="good"]');await good.fill('저장 전 주차 이동 초안');
      await page.locator('[data-catchup-week]').fill('2026-12-07');await page.locator('[data-catchup-week]').dispatchEvent('change');await page.waitForTimeout(40);
      assert.equal(await page.locator('[data-catchup-week]').inputValue(),'2026-12-07');
      assert.equal(await page.locator('[data-catchup-week]').isEnabled(),true,'future week remains accessible');
      assert.equal(await good.isEnabled(),true,'future note input remains available');
      await page.evaluate(week=>__qaEmit(week,__qaDocs[week]),WEEK_START);
      await page.waitForTimeout(20);
      assert.equal(await good.inputValue(),'','new week is not previous week data');
      await page.locator('[data-catchup-week]').fill(WEEK_START);await page.locator('[data-catchup-week]').dispatchEvent('change');await page.waitForTimeout(40);
      assert.equal(await good.inputValue(),'저장 전 주차 이동 초안','dirty week draft survives date navigation');
      assert.deepEqual(await page.evaluate(()=>__qaDocs),saved,'date navigation does not overwrite saved records');
      assert.equal(await page.evaluate(()=>__qaWrites.length),1);
      assert.deepEqual(errors,[]);await geometry(page);
    } finally {await context.close();}
  });

  for(const scenario of ['source-error','source-loading','notes-permission','save-error','revision-conflict','optimistic-failure'])await run(engine+' failure state '+scenario,async()=>{
    const {page,context,errors}=await newPage(browser,390);
    try {
      await componentSetup(page,'leader',{sourceStatus:scenario==='source-error'?'error':scenario==='source-loading'?'loading':'ready',docError:scenario==='notes-permission'});
      if(scenario.startsWith('source-')){
        await assertStats(page,{sales:null,fieldDays:null,avg:null});
        assert.match(await page.locator('#qa-catchup').innerText(),scenario==='source-error'?/불러|오류|연결|확인|권한/:/불러|로딩|준비|확인/,'source state is explained');
      } else {
        await page.locator('[data-catchup-note="good"]').fill('오류가 나도 보존해야 하는 합성 초안');
        if(scenario==='notes-permission'){
          assert.equal(await page.locator('[data-catchup-save]').isDisabled(),true,'unreadable remote notes cannot be overwritten');
          assert.equal(await page.locator('[data-catchup-reload]').isVisible(),true,'typing keeps the read-error recovery action visible');
          await page.evaluate(()=>__qaDocError=false);
          await page.locator('[data-catchup-reload]').click();await page.waitForTimeout(40);
          assert.equal(await page.locator('[data-catchup-note="good"]').inputValue(),'오류가 나도 보존해야 하는 합성 초안','read recovery preserves text drafted during failure');
          assert.equal(await page.locator('[data-catchup-save]').isEnabled(),true,'read recovery unlocks safe save');
        }
        else {
          await page.evaluate(scenario=>{__qaWriteFail=scenario==='save-error';__qaConflict=scenario==='revision-conflict';__qaOptimisticFailure=scenario==='optimistic-failure';},scenario);
          await page.locator('[data-catchup-save]').click();await page.waitForTimeout(80);
          assert.deepEqual(await page.evaluate(()=>__qaWrites),[],'failed save has no committed mock writes');
          assert.equal(await page.locator('[data-catchup-note="good"]').inputValue(),'오류가 나도 보존해야 하는 합성 초안');
          const status=await page.locator('[data-catchup-status]').innerText();
          assert.match(status,/오류|실패|못|다시|충돌|변경|확인|연결/,'save failure or conflict is explained');
          assert.doesNotMatch(status,/저장 완료|저장했습니다|저장되었/,'no false save success');
          if(scenario==='optimistic-failure'){
            assert.doesNotMatch(await page.evaluate(()=>__qaOptimisticStatus),/저장됨|저장 완료|저장했습니다/,'optimistic event is not confirmed persistence');
            assert.equal(await page.locator('[data-catchup-remote]').count(),0,'rejected optimistic record is not another-window committed preview');
          }
          await page.evaluate(()=>{__qaWriteFail=false;__qaConflict=false;__qaOptimisticFailure=false;});
          await page.locator('[data-catchup-reload]').click();await page.waitForTimeout(40);
          assert.equal(await page.locator('[data-catchup-note="good"]').inputValue(),'오류가 나도 보존해야 하는 합성 초안','retry latest read preserves failed-save draft');
        }
      }
      await geometry(page);assert.deepEqual(errors,[]);
      await page.screenshot({path:output+'/'+engine+'-'+scenario+'-390.png',fullPage:true,animations:'disabled'});
    } finally {await context.close();}
  });

  for(const [now,expected] of [
    ['2026-11-29T14:59:59Z','2026-11-16'],
    ['2026-11-29T15:00:00Z','2026-11-23'],
    ['2027-01-03T15:00:00Z','2026-12-28'],
  ])await run(engine+' KST week boundary '+now,async()=>{
    const {page,context}=await newPage(browser,390,'America/Los_Angeles');
    try {await componentSetup(page,'leader',{now});assert.equal(await page.locator('[data-catchup-week]').inputValue(),expected,'KST independent of device timezone');}
    finally {await context.close();}
  });
}

async function fullAppSetup(page,role,{records={}}={}) {
  await page.goto(asset('/'),{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.PresenceWorkspace);
  const ready=await page.evaluate(({role,fx,actors,configs,records})=>{
    PresenceWorkspace.dispose();
    window.__presenceWorkspaceBaseReady={sales:true,users:true,dossier:true,recruiting:true};
    __firebaseReady=true;__booting=false;__previewRole=null;__adminOff=role!=='admin';
    // LIVE is a mutable SDK readiness switch in the existing QA integration.
    // There is still no Firebase SDK/network path: every DB method is mocked.
    try {LIVE=true;}catch{}
    me=actors[role];
    state.users=structuredClone(fx.users);state.sales=structuredClone(fx.sales);
    state.dossier=structuredClone(fx.dossier);state.memberInfo=Object.fromEntries(fx.people.map(person=>[person.name,{join:person.firstField}]));
    state.daisoRecruitDaily=structuredClone(records.daisoRecruitDaily||{});state.weeklyCatchupRecruitingError='';
    state.removedMembers=[];state.departedMembers=[];state.teamWeeklySalesError='';
    state.callbackProfiles=Object.fromEntries(fx.people.map(person=>[person.uid,{uid:person.uid,accessKey:'synthetic-only-not-a-credential'}]));
    __cbPw0001=1;state.recapStudioTeams=structuredClone(fx.teams);
    if(typeof RECAP_STUDIO_REVIEWED_ROSTER==='object')for(const teamKey of Object.keys(RECAP_STUDIO_REVIEWED_ROSTER)){
      const target=RECAP_STUDIO_REVIEWED_ROSTER[teamKey];
      if(target&&typeof target==='object')for(const uid of Object.keys(target))delete target[uid];
    }
    const key=configs[role]?.teamKey||'fuse';
    state.recapStudioTeamKey=key;state.recapStudioTeam=structuredClone(fx.teams[key]);
    state.recapStudioCanonicalReady=true;state.recapStudioError='';
    state.recapStudioAccess={uid:me.uid,active:true,scope:role==='admin'?'all':'team',teamKey:key};
    state.teamWeeklyOps={};state.teamCalendarEvents={};state.teamLeaderAccess={};
    window.__qaSDKReads=[];window.__qaSDKWrites=[];window.__qaSDKDocs=structuredClone(records);window.__qaSDKSubscribers=new Map();window.__qaSDKCallbacks=new Map();window.__qaSDKFailReads=new Set();
    const read=path=>{
      if(__qaSDKFailReads.has(path)){const error=Error('Permission denied');error.code='PERMISSION_DENIED';throw error;}
      if(path.startsWith('userPreferences/')&&path.includes('/weeklyCatchups/')&&me.uid!=='admin'&&path.split('/')[1]!==me.uid){const error=Error('Permission denied');error.code='PERMISSION_DENIED';throw error;}
      if(path==='recapStudioTeams')return fx.teams;
      if(path.startsWith('recapStudioTeams/'))return path.split('/').slice(1).reduce((value,key)=>value?.[key],fx.teams)||null;
      if(path.startsWith('recapStudioAccess/viewers/'))return state.recapStudioAccess;
      if(path.startsWith('userPreferences/')&&path.includes('/weeklyCatchups/'))return __qaSDKDocs[path]||null;
      if(Object.prototype.hasOwnProperty.call(__qaSDKDocs,path))return __qaSDKDocs[path];
      if(path==='users')return fx.users;if(path==='dossier')return fx.dossier;
      return null;
    };
    DB.get=async path=>{__qaSDKReads.push(path);return structuredClone(read(path));};
    DB.on=(path,callback,onError)=>{
      __qaSDKReads.push(path);const item={callback,onError},set=__qaSDKSubscribers.get(path)||new Set();set.add(item);__qaSDKSubscribers.set(path,set);
      const all=__qaSDKCallbacks.get(path)||[];all.push(item);__qaSDKCallbacks.set(path,all);
      queueMicrotask(()=>{if(set.has(item))try{callback(structuredClone(read(path)));}catch(error){onError?.(error);}});return ()=>set.delete(item);
    };
    DB.set=DB.update=async path=>{throw Error('Synthetic fixture blocks non-CAS write: '+path);};
    DB.tx=async(path,updater,options)=>{
      const prefix='userPreferences/'+me.uid+'/weeklyCatchups/';
      if(!path.startsWith(prefix)||!/^\d{4}-\d{2}-\d{2}$/.test(path.slice(prefix.length)))throw Error('Synthetic fixture blocks out-of-scope transaction');
      if(options?.applyLocally!==false)throw Error('Catch-up transactions must suppress optimistic local confirmation');
      const result=updater(structuredClone(__qaSDKDocs[path]||null));
      if(result===undefined)return {committed:false,snapshot:structuredClone(__qaSDKDocs[path]||null)};
      __qaSDKWrites.push({path,value:structuredClone(result)});__qaSDKDocs[path]=structuredClone(result);
      queueMicrotask(()=>{for(const item of __qaSDKSubscribers.get(path)||[])item.callback(structuredClone(result));});
      return {committed:true,snapshot:structuredClone(result)};
    };
    document.body.classList.add('app-on','presence-workspace-v2');
    const app=document.getElementById('app');app.classList.remove('hidden');app.style.setProperty('display','block','important');
    for(const id of ['authGate','presenceGameLoader','presenceEntryLobby','ffAskModal'])document.getElementById(id)?.style.setProperty('display','none','important');
    goTab(role==='member'?'home':'tlhome');
    return {live:typeof LIVE==='undefined'?null:LIVE};
  },{role,fx:fixture(),actors:ACTORS,configs:CONFIGS,records});
  assert.equal(ready.live,true,'local mock backend readiness switch');
  await page.waitForTimeout(200);
  // Existing lazy assignment adapters can initialize/reset their caches while
  // TL Home opens. Feed the ready synthetic source after those adapters settle;
  // this tests the feature's integration, not real auth or migration services.
  await page.evaluate(({role,fx,configs,records})=>{
    window.__presenceWorkspaceBaseReady={sales:true,users:true,dossier:true,recruiting:true};
    state.users=structuredClone(fx.users);state.sales=structuredClone(fx.sales);state.dossier=structuredClone(fx.dossier);
    state.recapStudioTeams=structuredClone(fx.teams);
    const key=configs[role]?.teamKey||'fuse';
    state.recapStudioTeamKey=key;state.recapStudioTeam=structuredClone(fx.teams[key]);
    state.recapStudioCanonicalReady=true;state.recapStudioError='';state.teamWeeklySalesError='';
    state.daisoRecruitDaily=structuredClone(records.daisoRecruitDaily||{});state.weeklyCatchupRecruitingError='';
    state.recapStudioAccess={uid:me.uid,active:true,scope:role==='admin'?'all':'team',teamKey:key};
    renderTLHome();paintMePill();
  },{role,fx:fixture(),configs:CONFIGS,records});
}

async function fullAppMatrix(browser,engine) {
  for(const width of widths)for(const role of roles)await run(engine+' fullapp '+role+' '+width,async()=>{
    const {page,context,errors}=await newPage(browser,width);
    try {
      await fullAppSetup(page,role);
      if(role==='member') {
        assert.equal(await page.locator('[data-tlh-view="catchup"]').count(),0,'no catch-up entry for IC');
        await page.evaluate(()=>{goTab('tlhome');tlhSetView('catchup');});
        assert.equal(await page.locator('[data-catchup-note]').count(),0,'direct IC entry exposes no notes');
        assert.equal(await page.evaluate(()=>__qaSDKReads.filter(path=>path.includes('/weeklyCatchups/')).length),0,'IC performs no leader-note subscription');
      } else {
        await page.locator('[data-tlh-view="catchup"]').click();
        await page.locator('#tlWeeklyCatchupMount [data-catchup-note="good"]').waitFor();
        if(process.env.QA_DEBUG==='1'){
          const debug=await page.evaluate(()=>{const config=tlHomeConfig(me),period={start:'2026-11-23',end:'2026-11-29'};return {config,roster:weeklyCatchupRoster(config,period),metrics:weeklyCatchupMetrics(config,period),reads:__qaSDKReads,names:Object.values(state.users).map(person=>({uid:person.uid,name:person.name,isTestName:typeof isTestName_==='function'?isTestName_(person.name):null,isTestBot:typeof isTestBot==='function'?isTestBot(person):null}))};});
          await writeFile(output+'/'+engine+'-'+role+'-'+width+'-debug.json',JSON.stringify(debug,null,2));
        }
        await assertStats(page,fixture().expected[role]);
        assert.equal(await page.locator('[data-catchup-week]').inputValue(),WEEK_START);
        await geometry(page,'#tlWeeklyCatchupMount');
        if(process.env.QA_VISUAL_ONLY==='1'){
          assert.deepEqual(errors,[],'fullapp unhandled browser errors');
          await page.evaluate(()=>scrollTo(0,0));
          await page.screenshot({path:output+'/'+engine+'-fullapp-'+role+'-'+width+'.png',fullPage:true,animations:'disabled'});
          return;
        }
        const paths=await page.evaluate(()=>__qaSDKReads.filter(path=>path.includes('/weeklyCatchups/')));
        assert(paths.length>0,'real index adapter subscribes to selected-week notes');
        assert(paths.every(path=>path.startsWith('userPreferences/'+ACTORS[role].uid+'/weeklyCatchups/')),'only current owner note paths');
        await page.locator('[data-catchup-note="good"]').fill('실제 어댑터와 합성 CAS 저장 확인');
        await page.locator('[data-catchup-save]').click();
        await page.waitForFunction(()=>__qaSDKWrites.length===1);
        assert.equal(await page.evaluate(()=>__qaSDKWrites[0].path),'userPreferences/'+ACTORS[role].uid+'/weeklyCatchups/'+WEEK_START,'one narrow owner/week CAS leaf');
        await page.locator('[data-catchup-note="action"]').fill('집계 중 보존할 액션플랜');
        await page.evaluate(()=>{const person=state.users['qa-seohee'];state.sales['late-live-app']={uid:person.uid,name:person.name,date:'2026-11-27',count:3,checked:true,t:3};renderTLHome();});
        const expected={...fixture().expected[role]};
        if(role==='admin'||role==='leader'){expected.sales+=3;expected.fieldDays+=1;expected.avg=expected.sales/expected.fieldDays;}
        await assertStats(page,expected);
        assert.equal(await page.locator('[data-catchup-note="action"]').inputValue(),'집계 중 보존할 액션플랜');
        if(role==='leader'&&width===390){
          await page.locator('[data-tlh-view="manage"]').click();
          await page.locator('[data-tlh-view="catchup"]').click();
          await page.locator('[data-catchup-note="action"]').waitFor();
          assert.equal(await page.locator('[data-catchup-note="action"]').inputValue(),'집계 중 보존할 액션플랜','unsaved draft survives TL tab navigation');
          await page.evaluate(()=>{goTab('sale');goTab('tlhome');tlhSetView('catchup');});
          await page.locator('[data-catchup-note="action"]').waitFor();
          assert.equal(await page.locator('[data-catchup-note="action"]').inputValue(),'집계 중 보존할 액션플랜','unsaved draft survives calendar round trip');
          assert.equal(await page.evaluate(()=>__qaSDKWrites.length),1,'navigation causes no unsolicited auto-save');
          await page.evaluate(()=>{state.teamWeeklySalesError='Permission denied';renderTLHome();});
          await assertStats(page,{sales:null,fieldDays:null,avg:null});
          assert.equal(await page.locator('[data-catchup-note="action"]').inputValue(),'집계 중 보존할 액션플랜','source permission failure preserves notes');
          await page.evaluate(()=>{state.teamWeeklySalesError='';renderTLHome();});
          await assertStats(page,expected);
        }
        for(const selector of ['[data-catchup-week]','[data-catchup-prev]','[data-catchup-next]','[data-catchup-last]','.pwc-adjust summary','[data-catchup-save]','[data-catchup-copy]']){
          const target=page.locator(selector);await target.scrollIntoViewIfNeeded();
          assert.equal(await target.evaluate(element=>{const box=element.getBoundingClientRect(),at=document.elementFromPoint(box.left+box.width/2,box.top+box.height/2);return element===at||element.contains(at);}),true,'navigation does not cover '+selector);
        }
        await page.evaluate(()=>scrollTo(0,0));
        await page.screenshot({path:output+'/'+engine+'-fullapp-'+role+'-'+width+'.png',fullPage:true,animations:'disabled'});
        if(role==='admin'&&width===1440){
          await page.evaluate(()=>{
            const person={uid:'qa-retired-with-history',name:'가상 기록 인원',role:'IC',status:'retired',firstField:'2026-09-01',surveys:{start:{answers:{firstField:'2026-09-01'}}}};
            state.users[person.uid]=person;state.memberInfo[person.name]={join:person.firstField};state.dossier[person.name]={teamName:'Presence',upline:'임재영'};
            state.sales['retired-zero']={uid:person.uid,name:person.name,date:'2026-11-23',count:0,checked:true,t:4};
            state.sales['retired-two']={uid:person.uid,name:person.name,date:'2026-11-24',count:2,checked:true,t:4};renderTLHome();
          });
          await assertStats(page,{sales:expected.sales+2,fieldDays:expected.fieldDays+2,avg:(expected.sales+2)/(expected.fieldDays+2)});
          assert.equal(await page.locator('[data-catchup-note="action"]').inputValue(),'집계 중 보존할 액션플랜','historical membership refresh preserves drafts');
        }
      }
      assert.deepEqual(errors,[],'fullapp unhandled browser errors');
    } finally {await context.close();}
  });
}

export {newPage,fullAppSetup,componentSetup,geometry,assertStats,asset,base,output};
export async function closeFixtureServer(){await new Promise(resolve=>server.close(resolve));}
if(process.env.QA_LIBRARY_ONLY!=='1')try {
  for(const engine of engines){
    const browser=await(engine==='webkit'?webkit.launch({headless:true}):chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'}));
    try {
      if(process.env.QA_COMPONENT!=='0')await componentMatrix(browser,engine);
      if(process.env.QA_BEHAVIOR!=='0')await behavior(browser,engine);
      if(process.env.QA_FULLAPP==='1')await fullAppMatrix(browser,engine);
    }
    finally {await browser.close();}
  }
} finally {
  await new Promise(resolve=>server.close(resolve));
  await writeFile(output+'/results.json',JSON.stringify({base,syntheticOnly:true,productionAuthUsed:false,productionWrites:0,results,networkBlocked:network,failures},null,2));
}
console.log('REPORT',output+'/results.json');
if(failures.length)throw Error(failures.length+' weekly catch-up QA checks failed');

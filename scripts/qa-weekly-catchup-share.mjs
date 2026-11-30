import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {ACTORS,fixture,catchupStore,catchupRecord,WEEK_START} from './fixtures/weekly-catchup-fixture.mjs';
import {expectedRows,assertIndependentRowTotals,LONG_NOTES,LONG_TEAM_NAME,LONG_MEMBER_NAME,recruitingRecords,RECRUITING_DAYS,RECRUITING_TOTAL} from './fixtures/weekly-catchup-share-fixture.mjs';
import {inspectCanvasPng} from './fixtures/png-proof.mjs';
process.env.QA_LIBRARY_ONLY='1';process.env.PRESENCE_QA_OUT||='/Users/jaeyoung5178/Documents/ChatGPT/리캡/output/weekly-catchup-share-20261201/local';
const qa=await import('./qa-weekly-catchup.mjs');
const require=createRequire(import.meta.url),{chromium,webkit}=require('/Users/jaeyoung5178/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
await mkdir(qa.output,{recursive:true});const reports=[];
const groups=new Set((process.env.QA_GROUPS||'matrix,files,source,stale,recruit,private').split(','));
const normalized=value=>String(value).normalize('NFC').replace(/\s+/g,'');
async function check(name,fn){try{await fn();reports.push({name,pass:true});console.log('PASS',name);}catch(error){reports.push({name,pass:false,error:error.stack});console.error('FAIL',name,error.message);}}
async function enter(page,role,{records={}}={}){
 await qa.fullAppSetup(page,role,{records:{...catchupStore(),...recruitingRecords(),...records}});
 await installCapture(page);
 await page.evaluate(()=>window.__qaCatchupReadStart=__qaSDKReads.length);
 if(role!=='member'){await page.locator('[data-tlh-view="catchup"]').click();await page.locator('[data-catchup-note="good"]').waitFor();await page.waitForTimeout(80);}
}
async function installCapture(page){await page.evaluate(()=>{
 window.__qaCopies=[];window.__qaShares=[];window.__qaDraws=[];window.__qaPngBlobs=[];window.__qaPendingPng=[];window.__qaHoldPng=false;window.__qaRevoked=[];window.__qaShareMode='cancel';
 Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{__qaCopies.push(text);}}});
 Object.defineProperty(navigator,'canShare',{configurable:true,value:payload=>!!payload&&(!!payload.text||Array.isArray(payload.files)&&payload.files.length>0)});
 Object.defineProperty(navigator,'share',{configurable:true,value:payload=>{__qaShares.push({text:payload.text||'',files:(payload.files||[]).map(file=>({name:file.name,size:file.size,type:file.type})),active:navigator.userActivation?.isActive});return __qaShareMode==='success'?Promise.resolve():Promise.reject(Object.assign(Error('Synthetic share result'),{name:__qaShareMode==='cancel'?'AbortError':'NotAllowedError'}));}});
 const fillText=CanvasRenderingContext2D.prototype.fillText;CanvasRenderingContext2D.prototype.fillText=function(text,x,y,...rest){if(this.canvas.width>=900)__qaDraws.push({text:String(text),x,y,font:this.font,width:this.canvas.width,height:this.canvas.height});return fillText.call(this,text,x,y,...rest);};
 const toBlob=HTMLCanvasElement.prototype.toBlob;HTMLCanvasElement.prototype.toBlob=function(callback,...rest){return toBlob.call(this,blob=>{if(blob?.type==='image/png')__qaPngBlobs.push(blob);if(__qaHoldPng)__qaPendingPng.push(()=>callback(blob));else callback(blob);},...rest);};
 const revoke=URL.revokeObjectURL.bind(URL);URL.revokeObjectURL=url=>{__qaRevoked.push(url);return revoke(url);};
 });}
async function readRows(page){return page.locator('[data-catchup-member]').evaluateAll(rows=>rows.map(row=>{
 const number=key=>{const text=row.querySelector('[data-catchup-member-stat="'+key+'"]')?.textContent||'';return /^[—–-]$/.test(text.trim())?null:Number(text.replaceAll(',','').match(/\d+(?:\.\d+)?/)?.[0]);};
 return {uid:row.dataset.catchupMember,text:row.textContent,sales:number('sales'),fieldDays:number('fieldDays'),avg:number('avg')};
}));}
async function assertRows(page,role,expected=expectedRows(role)){
 const actual=await readRows(page);assert.equal(actual.length,expected.length,'source member row count');
  const typography=await page.locator('[data-catchup-member]>b,[data-catchup-member-stat]').evaluateAll(rows=>rows.map(row=>({mobile:innerWidth<=600,text:row.textContent,size:parseFloat(getComputedStyle(row).fontSize),line:parseFloat(getComputedStyle(row).lineHeight)})));
  assert(typography.every(row=>!row.mobile||row.size>=16&&row.line/row.size>=1.45),'mobile member names and values require 16px / 1.45 line-height');
 for(const row of expected){const found=actual.find(item=>item.uid===row.uid);assert(found,'expected source row '+row.uid);assert(found.text.includes(row.name));assert.equal(found.sales,row.sales,'source sales '+row.uid);assert.equal(found.fieldDays,row.fieldDays,'source days '+row.uid);assert(Math.abs(found.avg-row.avg)<0.006,'source AVG '+row.uid);}
 const total=fixture().expected[role];if(expected===undefined)assertIndependentRowTotals(assert,actual,total);
 return actual;
}
async function copyText(page){await page.locator('[data-catchup-copy]').click();return page.evaluate(()=>__qaCopies.at(-1));}
async function prepareImage(page){await page.locator('[data-catchup-image-prepare]').click();await page.locator('[data-catchup-image-download]').first().waitFor({timeout:25000});}
async function emitDoc(page,owner,value,error=false){const path='userPreferences/'+owner+'/weeklyCatchups/'+WEEK_START;await page.evaluate(({path,value,error})=>{for(const item of __qaSDKSubscribers.get(path)||[])if(error){const e=Error('Permission denied');e.code='PERMISSION_DENIED';item.onError?.(e);}else item.callback(value);},{path,value,error});await page.waitForTimeout(35);}
async function assertNoRecruit(page){assert.equal(await page.locator('[data-catchup-recruiting]').count(),0);assert.doesNotMatch(await page.locator('#tlWeeklyCatchupMount').innerText(),/리쿠르팅/);assert.equal(await page.evaluate(()=>__qaSDKReads.slice(__qaCatchupReadStart).filter(path=>path.startsWith('daisoRecruitDaily')).length),0,'feature makes no recruiting reads outside admin own Presence');}

try{for(const engine of(process.env.QA_ENGINES||'chromium').split(',')){
 const browser=await(engine==='webkit'?webkit.launch({headless:true}):chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'}));
 try{
  if(groups.has('font'))for(const width of(process.env.QA_WIDTHS||'390,1024,1440').split(',').map(Number))for(const role of(process.env.QA_ROLES||'member,leader,admin,youngwave').split(','))await check(engine+' font/geometry '+role+' '+width,async()=>{
   const {page,context,errors}=await qa.newPage(browser,width);try{
    await enter(page,role);
    if(role==='member'){await page.evaluate(()=>{goTab('tlhome');tlhSetView('catchup');});assert.equal(await page.locator('[data-catchup-member],[data-catchup-image-prepare]').count(),0);return;}
    await assertRows(page,role);await qa.geometry(page,'#tlWeeklyCatchupMount');
    const fonts=await page.locator('[data-catchup-member]>b,[data-catchup-member-stat],.pwc-member-head,.pwc-source-caption,.pwc-main-actions button').evaluateAll(rows=>rows.map(row=>({text:row.textContent,font:getComputedStyle(row).fontSize,lineHeight:getComputedStyle(row).lineHeight})));
    assert(await page.locator('.pwc-member-head,.pwc-source-caption').evaluateAll(rows=>rows.every(row=>parseFloat(getComputedStyle(row).fontSize)>=12)),'supporting data labels are at least 12px');
    if(width===390&&role==='leader'){
     await prepareImage(page);const buttons=page.locator('[data-catchup-image-download],[data-catchup-image-share]');assert(await buttons.evaluateAll(rows=>rows.length>0&&rows.every(row=>parseFloat(getComputedStyle(row).fontSize)>=16)),'mobile image actions use 16px');await qa.geometry(page,'#tlWeeklyCatchupMount');
    }
    await page.screenshot({path:qa.output+'/'+engine+'-'+role+'-'+width+'-font.png',fullPage:true,animations:'disabled'});
    if(role==='leader'){
     await page.evaluate(name=>{state.users['qa-hero'].name=name;const member=state.recapStudioTeams.fuse.roster['qa-hero'];member.name=name;member.intervals.approved.name=name;state.memberInfo[name]={join:'2026-09-01'};for(const row of Object.values(state.sales))if(row.uid==='qa-hero')row.name=name;state.sales['hero-2'].count=123456789;renderTLHome();},LONG_MEMBER_NAME);
     assert.equal(await page.locator('[data-catchup-member="qa-hero"]>b').innerText(),LONG_MEMBER_NAME);assert.equal((await readRows(page)).find(row=>row.uid==='qa-hero').sales,123456789);assert.equal(await page.locator('[data-catchup-member]').evaluateAll(rows=>rows.some(row=>row.scrollWidth>row.clientWidth+1)),false);await qa.geometry(page,'#tlWeeklyCatchupMount');
    }
    reports.push({name:engine+' '+role+' '+width+' computed fonts',pass:true,fonts});assert.deepEqual(errors,[]);
   }finally{await context.close();}
  });
  if(groups.has('matrix'))for(const width of(process.env.QA_WIDTHS||'390,1024,1440').split(',').map(Number))for(const role of(process.env.QA_ROLES||'member,leader,admin,youngwave').split(','))await check(engine+' rows/copy '+role+' '+width,async()=>{
   const {page,context,errors}=await qa.newPage(browser,width);try{
    await enter(page,role);
    if(role==='member'){await page.evaluate(()=>{goTab('tlhome');tlhSetView('catchup');});assert.equal(await page.locator('[data-catchup-image-prepare],[data-catchup-member],[data-catchup-copy]').count(),0);assert.equal(await page.evaluate(()=>__qaSDKReads.filter(path=>path.includes('/weeklyCatchups/')).length),0);return;}
    await qa.assertStats(page,fixture().expected[role]);const actual=await assertRows(page,role);assertIndependentRowTotals(assert,actual,fixture().expected[role]);
    const text=await copyText(page);assert.match(text,/26\.11\.23\s*~\s*26\.11\.29/);assert.match(text,/지난주 달성 세일즈/);assert.match(text,/지난주.*필드/);for(const row of expectedRows(role))assert(text.includes(row.name),'copy includes source member '+row.name);
    if(role==='admin'){
     await page.locator('[data-catchup-recruiting]').waitFor();assert.match(await page.locator('[data-catchup-recruiting]').innerText(),new RegExp('(?:^|\\D)'+RECRUITING_TOTAL+'(?:\\D|$)'));assert.match(text,/리쿠르팅/);
     const reads=await page.evaluate(()=>__qaSDKReads.slice(__qaCatchupReadStart).filter(path=>path.startsWith('daisoRecruitDaily')));assert.equal(reads.length,0,'catch-up uses the existing shared state without a new source query');assert.doesNotMatch(text,/999999/,'other user values are not aggregated or copied');
     for(const [team,rowRole]of[['fuse','leader'],['youngwave','youngwave']]){await page.evaluate(()=>window.__qaCatchupReadStart=__qaSDKReads.length);await page.locator('[data-catchup-team]').selectOption(team);await page.waitForTimeout(65);await assertRows(page,rowRole);await assertNoRecruit(page);const foreignCopy=await copyText(page);assert.doesNotMatch(foreignCopy,/리쿠르팅/);assert(await page.locator('[data-catchup-note]').evaluateAll(rows=>rows.every(row=>row.readOnly)));}
     await page.locator('[data-catchup-team]').selectOption('presence');await page.waitForTimeout(65);
    }else{await assertNoRecruit(page);assert.doesNotMatch(text,/리쿠르팅/);}
    await qa.geometry(page,'#tlWeeklyCatchupMount');assert.deepEqual(errors,[]);await page.screenshot({path:qa.output+'/'+engine+'-'+role+'-'+width+'.png',fullPage:true,animations:'disabled'});
   }finally{await context.close();}
  });

  if(groups.has('files'))await check(engine+' actual image files, complete long notes, text/image share gesture and source rows',async()=>{
   const {page,context,errors}=await qa.newPage(browser,390);try{
    await enter(page,'leader');const downloads=[];page.on('download',download=>downloads.push(download));
    for(const [key,value]of Object.entries(LONG_NOTES))await page.locator('[data-catchup-note="'+key+'"]').fill(value);
    const text=await copyText(page);for(const [key,value]of Object.entries(LONG_NOTES))assert(text.includes(value),'full '+key+' note copied');assert.doesNotMatch(text,/리쿠르팅/);
    if(await page.locator('[data-catchup-share-text]').count()){await page.locator('[data-catchup-share-text]').click();await page.waitForTimeout(35);const share=await page.evaluate(()=>__qaShares.at(-1));assert.equal(share.active,true);assert.equal(share.text,text,'text share equals clipboard');}
    await prepareImage(page);assert.equal(downloads.length,0,'preparation does not save automatically');
    const draw=await page.evaluate(()=>__qaDraws),drawText=normalized(draw.map(row=>row.text).join(''));
    // Repeated page headers and continuation titles occur between note lines.
    // The actual 42px regular body paints preserve the complete note sequence.
    const notePaint=normalized(draw.filter(row=>/^500 42px /.test(row.font)).map(row=>row.text).join(''));
    assert(draw.length>0,'actual report is painted to canvas');assert(draw.every(row=>row.width===1080&&row.height<=2400),'image pages remain 1080px wide and at most 2400px tall');
    for(const value of Object.values(LONG_NOTES))assert(notePaint.includes(normalized(value)),'PNG includes every note character including the final sentence');
    assert(Math.min(...draw.map(row=>Number(row.font.match(/(\d+(?:\.\d+)?)px/)?.[1]||0)))>=32,'image supporting text remains legible at phone width');
    for(const row of expectedRows('leader'))assert(drawText.includes(normalized(row.name)));assert(!drawText.includes('리쿠르팅'),'foreign team recruiting absent from PNG');
    assert(drawText.includes('26.11.23')||drawText.includes('2026.11.23')||drawText.includes('2026-11-23'),'PNG selected start date');assert(drawText.includes('26.11.29')||drawText.includes('2026.11.29')||drawText.includes('2026-11-29'),'PNG selected end date');
    const count=await page.locator('[data-catchup-image-download]').count(),files=[];assert(count>=1&&count<30,'complete report is split into a finite useful image set');
    for(let index=0;index<count;index++){
     const pending=page.waitForEvent('download');await page.locator('[data-catchup-image-download="'+index+'"]').click();const download=await pending;assert.match(download.suggestedFilename(),/\.png$/i);const path=qa.output+'/'+engine+'-catchup-page-'+(index+1)+'.png';await download.saveAs(path);const proof=inspectCanvasPng(await readFile(path));assert.equal(proof.width,1080);assert(proof.height<=2400);files.push({path,suggestedFilename:download.suggestedFilename(),...proof});
    }
    assert(await page.locator('[data-catchup-image-download],[data-catchup-image-share]').evaluateAll(rows=>rows.every(row=>parseFloat(getComputedStyle(row).fontSize)>=16)),'mobile image actions are 16px');
    if(await page.locator('[data-catchup-image-share]').count()){await page.locator('[data-catchup-image-share]').first().click();await page.waitForTimeout(35);const share=await page.evaluate(()=>__qaShares.at(-1));assert.equal(share.active,true);assert(share.files.length>0&&share.files.every(file=>file.type==='image/png'&&file.size>100));assert.equal(await page.locator('[data-catchup-image-download]').count(),count,'cancel preserves prepared images');}
    await qa.geometry(page,'#tlWeeklyCatchupMount');assert.deepEqual(errors,[]);await page.screenshot({path:qa.output+'/'+engine+'-390-long-notes-images.png',fullPage:true,animations:'disabled'});reports.push({name:engine+' PNG file evidence',pass:true,files,drawnText:draw.map(row=>row.text),canvasFonts:[...new Set(draw.map(row=>row.font))],nativeOSShareTested:false});
   }finally{await context.close();}
  });

  if(groups.has('source'))await check(engine+' live source vs manual aggregate, zero-work sales and membership boundaries',async()=>{
   const {page,context,errors}=await qa.newPage(browser,390);try{
    await enter(page,'leader');await page.locator('[data-catchup-note="good"]').fill('실시간 갱신 중에도 지킬 초안');
    await page.evaluate(()=>{state.sales['fuse-lead-1'].count=0;state.sales['fuse-lead-2'].count=0;renderTLHome();});
    const zeroRows=expectedRows('leader');Object.assign(zeroRows[0],{sales:0,fieldDays:2,avg:0});await assertRows(page,'leader',zeroRows);await qa.assertStats(page,{sales:3,fieldDays:5,avg:.6});assert.equal(await page.locator('[data-catchup-note="good"]').inputValue(),'실시간 갱신 중에도 지킬 초안');
    await page.locator('.pwc-adjust summary').click();await page.locator('[data-catchup-override="sales"]').fill('100');await page.locator('[data-catchup-override="fieldDays"]').fill('10');await qa.assertStats(page,{sales:100,fieldDays:10,avg:10});await assertRows(page,'leader',zeroRows);const text=await copyText(page);assert.match(text,/100/);assert.match(text,/수동|조정|원본/,'copy explains source rows differ from adjusted aggregate');
    await page.locator('[data-catchup-reset]').click();await qa.assertStats(page,{sales:3,fieldDays:5,avg:.6});
    await page.evaluate(()=>{state.sales['fuse-lead-1'].count=2;state.sales['fuse-lead-2'].count=1;state.recapStudioTeams.fuse.roster['qa-hero'].intervals.approved.activeTo='2026-11-23';state.recapStudioTeam=state.recapStudioTeams.fuse;renderTLHome();});
    const scoped=expectedRows('leader');Object.assign(scoped[1],{sales:0,fieldDays:1,avg:0});await assertRows(page,'leader',scoped);await qa.assertStats(page,{sales:4,fieldDays:4,avg:1});
    await page.evaluate(()=>{state.recapStudioTeams.fuse.roster['qa-hero'].intervals.approved.activeTo='2027-12-31';state.sales['same-stamp-conflict']={...state.sales['fuse-lead-2'],count:9,t:2};renderTLHome();});const conflicted=expectedRows('leader');Object.assign(conflicted[0],{sales:2,fieldDays:1,avg:2});await assertRows(page,'leader',conflicted);await qa.assertStats(page,{sales:5,fieldDays:4,avg:1.25});
    await page.evaluate(name=>{delete state.sales['same-stamp-conflict'];state.users['qa-hero'].name=name;const member=state.recapStudioTeams.fuse.roster['qa-hero'];member.name=name;member.intervals.approved.name=name;state.memberInfo[name]={join:'2026-09-01'};for(const row of Object.values(state.sales))if(row.uid==='qa-hero')row.name=name;state.sales['hero-2'].count=123456789;renderTLHome();},LONG_MEMBER_NAME);const long=await readRows(page);assert(long.find(row=>row.uid==='qa-hero').text.includes(LONG_MEMBER_NAME));assert.equal(long.find(row=>row.uid==='qa-hero').sales,123456789);await qa.geometry(page,'#tlWeeklyCatchupMount');assert.equal(await page.locator('[data-catchup-member]').evaluateAll(rows=>rows.some(row=>row.scrollWidth>row.clientWidth+1)),false,'large source values stay within member rows');assert.deepEqual(errors,[]);
   }finally{await context.close();}
  });

  if(groups.has('stale'))await check(engine+' prepared-image invalidation and asynchronous PNG race',async()=>{
   const {page,context,errors}=await qa.newPage(browser,390);try{
    await enter(page,'leader');await prepareImage(page);await page.locator('[data-catchup-note="good"]').fill('이미지 준비 뒤 바뀐 초안');assert.equal(await page.locator('[data-catchup-image-download]').count(),0,'editing text invalidates prepared images');assert((await page.evaluate(()=>__qaRevoked.length))>0,'editing revokes prepared URLs');
    await page.evaluate(()=>__qaHoldPng=true);await page.locator('[data-catchup-image-prepare]').click();await page.waitForFunction(()=>__qaPendingPng.length>0);await page.locator('[data-catchup-week]').fill('2026-11-30');await page.locator('[data-catchup-week]').dispatchEvent('change');await page.evaluate(()=>{__qaHoldPng=false;for(const resolve of __qaPendingPng.splice(0))resolve();});await page.waitForTimeout(90);assert.equal(await page.locator('[data-catchup-image-download]').count(),0,'late PNG from prior week cannot reappear');
    await page.locator('[data-catchup-week]').fill(WEEK_START);await page.locator('[data-catchup-week]').dispatchEvent('change');await prepareImage(page);await page.evaluate(()=>{state.sales['late-row']={uid:'qa-hero',name:'권영웅',date:'2026-11-26',count:5,checked:true,t:9};renderTLHome();});assert.equal(await page.locator('[data-catchup-image-download]').count(),0,'source update invalidates prepared report');
    await prepareImage(page);await emitDoc(page,'umqn54ujf',null,true);assert.equal(await page.locator('[data-catchup-image-download]').count(),0,'private read error clears PNG');assert.deepEqual(errors,[]);
   }finally{await context.close();}
  });
  if(groups.has('recruit'))await check(engine+' admin-own recruiting coverage, explicit zero, source changes and foreign-scope exclusion',async()=>{
   const {page,context,errors}=await qa.newPage(browser,390);try{
    await enter(page,'admin');assert.equal(await page.locator('[data-catchup-recruiting="total"]').innerText(),String(RECRUITING_TOTAL));await prepareImage(page);let draw=await page.evaluate(()=>__qaDraws.map(row=>row.text).join(''));assert.match(draw,/리쿠르팅/);assert.doesNotMatch(draw,/999999/);
    await page.evaluate(()=>{state.daisoRecruitDaily['2026-11-25'].admin.recruit=4;renderTLHome();});assert.equal(await page.locator('[data-catchup-image-download]').count(),0,'recruiting source update invalidates prepared images');assert.equal(await page.locator('[data-catchup-recruiting="total"]').innerText(),'11');
    await page.evaluate(()=>{for(const record of Object.values(state.daisoRecruitDaily))delete record.admin;renderTLHome();});assert.equal(await page.locator('[data-catchup-recruiting="total"]').innerText(),'—','no records is unknown rather than zero');assert.doesNotMatch(await copyText(page),/리쿠르팅[^\n]*:\s*0(?:\D|$)/);
    await page.evaluate(days=>{state.daisoRecruitDaily=Object.fromEntries(days.map(date=>[date,{admin:{recruit:0},'synthetic-unrelated-owner':{recruit:999999}}]));renderTLHome();},RECRUITING_DAYS);assert.equal(await page.locator('[data-catchup-recruiting="total"]').innerText(),'0','seven explicit zero days really are zero');
    await page.evaluate(()=>{state.weeklyCatchupRecruitingError='Synthetic permission denied';renderTLHome();});assert.equal(await page.locator('[data-catchup-recruiting="total"]').innerText(),'—');assert.match(await page.locator('.pwc-recruiting').innerText(),/확인|불러오지|연결/);assert.doesNotMatch(await page.locator('.pwc-recruiting').innerText(),/입력을 기다리/,'read error is not empty data');
    await page.evaluate(()=>{state.weeklyCatchupRecruitingError='';__presenceWorkspaceBaseReady.recruiting=false;renderTLHome();});assert.equal(await page.locator('[data-catchup-recruiting="total"]').innerText(),'—');assert.match(await page.locator('.pwc-recruiting').innerText(),/불러오|확인/);
    await page.evaluate(()=>{__presenceWorkspaceBaseReady.recruiting=true;renderTLHome();});await page.locator('[data-catchup-team]').selectOption('fuse');await page.waitForTimeout(50);await assertNoRecruit(page);await page.evaluate(()=>__qaDraws=[]);await prepareImage(page);draw=await page.evaluate(()=>__qaDraws.map(row=>row.text).join(''));assert.doesNotMatch(draw,/리쿠르팅/,'admin foreign team PNG has no recruiting block or placeholder');assert.doesNotMatch(await copyText(page),/리쿠르팅/);
    const normalFiles=[];for(let index=0;index<await page.locator('[data-catchup-image-download]').count();index++){const pending=page.waitForEvent('download');await page.locator('[data-catchup-image-download="'+index+'"]').click();const download=await pending,path=qa.output+'/'+engine+'-normal-fuse-page-'+(index+1)+'.png';await download.saveAs(path);normalFiles.push({path,...inspectCanvasPng(await readFile(path))});}reports.push({name:engine+' normal readonly FUSE image evidence',pass:true,files:normalFiles});
    await page.screenshot({path:qa.output+'/'+engine+'-admin-fuse-readonly-image.png',fullPage:true,animations:'disabled'});
    await emitDoc(page,'umqn54ujf',null);assert.equal(await page.locator('[data-catchup-image-download]').count(),0,'readonly document deletion removes cached images');assert.equal(await page.locator('[data-catchup-image-prepare]').isDisabled(),true);
    await emitDoc(page,'umqn54ujf',catchupRecord('fuse',WEEK_START,{notes:{good:'',regret:'',people:'',request:'',action:''}}));await prepareImage(page);await emitDoc(page,'umqn54ujf',null,true);assert.equal(await page.locator('[data-catchup-image-download]').count(),0,'readonly error removes an existing image even when saved notes were empty');
    assert.deepEqual(errors,[]);
   }finally{await context.close();}
  });
  if(groups.has('private'))await check(engine+' delayed/error private read blocks blank sharing and labels explicit drafts',async()=>{
   for(const mode of['pending','error']){
    const {page,context,errors}=await qa.newPage(browser,390);try{
     await qa.componentSetup(page,'leader',{docPending:mode==='pending',docError:mode==='error'});await page.addScriptTag({url:qa.asset('/assets/presence-weekly-catchup-share.js')});await installCapture(page);
     for(const selector of['[data-catchup-copy]','[data-catchup-share-text]','[data-catchup-image-prepare]']){assert.equal(await page.locator(selector).isDisabled(),true,mode+' private record must be checked before blank sharing');await page.locator(selector).evaluate(element=>element.onclick());}
     assert.deepEqual(await page.evaluate(()=>({copy:__qaCopies.length,share:__qaShares.length,png:__qaPngBlobs.length})),{copy:0,share:0,png:0});
     const note='최초 저장본을 확인하지 못했지만 직접 적은 합성 초안입니다.';await page.locator('[data-catchup-note="good"]').fill(note);const text=await copyText(page);assert(text.includes(note));assert.match(text,/저장본 미확인/);assert.match(text,/미저장 초안/);await prepareImage(page);const draw=normalized(await page.evaluate(()=>__qaDraws.map(row=>row.text).join('')));assert(draw.includes(normalized(note)));assert(draw.includes('저장본미확인'));assert(draw.includes('미저장초안'));
     await page.locator('[data-catchup-note="good"]').focus();await page.locator('[data-catchup-note="good"]').evaluate(element=>element.setSelectionRange(4,9));
     await page.evaluate(start=>{__qaDocError=false;__qaDocPending=false;__qaEmit(start,null);},WEEK_START);await page.waitForTimeout(40);assert.equal(await page.locator('[data-catchup-note="good"]').inputValue(),note);assert.deepEqual(await page.locator('[data-catchup-note="good"]').evaluate(element=>({focused:element===document.activeElement,start:element.selectionStart,end:element.selectionEnd})),{focused:true,start:4,end:9});assert.doesNotMatch(await copyText(page),/저장본 미확인/);assert.deepEqual(errors,[]);
    }finally{await context.close();}
   }
  });
 }finally{await browser.close();}
}}finally{await qa.closeFixtureServer();await writeFile(qa.output+'/share-proof.json',JSON.stringify({base:qa.base,syntheticOnly:true,productionAuthUsed:false,productionWrites:0,physicalDeviceShareTested:false,reports},null,2));}
console.log('SHARE_REPORT',qa.output+'/share-proof.json');if(reports.some(row=>!row.pass))process.exitCode=1;

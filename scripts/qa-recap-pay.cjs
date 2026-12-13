'use strict';
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const root=path.resolve(__dirname,'..'),out=process.env.RECAP_QA_DIR;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
 try{for(const width of [1360,390,320]){
  const p=await browser.newPage({viewport:{width,height:980},deviceScaleFactor:width===390?2:1,timezoneId:'Asia/Seoul',serviceWorkers:'block'});
  p.setDefaultTimeout(3800);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',route=>{
   const u=new URL(route.request().url()),file=path.resolve(root,'.'+u.pathname);
   if(u.origin!=='https://fixture.invalid'||route.request().method()!=='GET')return route.abort();
   if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0;background:#f8f5ee;font-family:Arial,sans-serif}*{transition:none!important;animation:none!important}</style><body class="rn-recap-active presence-recap-lab-route"><main id="presenceRecapLabRoot"></main><div id="interviewBoard" hidden></div></body></html>'});
   if(!file.startsWith(root+'/assets/')||!fs.existsSync(file))return route.abort();
   return route.fulfill({path:file});
  });
  await p.clock.setFixedTime(new Date('2026-12-13T06:25:00Z'));
  await p.goto('https://fixture.invalid/');
  for(const name of ['presence-recap-lab','presence-recap-renewal','interview-board'])await p.addStyleTag({url:'/assets/'+name+'.css'});
  for(const name of ['presence-recap-lab-model','presence-recap-lab-bridge','presence-recap-lab','interview-board'])await p.addScriptTag({url:'/assets/'+name+'.js'});
  await p.evaluate(async()=>{
   const u={uid:'admin',name:'가상 시연',role:'IC',status:'active'},pay='2026-12-11',month='2026-12';
   const path='recapStudioTeams/demo/weekly/',prev=path+'2026-12-04/admin';
   const store={[prev]:{payType:'performance',payDate:'2026-12-04',netPayment:310000,rejectSWCount:2,rejectCLCount:1,resubmitCount:0,uid:u.uid}};
   window.record=()=>store[path+pay+'/admin'];window.writes=0;
   const api={actor:()=>u,members:()=>[u],month,today:()=> '2026-12-13',admin:()=>false,eligible:()=>true,canWrite:()=>true,
    assignment:async()=>({teamKey:'demo',assignmentId:'a',configHash:'h'}),get:async k=>structuredClone(store[k]??null),
    tx:async(k,fn)=>{const next=fn(structuredClone(store[k]??null));if(next===undefined)return {committed:false};store[k]=structuredClone(next);writes++;return{committed:true}},
    verifyWrite:async()=>{},summary:()=>({}),invalidate:()=>{}};
   const env=PresenceRecapLabBridge.create(api);
   window.env=env;
   const data={success:Date.now(),starterSchema:1,months:['2026-11',month],staff:{a:'시연 A',b:'시연 B'},days:[
    {uid:'a',month,day:'2026-12-04',key:'a'.repeat(64),team:'presence',channel:'alba',booked:6,show:4,or:1,pr:5},
    {uid:'b',month,day:'2026-12-06',key:'b'.repeat(64),team:'fuse',channel:'carrot',booked:4,show:2,or:3,pr:1},
    {uid:'a',month,day:'2026-12-11',key:'c'.repeat(64),team:'presence',channel:'heaven',booked:3,show:1,or:2,pr:1}
   ]};
   InterviewBoard.start({on:(k,set)=>{if(k==='interviewActivity/summary')set(data);if(k==='interviewStarters')set({['a'.repeat(64)]:{count:1}});return ()=>{}}},u,{admin:true});
   env.renderInterviews=(host,m,w)=>{
    if(!w)return;
    const box=document.createElement('div');box.className='iv iv-lab';box.innerHTML='<div id="ivLabWeek"></div><div id="ivLabMonth"></div>';host.append(box);
    InterviewBoard.recap('ivLabWeek',{from:w.activityFrom,to:w.activityTo,weekly:true,teamLabel:true});
    InterviewBoard.recap('ivLabMonth',{from:m,to:m,teamLabel:true});
   };
   env.snapshot=await env.loadMonth(month);
   PresenceRecapLab.mount(document.getElementById('presenceRecapLabRoot'),env);
  });
  const el=s=>p.locator(s),hour=el('[data-lab-pay=hourly]'),perf=el('[data-lab-pay=performance]'),input=el('[data-lab-field=netPaymentCents]'),form=el('[data-lab-form=week]'),save=form.locator('[type=submit]');
  await input.fill('999');await hour.click();assert.equal(await input.inputValue(),'');
  assert.equal(await form.locator('input').count(),1);assert.doesNotMatch(await el('.prl-editor').innerText(),/리젝|본드|BEP|시급 단가|리섭/);
  assert.match(await form.innerText(),/2026년 12월 11일\(금\)에 지급받은 급여/);
  assert.match(await el('.prl-editor').innerText(),/2026.11.30.*2026.12.06/);
  assert.match(await el('#ivLabWeek').innerText(),/부킹 10/);assert.match(await el('#ivLabMonth').innerText(),/부킹 13/);
  await save.click();assert.equal(await p.evaluate(()=>writes),0);
  await input.fill('-20');await save.click();assert.equal(await p.evaluate(()=>writes),0);
  await input.fill('275,000');await perf.click();assert.equal(await input.inputValue(),'999');
  await hour.click();assert.equal(await input.inputValue(),'275,000');
  await save.click();await p.waitForFunction(()=>window.writes===1&&document.querySelector('[data-lab-message]').textContent.includes('저장했습니다'));
  const r=await p.evaluate(()=>record());assert.equal(r.payType,'hourly');assert.equal(r.incomeDate,'2026-12-11');
  assert.equal(r.activityFrom,'2026-11-30');assert.equal(r.activityTo,'2026-12-06');assert.equal(r.hourlyPay,275000);assert.equal(r.netPayment,275000);
  assert.equal(r.rejectCLCount+r.rejectSWCount,0);for(const key of ['rejectReasons','resubmitCount','bondBalance','bep'])assert.equal(key in r,false);
  assert.match(await el('.prl-paid-summary').innerText(),/585,000/);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  if(out&&width>=390){
   await p.evaluate(()=>{document.querySelector('[data-lab-message]').textContent='가상 데이터 시연 · 실제 급여 기록과 무관합니다.';scrollTo(0,0)});
   await p.screenshot({path:path.join(out,'pay-'+width+'.png'),fullPage:true});
   await el('.prl-editor').screenshot({path:path.join(out,'editor-'+width+'.png')});
  }
  await el('[data-lab-week="2026-12-04"]').click();
  assert.equal(await perf.getAttribute('aria-pressed'),'true');await hour.click();
  assert.match(await form.innerText(),/12월 4일\(금\)/);await input.fill('20000');p.once('dialog',d=>d.dismiss());await save.click();assert.equal(await p.evaluate(()=>writes),1);
  p.once('dialog',d=>d.accept());await save.click();await p.waitForFunction(()=>window.writes===2);
  await el('[data-lab-week="2026-12-11"]').click();await input.fill('0');await save.click();
  await p.waitForFunction(()=>window.writes===3);assert.equal(await p.evaluate(()=>record().netPayment),0);
  assert.match(await el('.prl-paid-summary').innerText(),/20,000/);assert.deepEqual(errors,[]);
  console.log(width,'OK Friday, work week, preserved drafts, blank/negative, switch confirmation, zero, mixed pay total, interview recaps');
  await p.close();
 }}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

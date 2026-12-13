'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const root=path.resolve(__dirname,'..');
const base='https://workbook.invalid';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
 try{
 for(const [width,height,role] of [[1360,910,'owner'],[1024,740,'service'],[390,844,'owner'],[320,750,'service'],[1120,820,'member'],[390,840,'leader'],[1280,820,'revoked'],[1120,820,'otherService']]){
  const p=await browser.newPage({viewport:{width,height},timezoneId:'Asia/Seoul',serviceWorkers:'block'});
  p.setDefaultTimeout(4400);
  await p.route('**/*',route=>{
   const u=new URL(route.request().url()),file=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));
   if(u.origin!==base||!file.startsWith(root+'/')||!fs.existsSync(file)||route.request().method()!=='GET')return route.abort();
   return route.fulfill({path:file});
  });
  await p.goto(base+'/',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.PresenceWorkspace&&window.PresenceAdminAccess&&window.InterviewBoard&&NAV.some(g=>g.k==='recruiting'));
  await p.addStyleTag({content:'*{animation:none!important;transition:none!important}#presenceGameLoader,#presenceEntryLobby,#presenceChristmasIntro,#ffAskModal{display:none!important}'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.evaluate(role=>{
   const who={uid:role==='owner'?'admin':role,name:'가상계정',status:'active',role:role==='leader'?'TL':'IC',id:role};
   if(['service','revoked','otherService'].includes(role)){
    const key=role==='otherService'?'other-service':'testbot';
    Object.assign(who,{serviceAccount:true,excludeFromRoster:true,id:key,loginKey:key,accountType:'bot',role:'admin_readonly'});
    setServiceWorkspaceAdminGrant(who.uid,{loginKey:key,enabled:true,...(role==='revoked'?{revokedAt:1}:{})});
   }
   me=who;state.users={[me.uid]:me};state.memberInfo={};state.sales={};state.dossier={};
   window.__adminOff=false;window.__previewRole=null;window.__firebaseReady=true;window.__booting=false;
   window.__presenceWorkspaceBaseReady={users:true,sales:true,dossier:true};
   window.reads=[];window.unsub=[];window.denials={};
   const month='2026-12',d=month+'-14',now=Date.now();
   DB.on=(key,set,fail)=>{
    if(key.startsWith('interviewActivity/')){
     reads.push(key);window.denials[key]=fail;
     if(key.endsWith('summary'))set({success:now,months:[month],staff:{a:'가상가',b:'가상나'},days:[{day:d,month,uid:'a',booked:7,show:3,or:2,pr:5},{day:d,month,uid:'b',booked:3,show:1,or:0,pr:3}]});
     else set({success:now,slots:[],excluded:{[month]:2},skipped:0,duplicates:0});
    }
    return ()=>unsub.push(key);
   };
   document.body.classList.add('app-on','presence-workspace-v2','presence-christmas');document.body.classList.toggle('can-mod',isFounder(me));
   document.getElementById('app').classList.remove('hidden');document.getElementById('authGate').classList.add('hidden');
   buildRail();goTab('home');
  },role);
  const allowed=['owner','service'].includes(role);
  await p.evaluate(()=>{
   window.handoffs=[];
   document.addEventListener('click',e=>{
    const a=e.target.closest?.('a');
    if(a?.href.includes('hub.presence.co.kr')){e.preventDefault();handoffs.push([a.href,a.referrerPolicy]);}
   },true);
   const original=HTMLAnchorElement.prototype.click;
   HTMLAnchorElement.prototype.click=function(){
    if(!this.isConnected&&this.href.includes('hub.presence.co.kr')){handoffs.push([this.href,this.referrerPolicy]);return}
    return original.call(this);
   };
  });
  const cmd='오늘 면접자들에게 면접 리마인드 연락 보내줘~';
  assert.equal(await p.evaluate(q=>isTodayInterviewReminder(q),cmd),true);
  for(const no of ['내일 면접 리마인드 보내줘','오늘 면접 리마인드 보내지 마','오늘 면접 리마인드 발송 취소','오늘 면접자 명단 보여줘','오늘 셋업인원'])assert.equal(await p.evaluate(q=>isTodayInterviewReminder(q),no),false);
  if(role!=='owner'){
   assert.match(await p.evaluate(q=>aiReply(q).html,cmd),/대표 관리자/);
   assert.equal(await p.evaluate(()=>InterviewBoard.requestReminders()),false);
  }
  const nav=width>=980?'#rail':'#botbar',sel=nav+' [data-group=recruiting]';
  assert.equal(await p.locator(sel).count(),allowed?1:0,role);
  if(allowed){
   const railCheck=async()=>{
    const result=await p.evaluate(sel=>{
      const b=document.querySelector(sel),nav=b.parentElement;
      const rect=s=>nav.querySelector(s)?.getBoundingClientRect();
      const profit=rect('[data-group=profit]'),recruit=b.getBoundingClientRect(),tl=rect('[data-group=tlmanager]');
      const desk=nav.id==='rail',tree=rect('.rn-sidebar-tree'),admin=rect('[data-group=admin]');
      return {menuTop:recruit.top,order:[b.previousElementSibling?.dataset.group,b.dataset.group,b.nextElementSibling?.dataset.group],
       aligned:desk?profit.bottom<=recruit.top&&recruit.bottom<=tl.top:profit.right<=recruit.left&&recruit.right<=tl.left,
       treeClear:!desk||tree.top>=tl.bottom+8&&(!admin||tree.bottom<=admin.top),
       gap:desk?tree.top-tl.bottom:null,treeTop:tree?.top,treeBottom:tree?.bottom,adminTop:admin?.top,scroll:nav.scrollHeight-nav.clientHeight};
    },sel);
    console.log('placement',width,role,JSON.stringify(result));
    assert.deepEqual(result.order,['profit','recruiting','tlmanager']);
    assert(result.aligned&&result.treeClear);
    return result;
   };
   await p.waitForTimeout(150);const homeGeometry=await railCheck();
   await p.locator(sel).click();
   await p.waitForSelector('#interviewBoard .iv-hero');
   await p.waitForTimeout(150);
   const activeGeometry=await railCheck();
   if(width>=980){
    assert.equal(activeGeometry.menuTop,homeGeometry.menuTop);
    assert.equal(activeGeometry.treeTop,homeGeometry.treeTop);
    assert.equal(activeGeometry.scroll,0);
   }
   const state=await p.evaluate(sel=>{
    const el=document.querySelector(sel),cs=getComputedStyle(el),box=el.getBoundingClientRect();
    const iv=document.querySelector('#interviewBoard');
    return {tab:curTab,group:curGroup,sameLine:Math.abs(box.top-el.parentElement.querySelector('[data-group=home]').getBoundingClientRect().top)<2,order:el.previousElementSibling?.dataset.group,active:el.classList.contains('active'),color:cs.backgroundColor,border:cs.borderRadius,icon:!!el.querySelector('svg'),x:box.x,end:box.right,overflow:document.documentElement.scrollWidth-innerWidth,read:reads.length,total:InterviewBoard.summary({from:'2026-12',to:'2026-12'}).total.booked,visible:iv.innerText.includes('가상가'),hidden:document.querySelector('#subRail').style.display};
   },sel);
   console.log(width,role,state);
   if(process.env.PRESENCE_QA_OUT)await p.screenshot({path:path.join(process.env.PRESENCE_QA_OUT,'iv-'+width+'.png')});
   assert.equal(state.tab,'recruitdaily');assert.equal(state.group,'recruiting');assert.ok(state.active&&state.icon&&state.visible);
   if(width<980)assert.ok(state.sameLine);assert.equal(state.color,'rgb(23, 75, 55)');assert.equal(state.order,'profit');assert.equal(state.read,3);assert.equal(state.total,10);
   assert.ok(state.x>=-1&&state.end<=width+1&&state.overflow<2);assert.equal(state.hidden,'none');
   if(role==='service')assert.equal(await p.locator('#interviewBoard a').count(),0);
   const launch=p.locator('#interviewBoard [data-remind]');
   assert.equal(await launch.count(),role==='owner'?1:0);
   if(role==='owner'){
    await launch.evaluate(btn=>btn.click());
    await p.evaluate(q=>aiReply(q),cmd);
    const expected=['https://hub.presence.co.kr/recruiting/index.html#reminders','no-referrer'];
    assert.deepEqual(await p.evaluate(()=>handoffs),[expected,expected]);
    console.log('PASS owner command and button, fixed URL without referrer');
   }else assert.deepEqual(await p.evaluate(()=>handoffs),[]);
   await p.evaluate(()=>{
    goTab('calling');
    window.__presenceRenewalLabFixture=api=>({
     actor:api.actor,month:'2026-12',canView:()=>true,snapshot:{status:'ready',permissions:{},
     weeks:[{id:'one',payDate:'2026-12-18',activityFrom:'2026-12-07',activityTo:'2026-12-13'},
       {id:'two',payDate:'2026-12-25',activityFrom:'2026-12-14',activityTo:'2026-12-20'}]}
    });
    goTab('recaplab');
   });
   await p.waitForSelector('.prl-week');
   await p.locator('.prl-week').last().click();
   await p.waitForSelector('#ivLabMonth .iv-card',{state:'attached'});
   const recap=await p.evaluate(()=>['ivLabWeek','ivLabMonth'].map(id=>document.getElementById(id).textContent));
   for(const t of recap)assert.match(t,/부킹 10 · 쇼업 4 · 40.0% · OR 2 \/ PR 8/);
   await p.locator('.prl-week').first().click();
   assert.match(await p.textContent('#ivLabWeek'),/부킹 0 · 쇼업 0/);
   assert.match(await p.textContent('#ivLabMonth'),/부킹 10 · 쇼업 4/);
   const cleared=await p.evaluate(()=>{
    denials['interviewActivity/summary']();
    return [InterviewBoard.summary({from:'2026-12',to:'2026-12'}),document.getElementById('ivLabWeek').textContent,document.getElementById('ivLabMonth').textContent,unsub.filter(k=>k.startsWith('interviewActivity/')).length];
   });
   assert.deepEqual(cleared,[null,'','',3]);
   assert.equal(await p.evaluate(()=>InterviewBoard.requestReminders()),false);
  }else{
   const blocked=await p.evaluate(()=>{
    for(const route of ['recruitdaily','calling','recruiting']){goTab(route);if(curTab==='recruitdaily')return false;}
    renderRecruitDaily();return reads.length===0&&!tabVisible('calling')&&!tabVisible('recruitdaily')&&!document.getElementById('interviewBoard').textContent;
   });
   assert.ok(blocked);console.log(width,role,'hidden, no subscriptions, all aliases denied');
  }
  assert.deepEqual(errors,[]);await p.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

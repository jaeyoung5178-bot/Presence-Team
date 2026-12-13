'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(require.resolve('playwright',{paths:[__dirname,process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules']}));
const base=new URL(process.env.BASE_URL||'http://127.0.0.1:4217/');
const out=process.env.PRESENCE_QA_OUT||'/private/tmp/presence-service-admin/screens';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
 for(const [width,height] of [[390,844],[1024,768],[1440,900]]){
  for(const role of ['service','IC','TL','admin']){
   const p=await browser.newPage({viewport:{width,height},timezoneId:'Asia/Seoul',serviceWorkers:'block'});
   const errors=[];
   p.setDefaultTimeout(6000);
   await p.route('**/*',route=>{
     const u=new URL(route.request().url());
     if(u.origin===base.origin&&route.request().method()==='GET'&&(u.pathname==='/'||u.pathname==='/index.html'||u.pathname.startsWith('/assets/')||u.pathname==='/ps-hub.js'||u.pathname==='/icon.png'))return route.continue();
     return route.abort();
   });
   await p.goto(base.href,{waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>window.PresenceWorkspace&&window.PresenceAdminHome&&window.PresenceAdminAccess&&typeof activateServiceMode==='function');
   await p.addStyleTag({content:'*{animation:none!important;transition:none!important}#presenceGameLoader,#presenceEntryLobby,#presenceChristmasIntro,#ffAskModal{display:none!important}'});
   p.on('pageerror',err=>errors.push(err.message));
   await p.evaluate(role=>{
     const user=(uid,name,role)=>({uid,name,id:uid,status:'active',role});
     const svc={...user('svc','testbot','AOP'),id:'testbot',loginKey:'testbot',serviceAccount:true,excludeFromRoster:true};
     const roster={svc,ic:user('ic','가상팀원','IC'),admin:user('admin','임재영','AOP'),umqn54ujf:user('umqn54ujf','고윤경','TL'),umqna7jpj:user('umqna7jpj','윤채영','TL')};
     me={service:svc,IC:roster.ic,TL:roster.umqn54ujf,admin:roster.admin}[role];
     window.__adminOff=role!=='admin';window.__previewRole=null;
     state.users=roster;state.memberInfo={};state.sales={};state.dossier={가상팀원:{upline:'고윤경'},고윤경:{upline:'임재영'},윤채영:{upline:'임재영'}};
     window.__firebaseReady=true;window.__booting=false;
     window.__presenceWorkspaceBaseReady={users:true,sales:true,dossier:true};
     state.recapStudioTeams={presence:{roster:{admin:{...roster.admin,activeFrom:'2020-01-01'}}},fuse:{roster:{ic:{...roster.ic,activeFrom:'2020-01-01'}}},youngwave:{roster:{umqna7jpj:{...roster.umqna7jpj,activeFrom:'2020-01-01'}}}};
     state.recapStudioCanonicalReady=true;
     const prev=PresenceWorkspaceCore.add(PresenceWorkspaceCore.monday(TODAY),-2);
     state.sales[prev+'|가상팀원']={name:'가상팀원',count:3,date:prev,checked:true};
     window.opsWrites=[];window.opsData={};
     const teams=state.recapStudioTeams;
     DB.on=(path,cb)=>{if(path==='recapStudioTeams')queueMicrotask(()=>cb(teams));return ()=>{};};DB.get=async()=>null;
     DB.set=DB.update=DB.remove=DB.push=async()=>{};
     DB.tx=async(path,fn)=>{const v=fn(opsData[path]||null);if(!v)return {committed:false};opsData[path]=v;opsWrites.push({path,v});return {committed:true,snapshot:v};};
     autoSyncCell=sendSaleToSheet=startAutoPull=()=>{};
     window.statReads=0;
     DB.getUsageDays=async(first,last)=>{
       window.statReads++;
       const data={};
       for(let i=Number(first);i<=Number(last);i++){
         const visit=(hour,n,feature)=>({v:1,dayIndex:i,firstSeen:i*86400000+(hour-9)*3600000,lastSeen:i*86400000+(hour-9)*3600000+300000,pageViews:n,features:{[feature]:n}});
         const day={ic:{a:visit(9,2,'sale'),b:visit(17,3,'recaplab')},svc:{a:visit(13,1900,'adminhome')}};
         if(i%3!==1)day.umqn54ujf={a:visit(9,2,'tlhome')};
         if(i%3!==2)day.umqna7jpj={a:visit(10,4,'profithub'),b:visit(19,1,'sale')};
         if(i%2)day.admin={a:visit(20,3,'setupkit')};
         data[i]=day;
       }
       return data;
     };
     if(role==='service'){
       DB.login=async(id,proof)=>{
         if(id!=='testbot'||proof!==hash('fixture-only-current'))return null;
         setServiceWorkspaceAdminGrant(svc.uid,{loginKey:'testbot',enabled:true});
         return svc;
       };
       window.serviceGrantStatus='운영 권한을 사용하려면 다시 로그인해 주세요.';
       continueLogin(me,true);
     }else{
       document.body.classList.add('app-on','presence-workspace-v2');document.body.classList.toggle('can-mod',isFounder(me));
       document.getElementById('app').classList.remove('hidden');document.getElementById('authGate').classList.add('hidden');
       buildRail();goTab('home');
     }
   },role);
   if(role==='service'){
     assert.equal(await p.locator('#liId').inputValue(),'testbot');
     assert.equal(await p.locator('#app').isVisible(),false);
     await p.locator('#liPw').fill('fixture-only-current');
     await p.locator('#loginSubmitBtn').click();
     await p.locator('[data-service-tab=sale]').waitFor();
   }
   const access=await p.evaluate(()=>[!!isFounder(me),!!canManageTeamRecords(me),!!isTlHomeUser(me),rosterMembers().some(u=>u.name==='testbot')]);
   const admin=['service','admin'].includes(role);
   assert.deepEqual(access,[admin,admin,role!=='IC',false]);
   async function check(name){
     await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(140);
     const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
     if(overflow>1)console.log(await p.evaluate(()=>[...document.querySelectorAll('.mpanel.active *')].filter(x=>x.getBoundingClientRect().right>innerWidth+1).slice(0,8).map(x=>[x.className,x.offsetWidth,getComputedStyle(x).minWidth])));
     assert(overflow<=1,role+' '+width+' '+name+' overflow '+overflow);
     await p.screenshot({path:out+'/'+role+'-'+width+'-'+name+'.png'});
   }
   await check('home');
   if(admin){
     if(role==='admin')await p.evaluate(()=>goTab('adminhome'));
     await p.locator('[data-pah-action=adminusage]').click();
     await p.waitForSelector('.pau-graph');
     await check('statistics');
     assert.equal(await p.locator('.pau-metrics article strong').first().textContent(),'4명');
     assert.equal(await p.locator('.pau-hours li').count(),24);
     assert(await p.locator('.pau-room-art').evaluate(img=>img.complete&&img.naturalWidth>0));
     const plot=p.locator('[data-usage-daily]');
     await plot.click({position:{x:2,y:65}});
     assert.equal(await p.locator('[data-usage-date]').inputValue(),await p.locator('[data-usage-date] option').first().getAttribute('value'));
     assert(await p.locator('.pau-toolbar button, .pau-readout select').evaluateAll(nodes=>nodes.every(e=>e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().height>=44)));
     assert(!(await p.locator('#adminUsageRoot').textContent()).includes('testbot'));
     await p.locator('[data-usage-expand]').click();
     await p.locator('[data-usage-filter=role]').selectOption('IC');
     await p.locator('[data-usage-filter=feature]').selectOption('sale');
     await p.locator('[data-usage-filter=hour]').selectOption('9');
     await check('filters');
     assert.equal(await p.locator('.pau-metrics article strong').nth(1).textContent(),'7회');
     await p.locator('[data-usage-filter=person]').selectOption('ic');
     await p.locator('[data-usage-filter=day]').selectOption({index:1});
     assert.equal(await p.locator('.pau-metrics article strong').nth(1).textContent(),'1회');
     await p.locator('[data-usage-filter=day]').selectOption('');
     await p.locator('[data-pau-person=ic]').click();
     assert(await p.locator('.pau-visit-table').isVisible());
     await p.locator('[data-usage-expand]').click();
     assert.equal(await p.locator('[data-usage-filter]').count(),0);
     assert.equal(await p.locator('.pau-metrics article strong').first().textContent(),'4명');
     await p.locator('[data-pau-days="1"]').click();
     await p.waitForSelector('.pau-graph');
     assert.equal(await p.locator('.pau-numbers tbody tr').count(),1);
     assert.equal(await p.evaluate(()=>statReads),2);
     await p.locator('[data-usage-back]').click();
     await p.evaluate(()=>{history.replaceState(null,'','?open=adminusage');enterApp();});
     await p.waitForSelector('.pau-graph');
     assert.equal(await p.evaluate(()=>curTab),'adminusage');
     await p.locator('[data-usage-back]').click();
   }else{
     await p.evaluate(()=>goTab('adminusage'));
     assert.equal(await p.evaluate(()=>statReads),0);
     assert.equal(await p.locator('#adminUsageRoot').textContent(),'');
     assert.equal(await p.locator('[data-pah-action=adminusage]').count(),0);
   }
   if(role==='service'){
     await p.locator('[data-pah-action=sale]').first().waitFor();
     const nav=key=>p.locator('[data-service-tab='+key+']');
     await nav('tlhome').click();
     await p.locator('#tlHomeRoot h1').waitFor();
     await nav('adminhome').click();
     await p.locator('[data-pah-action=sale]').first().waitFor();
     await nav('sale').click();
     assert.equal(await p.locator('#aseUser').inputValue(),'');
     assert(!(await p.locator('#aseUser').textContent()).includes('testbot'));
     assert(!await p.locator('#saleDone').isVisible());
     await check('members');
     await p.locator('#serviceMemberList [data-member="가상팀원"]').click();
     const day=await p.evaluate(()=>PresenceWorkspaceCore.add(TODAY,-1));
     if(day.slice(0,7)!==await p.evaluate(()=>TODAY.slice(0,7)))await p.locator('.sale-cal-head button').first().click();
     const selected=p.locator('.sale-cal-days button[aria-label^="'+day+'"]');
     await selected.click();
     assert.equal(await p.locator('#aseDate').inputValue(),day);
     await p.locator('#saleCalendar').scrollIntoViewIfNeeded();
     await check('sale');
     for(const count of [0,4]){
       await p.locator('#serviceResultCount').fill(String(count));
       await p.locator('#saleDone').click();
       const write=await p.evaluate(()=>opsWrites.at(-1));
       assert.equal(write?.v.count,count);assert.equal(write.v.uid,'ic');assert.equal(write.v.updatedBy,'svc');
       assert.equal(write.path,'sales/'+day+'/가상팀원');
       assert((await selected.textContent()).includes(count+'건'));
     }
     await p.locator('#saleNA').click();await p.locator('#saleDone').click();
     assert.equal(await p.evaluate(()=>opsWrites.at(-1).v.na),true);
     await check('result');
     await p.evaluate(()=>goTab('profithub'));
     await p.waitForSelector('#pwProfitPerson');
     assert.equal(await p.locator('#pwProfitScope').inputValue(),'team');
     await check('profit');
     await p.evaluate(()=>{goTab('tlhome');tlhSetView('weekly');});
     await p.waitForSelector('#tlhPendingSection');
     assert(!(await p.locator('#tlhPendingSection').textContent()).includes('testbot'));
     assert(!(await p.locator('#tlHomeRoot h1').textContent()).includes('AOP'));
     await check('weekly');
     await p.evaluate(()=>goTab('tlmanager'));await p.waitForSelector('#rnManagerReport .ptwr');
     await check('recap');
     await p.locator('.rn-team-summary').scrollIntoViewIfNeeded();await check('summary');
     await p.waitForSelector('#rnManagerReport select[aria-label="조회할 팀"]');
     assert((await p.locator('.rn-team-summary').innerText()).includes('3건'));
     const key=await p.evaluate(()=>teamWeeklyRecapEnv().teamOptions.map(o=>o.key));
     for(const t of ['all','presence','youngwave','fuse'])assert(key.includes(t));
     await p.evaluate(()=>{clearServiceWorkspaceAdmin();goTab('adminhome')});
     assert(!await p.locator('[data-pah-action=sale]').first().isVisible());
   }else{
     assert.equal(await p.locator('[data-service-tab]').count(),0);
     await p.evaluate(()=>goTab('sale'));
     assert.equal(await p.locator('#adminSaleEdit').isVisible(),admin);await check('sale');
     if(!admin){await p.evaluate(()=>goTab('adminhome'));assert(!await p.locator('[data-pah-action=sale]').first().isVisible());}
   }
   assert.deepEqual(errors,[]);console.log('PASS',role,width);await p.close();
  }
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});

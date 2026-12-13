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
   await p.addStyleTag({content:'*{animation:none!important;transition:none!important}#authGate,#presenceGameLoader,#presenceEntryLobby,#presenceChristmasIntro,#ffAskModal{display:none!important}'});
   p.on('pageerror',err=>errors.push(err.message));
   const access=await p.evaluate(role=>{
     const user=(uid,name,role)=>({uid,name,id:uid,status:'active',role});
     const svc={...user('svc','testbot','AOP'),id:'testbot',loginKey:'testbot',serviceAccount:true,excludeFromRoster:true};
     const roster={svc,ic:user('ic','가상팀원','IC'),admin:user('admin','임재영','AOP'),umqn54ujf:user('umqn54ujf','고윤경','TL'),umqna7jpj:user('umqna7jpj','윤채영','TL')};
     me={service:svc,IC:roster.ic,TL:roster.umqn54ujf,admin:roster.admin}[role];
     window.__adminOff=role!=='admin';window.__previewRole=null;
     if(role==='service'){setServiceWorkspaceAdminGrant('svc',{loginKey:'testbot',enabled:true});activateServiceMode(me);}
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
     document.body.classList.add('app-on','presence-workspace-v2');document.body.classList.toggle('can-mod',isFounder(me));
     document.getElementById('app').classList.remove('hidden');document.getElementById('authGate').classList.add('hidden');
     buildRail();goTab(role==='service'?'adminhome':'home');
     return [!!isFounder(me),!!canManageTeamRecords(me),!!isTlHomeUser(me),rosterMembers().some(u=>u.name==='testbot')];
   },role);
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
   if(role==='service'){
     await p.locator('[data-pah-action=sale]').first().click();
     assert.equal(await p.locator('#aseUser').inputValue(),'');
     assert(!(await p.locator('#aseUser').textContent()).includes('testbot'));
     assert(!await p.locator('#saleDone').isVisible());
     await p.locator('#aseUser').selectOption('가상팀원');
     await check('sale');
     for(const count of [0,4]){
       await p.locator('#aseCount').fill(String(count));
       await p.locator('#adminSaleEdit button[onclick="aseSave()"]').click();
       const write=await p.evaluate(()=>opsWrites.at(-1));
       assert.equal(write?.v.count,count);assert.equal(write.v.uid,'ic');assert.equal(write.v.updatedBy,'svc');
     }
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
     await p.evaluate(()=>goTab('sale'));
     assert.equal(await p.locator('#adminSaleEdit').isVisible(),admin);await check('sale');
     if(!admin){await p.evaluate(()=>goTab('adminhome'));assert(!await p.locator('[data-pah-action=sale]').first().isVisible());}
   }
   assert.deepEqual(errors,[]);console.log('PASS',role,width);await p.close();
  }
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});

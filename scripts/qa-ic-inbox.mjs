import {chromium} from 'playwright';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const dir=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const target=process.env.QA_OUT||'/tmp/presence-ic-review';
const live=process.env.QA_LIVE==='1',origin=live?'https://presence.co.kr':'http://workbook.localhost';
fs.mkdirSync(target,{recursive:true});
const browser=await chromium.launch({headless:true,...(process.env.QA_CHROME?{executablePath:process.env.QA_CHROME}:{channel:'chrome'})});
try{
for(const w of (process.env.QA_WIDTHS||'390,1024,1440').split(',').map(Number)){
 for(const role of (process.env.QA_ROLES||'fuse,youngwave,IC,LR,admin,service,denied').split(',')){
 const member=role==='fuse'||role==='youngwave',p=await browser.newPage({viewport:{width:w,height:w===390?844:w===1024?768:900},reducedMotion:'reduce'}),errors=[];
 p.setDefaultTimeout(6500);
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>{
   const {origin:base,pathname}=new URL(r.request().url());
   if(base!==origin||r.request().method()!=='GET')return r.abort();
   if(live)return r.continue();
   const path=resolve(dir,'.'+pathname);
   if(!path.startsWith(dir+'/')||!fs.existsSync(path))return r.abort();
   return r.fulfill({path});
 });
 await p.goto(origin+'/index.html?icQA='+Date.now(),{waitUntil:'domcontentloaded'});
 await p.addStyleTag({content:'*,*::after,*::before{animation:none!important;transition:none!important}'});
 await p.evaluate(role=>{
   const t=role==='youngwave'?'youngwave':'fuse';
   const leader=t==='fuse'?'umqn54ujf':'umqna7jpj';
   const uid=role==='admin'?'admin':role==='service'?'botQA':['fuse','youngwave','denied'].includes(role)?leader:'other';
   const actor={uid,role:role==='IC'||role==='LR'?role:role==='admin'?'OP':'TL',name:role==='admin'?FOUNDER.name:'담당리더',status:'active',surveys:{IC:{answers:{firstField:'2026-01-01'}}}};
   if(role==='service'){actor.serviceAccount=true;actor.loginKey='testbot';actor.excludeFromRoster=true;setServiceWorkspaceAdminGrant(uid,{enabled:true,loginKey:'testbot'});}
   const grant={teamKey:t,active:true,capabilities:{surveys:role!=='denied',recap:true}};
   const make=(uid,name,t,vision)=>({uid,name,status:'active',role:'IC',surveys:{IC:{t,answers:{firstField:'2026-12-07',vision,strength:'서로의 이야기를 귀 기울여 들어요.',weak:'발표하기 전에 조금 긴장하는 편입니다.',gain:['커뮤니케이션 스킬','팀 빌딩'],phone:'SECRET_PHONE',email:'SECRET_EMAIL',birth6:'SECRET_BIRTH'}},LR:{t,answers:{vision:'PRIVATE_LR'}}}});
   const a=make('newA','김신입',1796107200000,'새로운 사람에게 먼저 이야기하고 싶어요.'),b=make('newB','이신입',1797057600000,'다양한 팀원과 함께 성장하고 싶어요.');
   const other=make('otherTeam','타팀사람',1799999999000,'PRIVATE_FOREIGN');
   const roster={ [uid]:actor,newA:a,newB:b };
   const paths={['users/'+uid]:actor,['tlWorkspaceGrants/'+uid]:grant,['tlWorkspaceMembers/'+t]:roster,
     ['recapStudioTeams/'+t]:{roster:{}},['recapStudioTeams/'+t+'/roster']:{},['recapStudioAccess/viewers/'+uid]:{uid,scope:'team',teamKey:t,active:true}};
   window.__cbPw0001=1;me=actor;state.users={...roster,otherTeam:other};
   state.dossier={[a.name]:{upline:actor.name},[b.name]:{upline:a.name}};
   state.memberInfo={};state.removedMembers=[];
   window.__adminOff=false;window.__previewRole='';window.__firebaseReady=true;window.__presenceEntryPass=true;
   const watchers=new Map();window.qaSurvey={grant,uid,roster,t,make,paths,emit(k,v){paths[k]=v;for(const fn of watchers.get(k)||[])fn(v);}};
   DB.get=async k=>structuredClone(paths[k]??null);
   DB.on=(k,cb,onError)=>{
     const set=watchers.get(k)||new Set();watchers.set(k,set);set.add(cb);
     if(k in paths)setTimeout(()=>{if(!set.has(cb))return;
       if(window.qaSurvey.fail&&k.startsWith('tlWorkspaceMembers/'))onError?.(new Error('qa'));
       else cb(structuredClone(paths[k]));
     },k.startsWith('tlWorkspaceMembers/')?120:8);
     return ()=>set.delete(cb);
   };
   DB.tx=DB.set=DB.update=DB.remove=DB.push=async()=>null;
   enterApp();goTab('home');window.__presenceWorkspaceBaseReady={sales:true,users:true,dossier:true};
 },role);
 await p.waitForTimeout(480);
 const shot=tag=>p.screenshot({path:resolve(target,[role,w,tag].join('-')+'.png')});
 const verify=async sel=>{
    const failures=await p.evaluate(selector=>{
      const root=document.querySelector(selector),issues=[];
      if(!root)return ['missing '+selector];
      if(root.scrollWidth>root.clientWidth+2)issues.push('horizontal overflow');
      if(document.documentElement.scrollWidth>innerWidth+1)issues.push('document width');
      const set=root.querySelectorAll('button');
      for(const el of set){
        if(!el.offsetWidth)continue;
        const r=el.getBoundingClientRect();
        if(r.width<43.99||r.height<43.99||r.left<0||r.right>innerWidth+1||el.scrollWidth>el.clientWidth+2)issues.push([el.className,r.x,r.y,r.width,r.height,el.scrollWidth,el.clientWidth]);
      }
      return issues;
    },sel);
    assert.deepEqual(failures,[],[role,w,sel,JSON.stringify(failures)].join(' '));
 };
 const root=p.locator('#icSurveyReader');
 for(const tab of ['home','today']){
   if(tab==='today'){await p.evaluate(()=>goTab('today'));await p.waitForTimeout(220);}
   const host=tab==='home'?'#rnTasks':'#todaySec';
   if(await p.locator('#ffAskModal.on').count())await p.evaluate(()=>ffLater());
   const btn=p.locator(host+' [data-value="ic-survey"]');
   assert.equal(await btn.count(),Number(member),role+' '+tab);
   await shot(tab);
   await verify('#app header.top .bar');
   if(w===390)await verify('#botbar');
   if(!member){
     await p.evaluate(()=>window.PresenceICInbox.open());assert.equal(await root.count(),0);continue;
   }
   await verify(host);
   await btn.click();await root.waitFor({state:'visible'});
   if(tab==='home')await shot('loading');
   await root.locator('.ic-person').first().waitFor();
   assert.equal(await root.locator('.ic-person').count(),2);
   assert.match(await root.locator('.ic-person').first().innerText(),/이신입/);
   await verify('#icSurveyReader');await shot(tab+'-list');
   if(w===390)await root.locator('.ic-person').first().click();
   await root.locator('h3').waitFor();
   assert.match(await root.innerText(),/다양한 팀원/);
   assert.doesNotMatch(await root.innerText(),/SECRET|PRIVATE|타팀사람/);
   assert.equal(await root.locator('input,textarea,form,a,select,[contenteditable]').count(),0);
   await verify('#icSurveyReader');await shot(tab+'-answers');
   if(tab==='today'){await p.keyboard.press('Escape');await root.waitFor({state:'detached'});continue;}
   if(w===390)await root.locator('.ic-back').click();
   await p.evaluate(()=>{
     const {roster,t,make,emit}=qaSurvey;
     roster.newC=state.users.newC=make('newC','박신입',1797957600000,'<script>alert(1)</script> '+('테스트'.repeat(1260)));
     state.dossier[roster.newC.name]={upline:me.name};
     emit('tlWorkspaceMembers/'+t,roster);
   });
   assert.equal(await root.locator('.ic-person').count(),3);
   await root.locator('.ic-person').first().click();
   await verify('#icSurveyReader');assert.equal(await root.locator('script').count(),0);await shot('long');
   assert.equal(await root.locator('h3').innerText(),'박신입');
   await p.evaluate(()=>{delete qaSurvey.roster.newC;qaSurvey.emit('tlWorkspaceMembers/'+qaSurvey.t,qaSurvey.roster);});
   assert.doesNotMatch(await root.innerText(),/박신입/);
   await p.evaluate(()=>{state.dossier['이신입'].upline='다른팀';PresenceICInbox.refresh();});
   assert.doesNotMatch(await root.innerText(),/이신입/);
   await p.evaluate(()=>{state.dossier['이신입'].upline='김신입';state.users.newB.surveys.IC.answers.vision='지금 막 제출한 답변';PresenceICInbox.refresh();});
   assert.equal(await root.locator('.ic-person').count(),2);
   await root.locator('.ic-person').first().click();
   assert.match(await root.innerText(),/지금 막 제출한 답변/);
   await p.evaluate(()=>{state.users.newB.surveys.IC.answers.vision='다양한 팀원과 함께 성장하고 싶어요.';qaSurvey.emit('tlWorkspaceMembers/'+qaSurvey.t,{[qaSurvey.uid]:me});});
   assert.match(await root.innerText(),/아직/);await shot('empty');
   await p.keyboard.press('Escape');await root.waitFor({state:'detached'});
   await p.evaluate(()=>{qaSurvey.paths['tlWorkspaceMembers/'+qaSurvey.t]=qaSurvey.roster;qaSurvey.fail=true;});
   await btn.click();await root.locator('.ic-retry').waitFor();await shot('error');
   await p.evaluate(()=>{qaSurvey.fail=false;});await root.locator('.ic-retry').click();await root.locator('.ic-person').first().waitFor();
   await p.evaluate(()=>qaSurvey.emit('tlWorkspaceGrants/'+qaSurvey.uid,{...qaSurvey.grant,active:false}));
   await root.waitFor({state:'detached'});
   await p.evaluate(()=>qaSurvey.emit('tlWorkspaceGrants/'+qaSurvey.uid,qaSurvey.grant));
   await p.waitForTimeout(200);
 }
 assert.deepEqual(errors,[]);await p.close();console.log('PASS',role,w);
 }
}
}finally{await browser.close()}

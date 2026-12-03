import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const source=await fs.readFile(process.env.PRESENCE_RETIREMENT_SOURCE||path.join(root,'index.html'),'utf8');
function fn(name){const re=new RegExp('(?:async )?function '+name+'\\([^]*?\\n}');const s=source.match(re)?.[0];if(!s)throw Error(name+' missing');return s;}
const retire=fn('retireMember');
assert(!/DB\.(?:set|remove)\(|managerAccess|callbackProfiles|callbacksheets|rejectnotes|cbjournal|assistantMemberNotes/.test(retire),'retirement must not purge records or change permissions');
const clone=v=>JSON.parse(JSON.stringify(v));
function fixture(role='admin',fail=''){
 const state={memberInfo:{'합성 팀원':{join:'2026-11-26',left:null,note:'keep'}},users:{target:{uid:'target',name:'합성 팀원',role:'IC',status:'active'}},removedMembers:['기존 퇴사자'],extraMembers:['합성 팀원'],managers:['합성 팀원'],callbackProfiles:{target:{saved:1}},callbacksheets:{target:{saved:2}},rejectnotes:{target:{saved:3}},cbjournal:{target:{saved:4}},assistantMemberNotes:{'합성 팀원':{saved:5}},sales:{old:{count:7}},weeklyProfitRecaps:{old:{income:123}},managerAccess:{target:true}};
 const messages=[],writes=[],db=clone(state);const apply=(p,v)=>{let at=db;const a=p.split('/');for(const k of a.slice(0,-1))at=at[k]||(at[k]={});at[a.at(-1)]=clone(v);};
 const c={state,me:{uid:role,name:'합성 관리자',status:'active'},FOUNDER:{uid:'admin'},TODAY:'2026-12-03',LIVE:true,Date,Number,Object,String,console:{warn(){}},confirm:()=>true,toast:m=>messages.push(m),isFounder:u=>u?.uid==='admin',nk:n=>n.trim().replace(/[.#$\/\[\]]/g,'_'),miInfo:n=>state.memberInfo[n]||{},renderMemberAdmin(){},document:{getElementById:()=>null},DB:{async update(p,patch){assert.equal(p,'');writes.push(patch);if(fail==='update')throw Error('offline');for(const[k,v]of Object.entries(patch))apply(k,v);},async tx(p,f,options){assert.equal(p,'removedMembers');assert.equal(options.applyLocally,false);if(fail==='tx')throw Error('offline');const a=f(['기존 퇴사자','另一 합성 퇴사자']);const b=f(a);assert.equal(b.filter(n=>n==='합성 팀원').length,1);db.removedMembers=b;return {committed:true,snapshot:b};}}};c.window=c;vm.createContext(c);vm.runInContext(retire,c);return {c,state,db,writes,messages};
}
for(const role of ['IC','TL']){const f=fixture(role);assert.equal(await f.c.retireMember('합성 팀원','2026-12-02'),false);assert.equal(f.writes.length,0);assert.equal(f.db.users.target.status,'active');}
for(const date of ['','2026-12-04','2026-11-25','2026-11-31','12/02/2026']){const f=fixture();assert.equal(await f.c.retireMember('합성 팀원',date),false);assert.equal(f.writes.length,0);}
const f=fixture(),before=clone(f.db);assert.equal(await f.c.retireMember('합성 팀원','2026-12-02'),true);assert.equal(f.db.memberInfo['합성 팀원'].left,'2026-12-02');assert.equal(f.db.memberInfo['합성 팀원'].join,'2026-11-26');assert.equal(f.db.users.target.status,'retired');assert.deepEqual(f.db.removedMembers,['기존 퇴사자','另一 합성 퇴사자','합성 팀원']);
for(const key of ['callbackProfiles','callbacksheets','rejectnotes','cbjournal','assistantMemberNotes','sales','weeklyProfitRecaps','managerAccess','managers','extraMembers'])assert.deepEqual(f.db[key],before[key],key+' must be preserved');
assert.equal(Object.values(f.db.memberLifecycleLog)[0].recordsPreserved,true);
const cancelled=fixture();cancelled.c.confirm=()=>false;assert.equal(await cancelled.c.retireMember('합성 팀원','2026-12-02'),false);assert.equal(cancelled.writes.length,0);
const failure=fixture('admin','update');assert.equal(await failure.c.retireMember('합성 팀원','2026-12-02'),false);assert.equal(failure.state.users.target.status,'active');assert.equal(failure.c.__memberRetirementBusy,false);assert(!failure.messages.some(s=>s.includes('보존했어요')));
console.log('PASS: dated status, join/history/permissions preserved, concurrent removed list, retry deduplication, invalid/future/pre-start/blank dates, role denial, cancellation and save failure');

if(process.argv.includes('--ui')){
 const {chromium}=await import('/Users/jaeyoung5178/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
 const out=process.env.PRESENCE_QA_OUT||'/private/tmp/presence-retirement-qa-20261203';await fs.mkdir(out,{recursive:true});
 const styles=[...source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map(m=>m[1]).join('\n');
 const markup='<div class="mb-modal" id="memberModal"><div class="mb-box"><div class="mb-hd" id="mbHead"></div><div class="mb-scroll" id="mbBody"></div><div class="mb-foot" id="mbFoot"></div></div></div>';
 const setup=`window.me={uid:'admin',name:'합성 관리자',status:'active'};window.mbName='합성 팀원';window.TODAY='2026-12-03';window.state={users:{target:{uid:'target',name:'합성 팀원',id:'synthetic',role:'IC',status:'active'}},memberInfo:{}};window.FOUNDER={uid:'admin',id:'synthetic'};window.ROLES=['IC','LR','TL','AOP'];window.ROLE_LABEL={IC:'IC'};window.toast=function(){};window.isFounder=u=>u&&u.uid==='admin';window.esc=s=>String(s||'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');window.userByName=()=>state.users.target;window.dossierOf=()=>({});window.roleOf=()=>'IC';window.mbTenure=()=>({join:'2026-11-26',days:8});window.avColor=()=>'#ccd7ab';window.avInner=()=>'합';window.badgesFor=()=>[];window.growthChartSVG=()=>'';window.curMonthKey=()=>'2026-12';window.prevMonthKey=()=>'2026-11';window.mbMonth=()=>({sales:0,days:0,avg:0});window.mbRecent=()=>[];window.recruitMonth=()=>'2026-12';window.mbSubteam=()=>[];window.mbLogSection=()=>'';window.mbOneSection=()=>'';window.mbTagsHTML=()=>'';window.mbCanCoach=()=>isFounder(me);window.memberRosterNames=()=>['합성 팀원'];window.isManager=()=>false;window.isSectorLeader=()=>false;window.reqSurvey=()=>null;`;
 const open=source.match(/function openMember\(name\)[^]*?(?=\nfunction closeMember)/)?.[0];
 const browser=await chromium.launch({headless:true,executablePath:'/Applications/Whale.app/Contents/MacOS/Whale',args:['--no-sandbox'],timeout:30000});const report=[];
 try{for(const role of ['IC','TL','admin'])for(const [width,height]of[[390,844],[1024,768],[1440,900]]){
 const page=await browser.newPage({viewport:{width,height}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',r=>r.abort());await page.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><style>'+styles+'</style>'+markup);await page.addScriptTag({content:setup+fn('renderMember')+open});await page.evaluate(role=>{me.uid=role;openMember('합성 팀원');},role);
 if(role==='admin'){
  await page.locator('#mbRetireDate').scrollIntoViewIfNeeded();await page.locator('#mbRetireDate').fill('2026-12-02');assert.equal(await page.locator('#mbRetireDate').inputValue(),'2026-12-02');assert.equal(await page.locator('#mbRetireDate').getAttribute('max'),'2026-12-03');
  const geo=await page.evaluate(()=>{const i=document.getElementById('mbRetireDate'),b=document.querySelector('[onclick="mbRetire()"]'),ir=i.getBoundingClientRect(),br=b.getBoundingClientRect(),body=document.getElementById('mbBody').getBoundingClientRect();return {overflow:document.documentElement.scrollWidth>innerWidth+1,input:ir.toJSON(),button:br.toJSON(),body:body.toJSON(),font:parseFloat(getComputedStyle(i).fontSize)};});
  assert(!geo.overflow);assert(geo.input.height>=44&&geo.button.height>=44&&geo.font>=16);assert(geo.input.left>=0&&geo.input.right<=width&&geo.button.right<=width);assert(geo.button.top-geo.input.bottom>=8);assert(geo.button.bottom<=geo.body.bottom+1);
  await page.screenshot({path:path.join(out,`retirement-admin-${width}.png`)});
 }else{assert.equal(await page.locator('#mbRetireDate').count(),0);assert.equal(await page.locator('[onclick="mbRetire() "]').count(),0);assert.equal(await page.locator('#memberModal').isVisible(),false);}
 assert.deepEqual(errors,[]);report.push({role,width,height,pass:true});await page.close();
 }}finally{await browser.close();}await fs.writeFile(path.join(out,'responsive-role-results.json'),JSON.stringify(report,null,2));console.log('PASS: responsive controls and role isolation',report.length,out);
}

'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const code=html.slice(html.indexOf('function prcPendingRecapReady()'),html.indexOf('function prcPendingRecapHTML('));
const month='2026-12',pays=['2026-12-04','2026-12-11','2026-12-18','2026-12-25'];
const person=(uid,extra)=>({uid,name:uid,status:'active',...extra});
const users=Object.fromEntries(['own','other','partial','zero','new','late','departed','excluded','noWork','inactive','bot','test'].map(uid=>[uid,person(uid)]));
users.inactive.status='inactive';users.bot.serviceAccount=true;users.test.test=true;
const sales=Object.keys(users).filter(uid=>uid!=='noWork').map(uid=>({uid,name:uid,date:uid==='late'?'2026-12-21':uid==='new'?'2026-12-14':'2026-11-24',checked:true}));
const weekly={[pays[0]]:{zero:{netPayment:0},partial:{netPayment:100}}};
const owner=person('admin',{admin:true}),service=person('service',{admin:true}),tl=person('TL',{team:'fuse'});
const g={me:owner,LIVE:true,TODAY:'2026-12-30',prcPendingRecapReadyUid:'admin',
 window:{__presenceWorkspaceBaseReady:{users:true,sales:true}},
 state:{users,sales,recapStudioCanonicalReady:true,recapStudioTeam:{}},
 prcValidMonth:m=>m===month,prcPayDates:()=>pays,prcWeekInfo:p=>({ed:['2026-11-29','2026-12-06','2026-12-13','2026-12-20'][pays.indexOf(p)]}),
 prcCanReadRecapMaterials:u=>!!u&&!!(u.admin||u.team)&&!g.window.__previewRole,isWorkspaceAdmin:u=>!!u.admin,
 recapStudioScopedTeam:u=>u.team,saleEntryCountsAsWork:e=>e.checked,prcReadableWeekly:()=>weekly,
 isRosterExcludedAccount:u=>u.serviceAccount,memberRosterIsTest:u=>u.test,isDeparted:n=>n==='departed',
 miInfo:()=>({}),salesFirstFieldDate:()=>'',prcMemberEligibleForRecap:u=>u.uid!=='excluded'};
vm.runInNewContext(code,g);
const read=s=>JSON.parse(JSON.stringify(g.prcPendingRecapMembers(month,s)));
for(const admin of [owner,service]){
 g.me=admin;g.prcPendingRecapReadyUid=admin.uid;assert(g.prcPendingRecapReady());
 const x=read();assert.deepEqual(x.pending.map(r=>r.name).sort(),['new','other','own']);
 assert.deepEqual(x.pending.find(r=>r.name==='new').weeks,[4]);assert.equal(x.eligible,5);
}
g.me=tl;assert(!g.prcPendingRecapReady());g.prcPendingRecapReadyUid=tl.uid;assert(g.prcPendingRecapReady());
const s={actorUid:tl.uid,from:month,to:month,teamKey:'fuse',sync(){},people:['own','zero','other'].map(k=>({...users[k],teamPays:Object.fromEntries(pays.map((p,i)=>[p,k==='other'||k==='own'&&i===0?'youngwave':'fuse']))}))};
assert.equal(read(),null);assert.equal(read({...s,teamKey:'youngwave'}),null);assert.equal(read({...s,actorUid:'other'}),null);
assert.equal(read({...s,sync(){throw Error('revoked');}}),null);
assert.deepEqual(read(s).pending,[{name:'own',weeks:[2,3,4]}]);
weekly[pays[0]].own={netPayment:0};assert.equal(read(s).pending.length,1);
weekly[pays[1]]={own:{netPayment:0}};assert.equal(read(s).pending.length,0);
g.window.__previewRole='TL';assert.equal(read(s),null);g.window.__previewRole='';
g.window.__presenceWorkspaceBaseReady.sales=false;assert(!g.prcPendingRecapReady());
g.me=person('IC');assert.equal(read(s),null);
console.log('PASS home pending: owner + authorized service, fresh TL scope, transfer weeks, zero + partial saves, first field, inactive/test exclusion, revocation and IC denial');

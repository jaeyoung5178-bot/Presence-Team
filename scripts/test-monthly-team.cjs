const assert=require('node:assert/strict');
global.window={};
require('../assets/presence-monthly-team.js');
const {project}=window.PresenceMonthlyTeam;
const month='2027-01',pays=['2027-01-01','2027-01-08','2027-01-15','2027-01-22','2027-01-29'];
const teamPays=Object.fromEntries(pays.map(p=>[p,'fuse']));
const person={uid:'one',name:'담당',teamPays,intervals:[{activeFrom:'2026-01-01'}]};
const session={teamKey:'fuse',label:'FUSE',actorUid:'one',people:[person],from:month,to:month};
const data={pays,rows:[]};
const item={kind:'PR',name:'신규',date:'2027-01-03',leader:person.name};
const snapshot={month,recruiting:{rows:[{id:'one',booked:3,showup:2},{id:'foreign',booked:500,showup:400}]},
 sourceNotes:{trainingStarters:{month,rows:[item,item,{...item,name:'다른팀',leader:'타인'},{...item,kind:'OR',name:'제외'},{...item,name:'전월',date:'2026-12-28'}]}}};
const m=project(session,data,snapshot);
assert.deepEqual(m.recruits,[{name:'담당',booked:3,show:2,pr:1,field:0,stay:0}]);
assert.equal(m.starters.length,1);
assert.deepEqual(m.starters[0],['신규','담당','01-03','—','—']);
const resolved=structuredClone(snapshot);
resolved.sourceNotes.trainingStarters.rows=[{...item,retained:false},{...item,name:'잔류자',retained:true},
  {...item,name:'외부',leader:'타인',retained:false}];
assert.deepEqual(project(session,data,resolved).starters,[
 ['신규','담당','01-03','—','퇴사'],['잔류자','담당','01-03','—','재직']]);
assert.throws(()=>project(session,data,null),/실적/);
assert.throws(()=>project(session,{...data,rows:[{uid:'foreign'}]},snapshot),/배정/);
assert.throws(()=>project(session,data,{...snapshot,month:'2026-12'}),/실적/);
assert.throws(()=>project({...session,people:[{...person,teamPays:{...teamPays,[pays[0]]:'youngwave'}}]},data,snapshot),/실적/);
console.log('PASS monthly scope, transfers, five Fridays, PR only, duplicates and empty month');
const {loadRecruiting,interviewSummary}=window.PresenceMonthlyTeam;
const asOf='2027-01-23';
const record={uid:'one',month,day:'2027-01-11',team:'fuse',booked:11,show:5,pr:10,starter:99};
const records={1:record,4:{...record,day:'2027-01-14',booked:8,show:2},
  7:{...record,uid:'unknown'},11:{...record,team:'youngwave'},
  20:{...record,month:'2026-12',day:'2026-12-22'},23:{...record,day:'2027-01-28'}};
const base={...session,sync:()=>{}};
const summary=interviewSummary(base,data,records,asOf);
assert.deepEqual(summary.rows,[{uid:'one',name:'담당',booked:19,show:7}]);
assert.deepEqual(summary.days['2027-01-14'],{booked:8,show:2});
assert.equal(Object.keys(summary.days).length,2);
assert.deepEqual(project(base,data,null,summary).recruits,[{name:'담당',booked:19,show:7,pr:null,stay:null,field:null}]);
assert.throws(()=>project(base,data,{month,recruiting:{rows:[{id:'one',starter:10,starters:10}]}}),/실적/);
assert.throws(()=>interviewSummary(base,data,[{...record,show:90}],asOf),/인터뷰로그/);
assert.throws(()=>project(base,data,null,{...summary,teamKey:'youngwave'}),/실적/);
assert.throws(()=>project(base,data,null,{...summary,month:'2026-12'}),/실적/);
const moved={...base,people:[{...person,teamPays:{[pays[2]]:'fuse'},intervals:[{activeFrom:'2027-01-12',activeTo:'2027-01-16'}]}]};
const partial=interviewSummary(moved,data,records,asOf);
assert.equal(project(moved,data,null,partial).recruits[0].booked,8);
(async()=>{
 const fail=async()=>{throw Error('wrong source')};
 const live=await loadRecruiting(base,data,asOf,fail,async()=>records);
 assert.deepEqual(live,{report:null,summary});
 await assert.rejects(loadRecruiting(base,data,asOf,fail,fail),/wrong source/);
 const oldMonth='2026-12',oldPay='2026-12-04';
 const old={...base,from:oldMonth,to:oldMonth,people:[{...person,teamPays:{[oldPay]:'fuse'}}]};
 const oldData={...data,pays:[oldPay]},report={...snapshot,month:oldMonth};
 assert.deepEqual(await loadRecruiting(old,oldData,asOf,async()=>report,fail),{report,summary:null});
 const archived={...report,recruiting:{rows:[{uid:'one',booked:22,showup:14}]}};
 const member={...old.people[0],uid:'two',name:'동료',role:'LR',upline:'담당'};
 const group={...old,people:[...old.people,member,
   {...member,uid:'left',name:'퇴사',intervals:[{activeTo:'2026-12-20'}]},
   {...member,uid:'transfer',name:'다른팀',teamPays:{[oldPay]:'youngwave'}},
   {...member,uid:'later',name:'다음달',intervals:[{activeFrom:'2027-01-01'}]}]};
 const closed=project(group,oldData,archived,null,'2027-01-01');
 assert.equal(closed.through,'2026-12-31');
 assert.deepEqual(closed.tree.map(p=>p.name),['담당','동료']);
 assert.equal(closed.tree[1].upper,'담당');
 assert.equal(closed.tree[1].sales,null);
 assert.equal(closed.rows.length,0);
 assert.deepEqual(closed.recruits.map(r=>[r.name,r.booked,r.show]),[['담당',22,14]]);
 assert.equal(project(group,oldData,archived,null,'2026-12-19').through,'2026-12-19');
 assert.deepEqual(project(group,oldData,archived,null,'2026-12-19').tree.map(p=>p.name),['담당','동료','퇴사']);
 const chart={...archived,treeRoles:{two:'TL',transfer:'AOP',left:'LR'}};
 assert.equal(project(group,oldData,chart,null,'2027-01-01').tree[1].role,'TL');
 assert.equal(project(group,oldData,chart,null,'2026-12-19').tree[1].role,'LR');
 assert.equal(member.role,'LR');
 assert.deepEqual(project(group,oldData,chart,null,'2027-01-01').tree.map(p=>p.name),['담당','동료']);
 const fallback=await loadRecruiting(old,oldData,asOf,async()=>null,async()=>[{...record,month:oldMonth,day:'2026-12-08'}]);
 assert.equal(fallback.summary.rows[0].show,5);
 console.log('PASS monthly logs, archived precedence, no PR proxy, no future dates, no other teams, transfer boundaries');
})().catch(e=>{console.error(e);process.exitCode=1});

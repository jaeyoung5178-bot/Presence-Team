const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
assert.match(html,/name==='calling'\)name='recruitdaily'/);
assert.doesNotMatch(html,/id="(?:pdrBody|recruitBody|m-calling|recruitModal)"|DB.on\('recruitingDeskBookings\/admin'|function renderCalling\(/);
for(const id of ['interviewBoard','ivMonth','ivWeek'])assert.equal(html.split('id="'+id+'"').length-1,1);
assert.match(html,/slides\(pptx,\{from,to,allowed:session.people.map/);
for(const [,attr,body] of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi))if(!attr.includes('src=')&&!attr.includes('json'))new vm.Script(body);
require('../assets/interview-board.js');
const data={success:1,months:['2026-12'],staff:{a:'A',b:'B'},days:[{month:'2026-12',day:'2026-12-02',uid:'b',booked:1,show:1,or:0,pr:1}]};
const scope={from:'2026-12',to:'2026-12',allowed:['a']};
assert.equal(InterviewBoard.report(data,scope).total.booked,0);
assert.equal(InterviewBoard.report(data,{...scope,uid:'b'}),null);
assert.equal(InterviewBoard.report(data,{...scope,allowed:[]}),null);
console.log('PASS interview routing, syntax, decommissioned raw reads, scoped recaps');
const {restrict}=require('./interview-admin-rules.cjs');
const fixture={rules:{'.read':false,'.write':false,serviceAdminAccess:{$uid:{'.write':false}},users:{},privateAuth:{byId:{}},authSessions:{},other:{'.read':false}}};
const patched=restrict(fixture);
assert.deepEqual(restrict(patched),patched);
assert.equal(patched.rules.other,fixture.rules.other);
assert.equal(fixture.rules.interviewActivity,undefined);
assert.throws(()=>restrict({rules:{...fixture.rules,'.read':'auth != null'}}));
assert.throws(()=>restrict({rules:{...fixture.rules,'$root':{'.read':true}}}));
assert.throws(()=>restrict({rules:{...fixture.rules,serviceAdminAccess:null}}));
assert.throws(()=>restrict({rules:{...fixture.rules,interviewActivity:{external:{'.read':true}}}}));
assert.throws(()=>restrict({rules:{...fixture.rules,interviewActivity:{audit:{'.validate':true}}}}));
assert.equal(patched.rules.interviewActivity['.read'],false);
assert.equal(patched.rules.interviewActivity['.write'],false);
assert.deepEqual(patched.rules.interviewAliases,{'.read':false,'.write':false});
for(const name of ['summary','schedule','audit']){
 const node=patched.rules.interviewActivity[name];assert.equal(node['.write'],false);
 for(const key of ["== 'testbot'",'serviceAccount','serviceAdminAccess','expiresAt','revokedAt','authSessions','privateAuth'])assert.ok(node['.read'].includes(key));
}
console.log('PASS isolated, idempotent RTDB patch and ancestor-grant checks');
const v2={...data,features:{starter:false},sourceSchema:2,days:['alba','carrot','heaven','local','local','unknown'].map((channel,i)=>({...data.days[0],channel,team:'presence',direction:i===5?'unknown':i%2?'IN':'OUT',starter:4}))};
const all={from:'2026-12',to:'2026-12',allowed:['b']};
for(const scope of [all,{...all,from:'2026-11-30',to:'2026-12-06',weekly:true}]){
 const report=InterviewBoard.report(v2,scope);
 assert.equal(report.total.booked,6);
 for(const key of ['teams','channels','directions','rows','breakdown'])assert.equal(report[key].reduce((n,r)=>n+r.booked,0),6);
 assert.equal(report.total.starter,undefined);
 for(const direction of ['IN','OUT'])assert.equal(InterviewBoard.report(v2,{...scope,team:'presence',uid:'b',channel:'local',direction}).total.booked,1);
 assert.equal(InterviewBoard.report(v2,{...scope,channel:'alba',direction:'IN'}).total.booked,0);
}
const ui=fs.readFileSync(require.resolve('../assets/interview-board.js'),'utf8');
assert.doesNotMatch(ui,/스타터|interviewStarters|data-mark/);
for(const id of ['alba','carrot','heaven','local','unknown'])assert(fs.existsSync(require('node:path').join(__dirname,'../assets/interview-'+id+'.svg')));
console.log('PASS 4 channels, unknown, IN/OUT, day and month scopes, hidden starter and badge files');

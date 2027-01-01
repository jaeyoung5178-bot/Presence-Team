'use strict';
const assert=require('node:assert/strict');
const {select}=require('../assets/presence-ic-inbox.js');
const member=(name,role='IC')=>({name,status:'active',role});
const users={leader:member('담당자','TL'),a:member('신입'),b:member('선배','LR'),c:member('이동'),d:member('미제출'),e:member('탈퇴'),f:member('운영용'),g:member('초깃값'),h:member('다른팀')};
const roster=structuredClone(users);
delete roster.h;
for(const [uid,u] of Object.entries(users)){
  u.uid=uid;
  u.surveys={IC:{t:uid==='a'?2:1,answers:{vision:'목표',gain:['팀워크','우정'],birth6:'PRIVATE',email:'PRIVATE',phone:'PRIVATE'}},LR:{answers:{strength:'PRIVATE'}}};
}
users.c.name='변경';users.d.surveys.IC.answers={firstField:'2026-12-01'};
users.e.status='inactive';users.f.serviceAccount=true;users.g.surveys.IC._seed=true;
const rows=select(roster,users,'leader');
assert.deepEqual(rows.map(a=>a.uid),['a','b']);
assert.equal(rows[0].answers[1].value,'팀워크 · 우정');
assert.doesNotMatch(JSON.stringify(rows),/PRIVATE|phone|birth|email/);
assert.deepEqual(select(roster,users,'leader',u=>u.uid==='b').map(a=>a.uid),['a']);
roster.leader.role='LR';assert.deepEqual(select(roster,users,'leader'),[]);
console.log('PASS IC submissions, original answers only, active team, private fields and stub exclusions');

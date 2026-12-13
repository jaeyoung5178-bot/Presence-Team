import '../assets/org-review.js';
import test from 'node:test';
import assert from 'node:assert/strict';
const key=v=>String(v||'').trim(),people=['A','B','C'].map(name=>({name,uid:'u'+name}));
const graph={A:{upline:'B',teamName:'1'},B:{},C:{}},item={name:'A',team:'2',up:'C'};
const {plan,apply}=OrgReview;
test('review makes no edits, commits before/after, undo preserves history',()=>{
 const changes=plan(graph,[item],people,key);
 assert.equal(graph.A.upline,'B');
 const next=apply(graph,changes,'actor','id',10);
 assert.equal(next.A.upline,'C');
 const first=next.A.orgHistory.id;
 assert.equal(first.to,'uC');assert.equal(first.actor,'actor');
 const back=plan(next,[{name:'A',...first.before}],people,key,first);
 const restored=apply(next,back,'actor','id2',20,'id');
 assert.equal(restored.A.upline,'B');assert.equal(restored.A.teamName,'1');
 assert.equal(Object.keys(restored.A.orgHistory).length,2);
 assert.equal(apply(next,changes,'actor','again',12),undefined);
 assert.throws(()=>plan(restored,[item],people,key,first));
});
test('duplicate names, unknown leaders, self, simultaneous cycle or conflicting changes fail',()=>{
 assert.throws(()=>plan(graph,[item],[...people,{name:'C',uid:'other'}],key));
 for(const up of ['A','missing'])assert.throws(()=>plan(graph,[{...item,up}],people,key));
 assert.throws(()=>plan(graph,[item,{name:'C',up:'A',team:''}],people,key));
 const changes=plan(graph,[item],people,key);
 assert.equal(apply({...graph,C:{upline:'A'}},changes,'a','i',1),undefined);
});

import test from 'node:test';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
for(const page of ['index.html'])test(page+' signup + backup',()=>{
 const src=readFileSync(new URL('../'+page,import.meta.url),'utf8');
 const cut=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+1);assert(i>0&&j>i);return src.slice(i,j)};
 const sent=[];
 const ctx={effectiveWeb:()=>'/fixture',fetch:(_,opt)=>sent.push(JSON.parse(opt.body))};
 vm.runInNewContext(cut('function postWeb(payload)','/*').split('const TEST_BOTS')[0]+ '\n'+cut('function signupLog(user)','/*'),ctx);
 const sample={name:'Fixture',id:'x',role:'IC',status:'pending',createdAt:1,extra:'sentinel'};
 ctx.sendSignupToSheet(sample);
 ctx.postWeb({...ctx.signupLog(sample),password:'sentinel',nested:{extra:1}});
 ctx.postWeb({...ctx.signupLog(sample),role:{}});
 assert.equal(sent.length,2);assert.deepEqual(sent[0],sent[1]);
 assert.deepEqual(Object.keys(sent[0]).sort(),['id','name','role','status','submittedAt','type']);
 assert.doesNotMatch(src,/draftPw|password:pw/);assert.match(src,/jobs.push\(signupLog\(u\)\)/);
});

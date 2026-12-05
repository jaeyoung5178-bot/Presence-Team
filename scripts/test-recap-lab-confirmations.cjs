'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const M=require('../assets/presence-recap-lab-model.js');
const source=fs.readFileSync(require.resolve('../assets/presence-recap-lab-bridge.js'),'utf8');
const pay='2026-11-20',fields=['netPaymentCents','rejectSWCount','rejectCLCount','resubmitCount'];
const confirmations=Object.fromEntries(fields.map(k=>[k,true]));
const complete=(values={})=>({netPaymentCents:0,rejectSWCount:0,rejectCLCount:0,resubmitCount:0,fieldConfirmations:{...confirmations},rejectReasons:[],...values});
function reverseKeys(value){return Array.isArray(value)?value.map(reverseKeys):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).reverse().map(key=>[key,reverseKeys(value[key])])):value;}
function fixture(record=null,{reorder=false}={}){
 const member={uid:'synthetic-owner',name:'합성 테스트',role:'LR',status:'active'},store={},path='recapStudioTeams/test/weekly/'+pay+'/'+member.uid;
 if(record)store[path]=structuredClone(record);
 let actor=member,assignment={teamKey:'test',assignmentId:'a',configHash:'h'},writes=0,beforeTx=null,verifyHook=null,writable=true;
 const context={window:{PresenceRecapLabModel:M},Date,Map,Math,Object,Number,Promise,Error};vm.runInNewContext(source,context);
 const api={actor:()=>actor,members:()=>[member],month:'2026-11',today:()=> '2026-11-21',admin:()=>false,eligible:()=>true,canWrite:()=>writable,assignment:async()=>({...assignment}),get:async p=>reorder?reverseKeys(structuredClone(store[p]??null)):structuredClone(store[p]??null),tx:async(p,fn)=>{writes++;beforeTx?.();const next=fn(structuredClone(store[p]??null));if(next===undefined)return{committed:false};store[p]=structuredClone(next);return{committed:true};},verifyWrite:async()=>{verifyHook?.();},summary:()=>({}),invalidate:()=>{}};
 const bridge=context.window.PresenceRecapLabBridge.create(api);
 return {bridge,store,path,get writes(){return writes;},setActor:a=>actor=a,setAssignment:a=>assignment=a,setVerify:fn=>verifyHook=fn,setBeforeTx:fn=>beforeTx=fn,setWritable:v=>writable=v,load:()=>bridge.loadMonth('2026-11'),saved:()=>store[path]};
}
async function rejectedWithoutWrite(f,values,pattern){const before=f.writes;await assert.rejects(()=>f.bridge.onSaveWeek(pay,values),pattern);assert.equal(f.writes,before,'invalid draft must never start a transaction');}
(async()=>{
 let f=fixture(),view=await f.load();assert.equal(view.weeks.find(w=>w.payDate===pay).netPaymentCents,null);
 await rejectedWithoutWrite(f,complete({fieldConfirmations:{...confirmations,rejectSWCount:false}}),/확인 체크/);assert.equal(f.saved(),undefined);
 await rejectedWithoutWrite(f,complete({resubmitCount:null}),/확인 체크/);
 await rejectedWithoutWrite(f,complete({fieldConfirmations:{...confirmations,extra:true}}),/확인 체크/);
 await f.bridge.onSaveWeek(pay,complete());assert.equal(f.saved().netPayment,0);assert.equal(f.saved().rejectSWCount,0);assert.equal(f.saved().resubmitCount,0);assert.deepEqual(f.saved().fieldConfirmations,confirmations);
 view=await f.load();assert.equal(view.weeks.find(w=>w.payDate===pay).netPaymentCents,0);
 const literal='동일 사유 · 본인 확인 <img src=x onerror=alert(1)>',reasons=[{type:'SW',reason:literal,count:4},{type:'CL',reason:'계좌 확인 필요',count:2}];
 await f.bridge.onSaveWeek(pay,complete({netPaymentCents:12345,rejectSWCount:4,rejectCLCount:2,rejectReasons:reasons}));assert.equal(f.saved().netPayment,123.45);assert.deepEqual(f.saved().rejectReasons,reasons);assert.equal(f.saved().rejectReasons[0].reason,literal);
 await rejectedWithoutWrite(f,complete({rejectSWCount:4,rejectCLCount:2,rejectReasons:[{type:'SW',reason:'불일치',count:3},{type:'CL',reason:'확인',count:2}]}),/합계/);
 for(const row of [{type:'SW',reason:'',count:4},{type:'SW',reason:'x'.repeat(161),count:4},{type:'SW',reason:'사유',count:0},{type:'SW',reason:'사유',count:1.5},{type:'SW',reason:'사유',count:10000},{type:'OTHER',reason:'사유',count:4}])await rejectedWithoutWrite(f,complete({rejectSWCount:4,rejectReasons:[row]}),/유형·사유/);
 await rejectedWithoutWrite(f,complete({rejectReasons:Array.from({length:21},()=>({type:'SW',reason:'중복',count:1}))}),/최대 20/);
 await rejectedWithoutWrite(f,complete({netPaymentCents:Number.MAX_SAFE_INTEGER+1}),/정확한 숫자/);
 await rejectedWithoutWrite(f,complete({netPaymentCents:12.3}),/정확한 숫자/);
 await rejectedWithoutWrite(f,complete({rejectSWCount:0,rejectCLCount:0,rejectReasons:[{type:'SW',reason:'남은 사유',count:1}]}),/합계/);
 await f.bridge.onSaveWeek(pay,complete());assert.deepEqual(f.saved().rejectReasons,[]);
 // A legacy positive record stays editable, but changing counts requires a complete breakdown.
 const initial={uid:'synthetic-owner',payType:'performance',netPayment:100,rejectSWCount:4,rejectCLCount:0,resubmitCount:0,unknownFutureField:{keep:true}};
 f=fixture(initial);await f.load();await f.bridge.onSaveWeek(pay,complete({netPaymentCents:10100,rejectSWCount:4}));assert.equal(f.saved().netPayment,101);assert.equal(f.saved().rejectReasons,undefined);assert.deepEqual(f.saved().unknownFutureField,{keep:true});
 await rejectedWithoutWrite(f,complete({rejectSWCount:5}),/합계/);
 await f.bridge.onSaveWeek(pay,complete({rejectSWCount:4,rejectReasons:[{type:'SW',reason:'  동일 사유  ',count:4}]}));assert.deepEqual(f.saved().rejectReasons,[{type:'SW',reason:'동일 사유',count:4}]);
 await f.bridge.onSaveWeek(pay,complete());assert.deepEqual(f.saved().rejectReasons,[]);
 f=fixture();await f.load();await rejectedWithoutWrite(f,complete({rejectSWCount:1}),/합계/);
 // Old callers still have explicit-zero behavior without confirmation metadata.
 await f.bridge.onSaveWeek(pay,{netPaymentCents:0,rejectSWCount:0,rejectCLCount:0});assert.equal(f.saved().netPayment,0);
 const writes=f.writes;await assert.rejects(()=>f.bridge.onSaveWeek('2026-12-04',complete()),/권한/);assert.equal(f.writes,writes);
 f=fixture(initial);await f.load();f.setVerify(()=>f.setActor({uid:'other'}));await rejectedWithoutWrite(f,{netPaymentCents:10100},/계정/);
 f=fixture(initial);await f.load();f.setAssignment({teamKey:'other-team',assignmentId:'b',configHash:'h2'});await rejectedWithoutWrite(f,{netPaymentCents:10100},/팀 배정/);
 f=fixture(initial);await f.load();f.setBeforeTx(()=>f.store[f.path]={...initial,netPayment:999});await assert.rejects(()=>f.bridge.onSaveWeek(pay,{netPaymentCents:10100}),/변경/);assert.equal(f.saved().netPayment,999);
 f=fixture(initial);await f.load();f.setVerify(()=>f.setWritable(false));await assert.rejects(()=>f.bridge.onSaveWeek(pay,{netPaymentCents:10100}),/변경/);assert.equal(f.saved().netPayment,100);
 f=fixture({...initial,payType:'hourly',hourlyPay:100});await f.load();await f.bridge.onSaveWeek(pay,{netPaymentCents:0,fieldConfirmations:{netPaymentCents:true},rejectSWCount:99});assert.equal(f.saved().hourlyPay,0);assert.equal(f.saved().rejectSWCount,4);assert.deepEqual(f.saved().fieldConfirmations,{netPaymentCents:true});
 // Firebase returns object keys in a different order from the submitted draft.
 // Reverse every nested object on GET, while transactions see the original order.
 f=fixture({...initial,unknownFutureField:{z:1,a:{two:2,one:1}}},{reorder:true});await f.load();
 await f.bridge.onSaveWeek(pay,complete({netPaymentCents:12345,rejectSWCount:4,rejectCLCount:2,rejectReasons:reasons}));
 assert.equal(f.saved().netPayment,123.45);assert.deepEqual(f.saved().rejectReasons,reasons);assert.deepEqual(f.saved().fieldConfirmations,confirmations);assert.deepEqual(f.saved().unknownFutureField,{z:1,a:{two:2,one:1}});
 await f.bridge.onSaveWeek(pay,complete({netPaymentCents:12346,rejectSWCount:4,rejectCLCount:2,rejectReasons:reasons}));assert.equal(f.saved().netPayment,123.46,'key order alone cannot cause a CAS conflict');
 console.log('PASS explicit-zero confirmations, no partial writes, categorized reject reasons/limits/legacy upgrade, Unicode literal storage, unknown-field preservation, actor/month/team/CAS guards, key-order-independent nested readback/CAS, hourly and legacy callers');
})().catch(error=>{console.error(error);process.exitCode=1;});

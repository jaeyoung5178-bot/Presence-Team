'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {transform,INITIAL_PROOF}=require('./service-admin-rules.cjs');
const input=process.env.RULES_BEFORE||'/private/tmp/presence-service-admin/rules.before.json';
const {doc,changes}=transform(JSON.parse(fs.readFileSync(input,'utf8')));
const host=process.env.RULES_HOST||'http://127.0.0.1:19029';
const ns='presence-service-admin-regression';
let checks=0;
function token(uid){return Buffer.from(JSON.stringify({alg:'none',typ:'JWT'})).toString('base64url')+'.'+Buffer.from(JSON.stringify({sub:uid,user_id:uid,iat:1,exp:9999999999,aud:ns,iss:'https://securetoken.google.com/'+ns})).toString('base64url')+'.';}
async function req(method,path,value,actor='svcAuth'){
  const r=await fetch(host+'/'+path+'.json?ns='+ns+(actor==='seed'?'':'&auth='+token(actor)),{method,headers:{'Content-Type':'application/json',...(actor==='seed'?{Authorization:'Bearer owner'}:{})},...(value===undefined?{}:{body:JSON.stringify(value)})});
  return {status:r.status,text:await r.text()};
}
async function check(label,method,path,value,allow,actor){const r=await req(method,path,value,actor);assert.equal(r.status===200,allow,label+' HTTP '+r.status+' '+r.text.slice(0,150));checks++;}
const profile=(uid,id,role='IC',extra={})=>({uid,id,loginKey:id,name:id,role,status:'active',...extra});
const credential=(uid,id,proof)=>({uid,id,name:id,role:uid==='admin'||uid==='svc'?'AOP':'IC',status:'active',pwHash:proof});
const initial={
  users:{admin:profile('admin','owner','AOP'),svc:profile('svc','testbot','AOP',{serviceAccount:true,excludeFromRoster:true,mustChangePw:false}),member:profile('member','member'),forged:profile('forged','forged','O',{serviceAccount:true,excludeFromRoster:true,mustChangePw:false})},
  authSessions:{ownerAuth:{userUid:'admin',idKey:'owner',proof:'owner-proof'},svcAuth:{userUid:'svc',idKey:'testbot',proof:'service-proof-v2'},memberAuth:{userUid:'member',idKey:'member',proof:'member-proof'},forgedAuth:{userUid:'forged',idKey:'forged',proof:'forged-proof'}},
  privateAuth:{byId:{owner:credential('admin','owner','owner-proof'),testbot:credential('svc','testbot','service-proof-v2'),member:credential('member','member','member-proof'),forged:credential('forged','forged','forged-proof')}},
  loginIndex:{owner:'admin',testbot:'svc',member:'member',forged:'forged'},
  serviceAdminAccess:{svc:{enabled:true,loginKey:'testbot',createdAt:1,createdBy:'admin'}},
  managers:['member'],presenceUsageDays:{'20000':{member:{}}}
};
async function seed(){const r=await req('PUT','',initial,'seed');assert.equal(r.status,200,r.text);}
(async()=>{
  const r=await req('PUT','.settings/rules',doc,'seed');assert.equal(r.status,200,r.text);
  await seed();
  await check('root owner still manages team','PUT','managers',['member'],true,'ownerAuth');
  await check('verified service manages team','PUT','managers',['member'],true);
  await check('verified service reads owner-only usage','GET','presenceUsageDays',undefined,true);
  const usageIndex=Math.floor((Date.now()+32400000)/86400000);
  await check('service excluded from visit writes','PUT','presenceUsageDays/'+usageIndex+'/svc/session_test_bot',{v:1,dayIndex:usageIndex,lastSeen:{'.sv':'timestamp'},pageViews:1,features:{home:1}},false);
  const salePath='sales/2026-12-04/member',sale={name:'member',role:'IC',count:0,checked:true,t:512,updatedBy:'svc'};
  await check('team sales','GET','sales',undefined,true);
  await check('zero on behalf of member','PUT',salePath,sale,true);
  await check('correct member','PUT',salePath,{...sale,count:3},true);
  await check('no self sale','PUT','sales/2026-12-04/testbot',{...sale,name:'testbot'},false);
  await check('no fake actor','PUT',salePath,{...sale,updatedBy:'admin'},false);
  await check('no bulk erase','DELETE','sales',undefined,false);
  await check('regular member recording preserved','PUT',salePath,{name:'member',count:1},true,'memberAuth');
  await check('roster sync normal','PUT','memberDirectory/member',{name:'member'},true,'ownerAuth');
  await check('service never rostered','PUT','memberDirectory/svc',{name:'testbot'},false,'ownerAuth');
  for(const id of ['admin','umqn54ujf','umqna7jpj']){
    await check('read TL catchup '+id,'GET','userPreferences/'+id+'/weeklyCatchups/2026-12-07',undefined,true);
    await check('cannot impersonate TL '+id,'PUT','userPreferences/'+id+'/weeklyCatchups/2026-12-07',{revision:1},false);
  }
  await check('read only official recruiting feed','GET','userPreferences/admin/recruitingCamp/candidates',undefined,true);
  await check('no other owner preferences','GET','userPreferences/admin',undefined,false);
  await check('non-manager cannot read owner feed','GET','userPreferences/admin/recruitingCamp/candidates',undefined,false,'memberAuth');
  for(const teamKey of ['presence','fuse','youngwave']){
    await check('TL calendar '+teamKey,'PUT','teamCalendarEvents/evt'+teamKey,{teamKey,teamName:teamKey,date:'2026-12-10',time:'11:00',title:'test',type:'team',createdBy:'svc',leaderName:'testbot',createdAt:1,updatedAt:1},true);
    await check('TL weekly plan '+teamKey,'PUT','teamWeeklyOps/2026-12-07/'+teamKey,{teamKey,teamName:teamKey,weekStart:'2026-12-07',weekEnd:'2026-12-13',targetSales:2,targetAvg:2,hc:1,fieldDays:1,schedule:{member:{name:'member',dates:{'2026-12-10':true}}},leaderUid:'svc',leaderName:'testbot',updatedAt:1},true);
    await check('TL recap '+teamKey,'GET','recapStudioTeams/'+teamKey,undefined,true);
  }
  await check('normal member cannot manage team','PUT','managers',['member'],false,'memberAuth');
  await check('forged role/service flag is not admin','PUT','managers',['member'],false,'forgedAuth');
  await check('member cannot self-mark as service','PUT','users/member/serviceAccount',true,false,'memberAuth');
  await check('member cannot self-hide from roster','PUT','users/member/excludeFromRoster',true,false,'memberAuth');
  await check('signup cannot forge service markers','PUT','users/newAuth',{uid:'newAuth',id:'new',name:'new',loginKey:'new',role:'IC',status:'pending',serviceAccount:true,excludeFromRoster:true},false,'newAuth');
  await check('ordinary signup remains available','PUT','users/newAuth',{uid:'newAuth',id:'new',name:'new',loginKey:'new',role:'IC',status:'pending'},true,'newAuth');
  await check('service reads own grant','GET','serviceAdminAccess/svc',undefined,true);
  await check('service cannot read all grants','GET','serviceAdminAccess',undefined,false);
  await check('member cannot inspect service grant','GET','serviceAdminAccess/svc',undefined,false,'memberAuth');
  await check('service cannot self-enable grant','PUT','serviceAdminAccess/svc/enabled',true,false);
  await check('service cannot create another admin','PUT','serviceAdminAccess/forged',{enabled:true,loginKey:'forged',createdAt:1,createdBy:'admin'},false);
  await check('service cannot delete original owner','DELETE','users/admin',undefined,false);
  await check('service cannot downgrade original owner','PUT','users/admin/role','IC',false);
  await check('service cannot reset original owner password','PUT','privateAuth/byId/owner/pwHash','replacement',false);
  await check('service cannot remap original owner login','PUT','loginIndex/owner','svc',false);
  await check('service cannot erase service marker','PUT','users/svc/serviceAccount',false,false);
  await check('service cannot erase roster exclusion','PUT','users/svc/excludeFromRoster',false,false);
  await check('service cannot impersonate original owner name','PUT','users/svc/name','owner',false);
  await check('service can manage ordinary member role','PUT','users/member/role','LR',true);
  await check('service can reset ordinary member password','PUT','privateAuth/byId/member/pwHash','reset-member-proof',true);
  await check('original owner can manage grant','PUT','serviceAdminAccess/svc/enabled',false,true,'ownerAuth');
  await check('revocation removes admin writes immediately','PUT','managers',['member'],false);
  await check('revocation removes delegated sale writes','PUT',salePath,sale,false);
  await seed();await req('PUT','serviceAdminAccess/svc/revokedAt',0,'seed');
  await check('revokedAt presence denies even when zero','PUT','managers',['member'],false);
  await seed();await req('PUT','serviceAdminAccess/svc/expiresAt',1,'seed');
  await check('expired grant cannot administer','PUT','managers',['member'],false);
  await seed();await req('PUT','serviceAdminAccess/svc/expiresAt',Date.now()+60000,'seed');
  await check('unexpired grant can administer','PUT','managers',['member'],true);
  await seed();await req('PUT','users/svc/mustChangePw',true,'seed');
  await check('temporary password screen state cannot administer','PUT','managers',['member'],false);
  await seed();await req('PUT','privateAuth/byId/testbot/pwHash',INITIAL_PROOF,'seed');await req('PUT','authSessions/svcAuth/proof',INITIAL_PROOF,'seed');
  await check('default 0000 proof never administers','PUT','managers',['member'],false);
  await seed();await req('PUT','privateAuth/byId/testbot/pwHash','new-service-proof','seed');
  await check('old password session cannot administer','PUT','managers',['member'],false);
  await seed();await req('PUT','serviceAdminAccess/svc/loginKey','forged','seed');
  await check('grant/login mismatch cannot administer','PUT','managers',['member'],false);
  await seed();await req('PUT','privateAuth/byId/testbot/uid','forged','seed');
  await check('credential/user mismatch cannot administer','PUT','managers',['member'],false);
  await seed();await req('PUT','users/svc/status','retired','seed');
  await check('retired service cannot administer','PUT','managers',['member'],false);
  await seed();await check('owner can still change own password','PUT','privateAuth/byId/owner/pwHash','new-owner-proof',true,'ownerAuth');
  await seed();await check('ordinary self profile still works','PUT','users/member/photo','avatar-example',true,'memberAuth');
  console.log('PASS '+checks+' real emulator checks; '+changes.length+' actor rule paths, owner protection, grant isolation, revocation and current-password proof');
})().catch(e=>{console.error(e);process.exitCode=1;});

'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {patch}=require('./monthly-interview-rules.cjs');
const before=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const after=patch(before);
assert.deepEqual(patch(after),after);
const copy=structuredClone(after);
delete copy.rules.interviewActivity.summary.days;
const compare=structuredClone(before);
delete compare.rules.interviewActivity.summary.days;
assert.deepEqual(copy,compare);
assert.throws(()=>patch({...before,rules:{...before.rules,'.read':true}}));
const tampered=structuredClone(after);
tampered.rules.interviewActivity.summary.days['.read']=true;
assert.throws(()=>patch(tampered));
// All sessions and identities below exist only inside the local test emulator.
const ns='demo-presence-monthly';
const host='http://127.0.0.1:19168/';
const days='interviewActivity/summary/days';
const actors={fuse:'umqn54ujf',youngwave:'umqna7jpj',owner:'admin',testbot:'svc',other:'member'};
const seed={users:{},privateAuth:{byId:{}},authSessions:{},serviceAdminAccess:{svc:{enabled:true,loginKey:'testbot'}},
  tlWorkspaceGrants:{},tlWorkspaceMembers:{},recapStudioAccess:{viewers:{}},
  interviewActivity:{summary:{sourceSchema:2,success:100,failed:false,days:[]},schedule:{internal:true},audit:{internal:true}}};
for(const [key,uid] of Object.entries(actors)){
 const team=key==='fuse'||key==='youngwave',proof='demo-'+key;
 seed.users[uid]={uid,status:'active',role:team?'TL':key==='other'?'IC':'AOP',serviceAccount:key==='testbot'};
 seed.privateAuth.byId[key]={uid,pwHash:proof};
 seed.authSessions[key]={userUid:uid,idKey:key,proof};
 if(team){
  seed.tlWorkspaceGrants[uid]={active:true,teamKey:key,capabilities:{recap:true,surveys:true}};
  seed.recapStudioAccess.viewers[uid]={teamKey:key,scope:'team'};
  seed.tlWorkspaceMembers[key]={[uid]:{status:'active',role:'TL'}};
  seed.interviewActivity.summary.days.push({uid,team:key,day:'2027-01-04',month:'2027-01',booked:4,show:2});
 }
}
seed.interviewActivity.summary.days.push({uid:'admin',team:'presence',day:'2027-01-04',month:'2027-01',booked:7,show:3});
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const localAuth=id=>encode({alg:'none',typ:'JWT'})+'.'+encode({sub:id,user_id:id,iat:1,exp:9999999999,aud:ns,iss:'https://securetoken.google.com/'+ns})+'.';
let checks=0;
async function request(actor,path,allow,query={},body){
 const url=new URL(path+'.json',host);
 url.searchParams.set('ns',ns);
 if(actor!=='seed'&&actor!=='guest')url.searchParams.set('auth',localAuth(actor));
 for(const [k,v] of Object.entries(query))url.searchParams.set(k,JSON.stringify(v));
 const r=await fetch(url,{redirect:'error',method:body===undefined?'GET':'PUT',headers:{'Content-Type':'application/json',...(actor==='seed'?{Authorization:'Bearer owner'}:{})},body:JSON.stringify(body)});
 const raw=await r.text();
 if(allow?r.status!==200:![401,403].includes(r.status))throw Error([actor,path,allow,r.status,raw.slice(0,250)].join(' '));
 checks++;return allow?JSON.parse(raw):null;
}
const q=team=>({orderBy:'team',equalTo:team});
const put=(path,value)=>request('seed',path,true,{},value);
(async()=>{
 await put('.settings/rules',after);await put('',seed);
 for(const team of ['fuse','youngwave']){
  const uid=actors[team],other=team==='fuse'?'youngwave':'fuse';
  const records=Object.values(await request(team,days,true,q(team)));
  assert.equal(records.length,1);assert.equal(records[0].team,team);
  for(const path of [days,days+'/0','interviewActivity','interviewActivity/summary','interviewActivity/schedule','interviewActivity/audit','interviewAliases'])await request(team,path,false);
  for(const query of [q(other),q('presence'),{orderBy:'team'},{orderBy:'team',startAt:team},{orderBy:'uid',equalTo:uid}])await request(team,days,false,query);
  await request(team,days+'/0/booked',false,{},10);
  for(const [path,bad] of [
    ['tlWorkspaceGrants/'+uid+'/active',false],['tlWorkspaceGrants/'+uid+'/capabilities/recap',false],['tlWorkspaceGrants/'+uid+'/teamKey',other],
    ['recapStudioAccess/viewers/'+uid+'/revokedAt',1],['recapStudioAccess/viewers/'+uid+'/expiresAt',1],['recapStudioAccess/viewers/'+uid+'/teamKey',other],
    ['users/'+uid+'/status','inactive'],['users/'+uid+'/role','LR'],['users/'+uid+'/mustChangePw',true],
    ['tlWorkspaceMembers/'+team+'/'+uid+'/status','inactive'],['authSessions/'+team+'/proof','invalid'],
    ['interviewActivity/summary/failed',true],['interviewActivity/summary/sourceSchema',3]
  ]){
    const old=path.split('/').reduce((v,key)=>v?.[key],seed)??null;
    await put(path,bad);await request(team,days,false,q(team));await put(path,old);
  }
  await request(team,days,true,q(team));
  await request(team,'tlWorkspaceMembers/'+team,true);
  await request(team,'tlWorkspaceMembers/'+other,false);
  await request(team,'tlWorkspaceSurveys/'+other,false);
 }
 for(const key of ['guest','other'])for(const team of ['fuse','youngwave']){
   await request(key,days,false,q(team));
   await request(key,'tlWorkspaceMembers/'+team,false);
   await request(key,'tlWorkspaceSurveys/'+team,false);
 }
 for(const key of ['owner','testbot'])await request(key,'interviewActivity/summary',true);
 console.log('PASS isolated RTDB permissions and unchanged sibling rules ('+checks+' checks)');
})().catch(e=>{console.error(e.message);process.exitCode=1});

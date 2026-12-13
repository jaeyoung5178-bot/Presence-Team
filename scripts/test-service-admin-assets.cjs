const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const repo=path.join(__dirname,'..');
const source=name=>fs.readFileSync(path.join(repo,'assets',name),'utf8');
const owner={uid:'admin',name:'Owner fixture',role:'AOP',status:'active'};
const service={uid:'service-fixture',name:'testbot',id:'testbot',role:'AOP',status:'active',serviceAccount:true,excludeFromRoster:true};
const member={uid:'member-fixture',name:'Member fixture',role:'IC',status:'active'};
const leader={uid:'umqn54ujf',name:'Leader fixture',role:'TL',status:'active'};
const forged={uid:'forged',name:'Forged fixture',role:'ADMIN',isAdmin:true,isFounder:true,serviceAccount:true,status:'active'};
function context(extra={}){
  const s={console,Date,Intl,Map,Set,Promise,setTimeout,clearTimeout,setInterval:()=>1,clearInterval:()=>{},...extra};
  s.window=s;s.global=s;vm.createContext(s);return s;
}
function trusted(s){s.granted=true;s.PresenceAdminAccess={isAdmin:u=>!!u&&u.status==='active'&&(u.uid==='admin'||s.granted&&u.uid===service.uid),isService:u=>!!u&&s.granted&&u.uid===service.uid};return s;}
function load(name,s){vm.runInContext(source(name),s,{filename:name});return s;}
function internal(name,from,to,s,result){const all=source(name),start=all.indexOf(from),end=all.indexOf(to,start);assert(start>=0&&end>start);vm.runInContext(all.slice(start,end)+'\nglobalThis.__check='+result+';',s);return s.__check;}

async function main(){
  // Pure coaching/export modules must preserve the service actor's real UID.
  const coreContext=trusted(context({module:{exports:{}}}));load('presence-workspace-core.js',coreContext);const core=coreContext.module.exports;
  assert.equal(core.canCoach(service,member,{}),true);
  assert.equal(core.canCoach(forged,member,{}),false);
  assert.equal(core.canCoach(owner,member,{}),true);
  coreContext.granted=false;assert.equal(core.canCoach(service,member,{}),false);
  coreContext.granted=true;coreContext.__adminOff=true;assert.equal(core.canCoach(service,member,{}),false);delete coreContext.__adminOff;
  assert.equal(core.canCoach(leader,member,{[member.uid]:{leaderUid:leader.uid}}),true);
  const scopeContext=trusted(context({module:{exports:{}}}));load('presence-recap-export-scope.js',scopeContext);const scope=scopeContext.module.exports;
  assert.equal(scope.identity(service).owner,true);assert.equal(scope.identity(service).uid,service.uid);
  assert.equal(scope.identity(owner).uid,'admin');assert.equal(scope.identity(leader).teamKey,'fuse');
  assert.throws(()=>scope.identity(forged));scopeContext.granted=false;assert.throws(()=>scope.identity(service));
  console.log('PASS service coaching and recap capture identity; forged role/flags and disabled grant denied; original owner/TL preserved');

  // Cloud birthday writes use the real actor profile; canonical legacy data remains under admin.
  const birthday=trusted(context({me:service,LIVE:true,__firebaseReady:true})),writes=[];
  birthday.DB={get:async p=>p==='users/'+service.uid?service:p==='users/'+member.uid?member:null,update:async(p,v)=>writes.push({p,v})};
  load('presence-birthday-cloud.js',birthday);
  assert.equal(birthday.PresenceBirthdayCloud.isAdmin(service),true);assert.equal(birthday.PresenceBirthdayCloud.isAdmin(forged),false);
  await birthday.PresenceBirthdayCloud.save({eventId:'fixture-event',date:birthday.PresenceBirthdayCloud.dateKey(),targetUid:member.uid,enabled:false},null);
  assert.equal(writes.length,1);assert.equal(writes[0].p,'birthdayCelebrations');assert(writes[0].v['private/admin/fixture-event']);
  birthday.granted=false;await assert.rejects(()=>birthday.PresenceBirthdayCloud.save({eventId:'denied',targetUid:member.uid},null));assert.equal(writes.length,1);
  birthday.granted=true;birthday.__previewRole='IC';await assert.rejects(()=>birthday.PresenceBirthdayCloud.save({eventId:'preview',targetUid:member.uid},null));delete birthday.__previewRole;
  const campaign=trusted(context({me:service}));load('presence-promotion-campaign-cloud.js',campaign);
  assert.equal(campaign.PresencePromotionCampaignCloud.isAdmin(service),true);assert.equal(campaign.PresencePromotionCampaignCloud.isAdmin(forged),false);
  campaign.granted=false;assert.equal(campaign.PresencePromotionCampaignCloud.isAdmin(service),false);
  console.log('PASS birthday operation permits verified service while retaining canonical targets; missing grant and preview cannot write; campaign admin gate follows verified grant');

  // Team access uses a server-grant-backed admin helper, not AOP role or public markers.
  const team=trusted(context({me:service,LIVE:true})),teamCalls=[];
  team.DB={get:async p=>(teamCalls.push(p),p==='tlWorkspaceMembers/fuse'?{[member.uid]:member}:null)};
  load('presence-tl-workspace-access.js',team);
  await team.PresenceTLWorkspaceAccess.authorize({teamKey:'fuse',capability:'recap'});
  assert.equal((await team.PresenceTLWorkspaceAccess.listMembers({teamKey:'fuse'}))[0].uid,member.uid);
  team.granted=false;await assert.rejects(()=>team.PresenceTLWorkspaceAccess.readGrants());
  team.me=forged;await assert.rejects(()=>team.PresenceTLWorkspaceAccess.readGrants());
  team.me=owner;await team.PresenceTLWorkspaceAccess.readGrants();
  team.me=service;team.granted=true;team.__adminOff=true;await assert.rejects(()=>team.PresenceTLWorkspaceAccess.readGrants());delete team.__adminOff;
  const projection=team.PresenceTLWorkspaceAccess.buildMemberProjection({users:{[leader.uid]:leader,[member.uid]:member,[service.uid]:service},dossier:{[member.name]:{upline:leader.name},[service.name]:{upline:leader.name}}},'fuse',{today:'2026-12-13'});
  assert.deepEqual(Object.keys(projection).sort(),[leader.uid,member.uid].sort());
  console.log('PASS delegated team administration, owner continuity, admin-off protection and service exclusion from member projection');

  // Real authorization functions from UI modules reject stale/forged actor metadata.
  for(const [name,from,to,result]of [
    ['presence-season.js','function admin(){','function enabled(){','admin'],
    ['presence-promotion-journey.js','function adminEditor(){','function closeDialog(){','adminEditor'],
    ['presence-workspace-v2.js','function admin(){','function canCoach(','admin']
  ]){
    const s=trusted(context({me:service,isFounder:()=>true,actor:()=>s.me}));const check=internal(name,from,to,s,result);
    assert.equal(check(),true,name);s.granted=false;assert.equal(check(),false,name+' revoked');s.granted=true;s.me=forged;assert.equal(check(),false,name+' forged');s.me=owner;assert.equal(check(),true,name+' owner');
  }
  const usage=trusted(context());const authorized=internal('presence-admin-usage.js','function authorized(env)','function safeCount(',usage,'authorized');
  const env={actor:service,getActor:()=>service,isAdmin:()=>true};assert.equal(authorized(env),true);usage.granted=false;assert.equal(authorized(env),false);usage.granted=true;
  assert.equal(authorized({...env,getActor:()=>forged}),false);assert.equal(authorized({...env,isAdmin:()=>false}),false);
  usage.__adminOff=true;assert.equal(authorized(env),false);delete usage.__adminOff;usage.__previewRole='IC';assert.equal(authorized(env),false);delete usage.__previewRole;
  const goal=context({me:service,actor:()=>goal.me,admin:()=>goal.me.uid!==leader.uid,users:()=>[member],data:{access:{[member.uid]:{leaderUid:leader.uid}}}});
  const goalOwner=internal('presence-workspace-v2.js','function teamGoalOwner(){','function teamUsers(){',goal,'teamGoalOwner');
  assert.equal(goalOwner(),'admin','delegated administrators use the original global team-goal target');goal.me=owner;assert.equal(goalOwner(),'admin');goal.me=leader;assert.equal(goalOwner(),leader.uid);
  console.log('PASS actual season/journey/workspace/usage authorization functions require verified grants, preserve owner and reject forged public flags');

  // Exclusion applies even if a service identity later uses an ordinary display name.
  const roster=require('../assets/presence-public-roster.js'),metrics=require('../assets/presence-admin-usage.js');
  const ordinaryNameService={...service,name:'Operations service',id:'operations'};
  const people={[owner.uid]:owner,[member.uid]:member,[service.uid]:ordinaryNameService};
  assert(!roster.build(people,{},[])[service.uid]);
  assert(!metrics.aggregate({},['2026-12-13'],people).rows.some(r=>r.uid===service.uid));
  assert(!core.waterLeaders(people,{}, {[service.uid]:{count:30,lastWateredAt:1}}).some(r=>r.uid===service.uid));
  assert.equal(metrics.createTracker({actor:service,getActor:()=>service,db:{update:async()=>{}},storage:{getItem:()=>null,setItem:()=>{}}}).trackFeature('home'),false);
  console.log('PASS public roster, usage totals/tracker and garden rankings exclude service identities by explicit marker');

  const labels=context({E:v=>String(v),avatar:()=>'',teamName:()=> 'Presence'});
  const identity=internal('presence-workspace-v2.js','function visibleRole(u){','function field(',labels,'identity');
  const botIdentity=identity(service);assert(botIdentity.includes('testbot'));assert(!botIdentity.includes('AOP'));assert(!botIdentity.includes('IC'));assert(identity(owner).includes('AOP'));
  labels.accountRoleLabel=u=>u.role;assert(!identity(service).includes('AOP'),'service marker takes precedence over role labels');
  const progression=context({me:service,actor:()=>progression.me,activeActor:()=>true,Core:{isEligibleRole:()=>true}});
  const canCreate=internal('presence-promotion-journey.js','function canCreateJourney(){','function adminEditor(){',progression,'canCreateJourney');
  assert.equal(canCreate(),false);progression.me=leader;assert.equal(canCreate(),true);
  const saving=context({me:service,actor:()=>saving.me});
  const savePersonal=internal('presence-workspace-v2.js','async function promotionSave(','function openPromotionPlanner(',saving,'promotionSave');
  await assert.rejects(()=>savePersonal('plan',{}),/개인 승진 플랜/);
  assert.equal(service.role,'AOP','internal authorization role is preserved');
  console.log('PASS testbot identity hides rank; service accounts skip personal promotion participation without removing administrator access');
}
main().catch(e=>{console.error(e);process.exitCode=1;});

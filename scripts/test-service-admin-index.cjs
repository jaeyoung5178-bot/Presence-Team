const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
function between(start,end){const a=html.indexOf(start),b=html.indexOf(end,a);assert(a>=0&&b>a,start);return html.slice(a,b);}
function line(start){const x=html.split('\n').find(l=>l.startsWith(start));assert(x,start);return x;}
const base=between('const isFounder=','function canProfitRecap(');
const observation=['const TEST_BOTS=','function isTestName_(','function isTestBot(','function isServiceAccountProfile(','function accountRoleLabel(','function isRosterExcludedAccount(','function isReadOnlyTestBot(','function memberRosterIsTest('].map(line).join('\n');
function harness(){
  const profiles={admin:{uid:'admin',id:'Presence',name:'대표',role:'AOP',status:'active'},svc:{uid:'svc',id:'testbot',loginKey:'testbot',name:'testbot',role:'AOP',status:'active',serviceAccount:true,excludeFromRoster:true,mustChangePw:false},other:{uid:'other',id:'other',name:'일반',role:'AOP',status:'active'},ic:{uid:'ic',id:'ic',name:'팀원',role:'IC',status:'active'}};
  const data={'users/admin':profiles.admin,'users/svc':profiles.svc,'users/other':profiles.other,'users/ic':profiles.ic,'loginIndex/testbot':'svc','loginIndex/Presence':'admin','loginIndex/other':'other','loginIndex/ic':'ic','serviceAdminAccess/svc':{enabled:true,loginKey:'testbot'}};
  const writes=[],subscriptions=[],messages=[];
  const ctx={console,Date,Promise,Error,Set,Map,Object,Array,String,Number,RegExp,JSON,FOUNDER:{uid:'admin',id:'Presence',name:'대표'},window:{},state:{users:profiles},me:null,DB:{},queued:[],unlocked:false,profitRecapOff:[],prcPendingRecapReadyUid:'',prcPendingExpanded:false,auth:{currentUser:{uid:'anon'}},authMod:{signOut:async()=>{}},fb:{},within:p=>p,ensureAnon:async()=>({uid:'anon'}),applyPrivateConfig:()=>{},applyPromotionSurveyState:()=>{},recapStudioReadPayDates:()=>[],recapStudioReadMonths:()=>[],authKey:id=>String(id).trim().toLowerCase(),toast:m=>messages.push(m),logout:()=>{ctx.loggedOut++;ctx.clearServiceWorkspaceAdmin();},loggedOut:0,ri:r=>['IC','LR','TL','AOP','OP','O'].indexOf(r),canProfitRecap:()=>true};
  ctx.rawGet=async p=>data[p]??null;
  ctx.rawSet=async(p,v)=>{writes.push({p,v});data[p]=v;};
  ctx.rawOn=(p,cb,error)=>{const item={p,cb,error,disposed:false};subscriptions.push(item);return()=>{item.disposed=true;};};
  ctx.clearProfitRecapSession=()=>{while(ctx.profitRecapOff.length)ctx.profitRecapOff.pop()();};
  vm.createContext(ctx);vm.runInContext(base+'\n'+observation,ctx);
  const authCode=between('  const unlock=async','  window.__PRESENCE_SECURE_DB=');
  vm.runInContext(authCode,ctx);
  return {ctx,data,writes,subscriptions,messages,profiles,run:s=>vm.runInContext(s,ctx)};
}
async function main(){
  let h=harness(),{ctx,profiles}=h;
  ctx.me=profiles.svc;
  ctx.ROLE_LABEL={AOP:'AOP',IC:'IC'};
  assert.equal(ctx.accountRoleLabel(profiles.svc),'');assert.equal(profiles.svc.role,'AOP');assert.equal(ctx.accountRoleLabel(profiles.ic),'IC');
  assert.equal(ctx.isWorkspaceAdmin(profiles.svc),false);
  assert.equal(ctx.isWorkspaceAdmin(profiles.other),false,'AOP role alone is not an administrator');
  assert.equal(h.run('isOwnerAccount(me)'),false,'service identity never becomes the founder');
  ctx.setServiceWorkspaceAdminGrant('svc',{enabled:true,loginKey:'testbot'});
  assert.equal(ctx.isWorkspaceAdmin(profiles.svc),true);
  assert.equal(ctx.isWorkspaceAdmin(profiles.other),false);
  assert.equal(ctx.isRosterExcludedAccount(profiles.svc),true);
  assert.equal(ctx.memberRosterIsTest(profiles.svc),true);
  assert.equal(ctx.isReadOnlyTestBot(profiles.svc),false);
  ctx.window.__adminOff=true;assert.equal(h.run('isFounder(me)'),false);ctx.window.__adminOff=false;
  ctx.window.__previewRole='IC';assert.equal(h.run('isFounder(me)'),false);delete ctx.window.__previewRole;
  profiles.svc.mustChangePw=true;assert.equal(ctx.isWorkspaceAdmin(profiles.svc),false);assert.equal(ctx.isReadOnlyTestBot(profiles.svc),true);profiles.svc.mustChangePw=false;
  for(const grant of [{enabled:false,loginKey:'testbot'},{enabled:true},{enabled:true,loginKey:'different'},{enabled:true,loginKey:'testbot',expiresAt:Date.now()-1},{enabled:true,loginKey:'testbot',expiresAt:0},{enabled:true,loginKey:'testbot',expiresAt:String(Date.now()+100000)},{enabled:true,loginKey:'testbot',revokedAt:Date.now()},{enabled:true,loginKey:'testbot',revokedAt:0}]){ctx.setServiceWorkspaceAdminGrant('svc',grant);assert.equal(ctx.isWorkspaceAdmin(profiles.svc),false);}
  ctx.setServiceWorkspaceAdminGrant('different',{enabled:true,loginKey:'testbot'});assert.equal(ctx.isWorkspaceAdmin(profiles.svc),false);
  ctx.setServiceWorkspaceAdminGrant('svc',{enabled:true,loginKey:'testbot'});profiles.svc.status='left';assert.equal(ctx.isWorkspaceAdmin(profiles.svc),false);profiles.svc.status='active';
  assert.equal(ctx.isWorkspaceAdmin(profiles.admin),true);
  assert.equal(ctx.serviceAdminCanManageAccount(profiles.admin),false);
  assert.equal(ctx.serviceAdminCanManageAccount(profiles.ic),true);
  console.log('PASS protected grant only, identity separation, inactive/pending/expired/revoked/wrong-UID rejection, preview and roster exclusions');

  h=harness();await h.ctx.DB.login('testbot','proof');assert.equal(h.ctx.isWorkspaceAdmin(h.profiles.svc),true);
  assert(h.subscriptions.some(s=>s.p==='weeklyProfitRecaps'),'service admin reads the full administrative data scope');
  h.ctx.me=h.profiles.svc;
  const grantWatch=h.subscriptions.find(s=>s.p==='serviceAdminAccess/svc');assert(grantWatch);grantWatch.cb({enabled:false});assert.equal(h.ctx.isWorkspaceAdmin(h.profiles.svc),false);assert.equal(h.ctx.loggedOut,1);
  h=harness();h.data['serviceAdminAccess/svc']={enabled:false};await h.ctx.DB.login('testbot','proof');assert.equal(h.ctx.isWorkspaceAdmin(h.profiles.svc),false);assert(!h.subscriptions.some(s=>s.p==='weeklyProfitRecaps'));
  assert.equal(h.subscriptions.length,0,'blocked service does not subscribe to member workspace');
  h.data['serviceAdminAccess/svc']={enabled:true,loginKey:'testbot'};
  assert.equal(h.ctx.isWorkspaceAdmin(h.profiles.svc),false,'enabling a grant requires a new authenticated login');
  h=harness();h.ctx.rawGet=async p=>{if(p==='serviceAdminAccess/svc')throw Error('denied');return h.data[p]??null;};await h.ctx.DB.login('testbot','proof');assert.equal(h.ctx.isWorkspaceAdmin(h.profiles.svc),false);
  console.log('PASS authenticated grant loading, full-scope subscriptions, denied reads and live revocation');
  h=harness();
  vm.runInContext(between('function needsServiceSignIn(','function showServiceSignIn('),h.ctx);
  h.data['authSessions/anon']={userUid:'svc',idKey:'testbot',proof:'old'};
  const read=h.ctx.rawGet;
  h.ctx.rawGet=async path=>{
    if(path==='serviceAdminAccess/svc'&&h.data['authSessions/anon'].proof!=='current')throw Error('permission_denied');
    return read(path);
  };
  const expired=await h.ctx.DB.restoreSession('svc');
  assert(h.ctx.needsServiceSignIn(expired));
  assert.equal(h.subscriptions.length,0);
  assert.equal(h.ctx.unlocked,false);
  assert(!h.ctx.needsServiceSignIn(h.profiles.ic));
  const current=await h.ctx.DB.login('testbot','current');
  assert(!h.ctx.needsServiceSignIn(current));
  assert.equal(h.ctx.isServiceWorkspaceAdmin(current),true);
  assert.equal(h.ctx.unlocked,true);
  console.log('PASS old password session requires fresh sign-in, current login opens privileged workspace');
  h=harness();
  h.data['authSessions/anon']={userUid:'svc',idKey:'testbot'};
  h.ctx.window.__adminOff=true;
  let grantReads=0;
  const restoreGet=h.ctx.rawGet;
  h.ctx.rawGet=async p=>{
    if(p==='serviceAdminAccess/svc'&&++grantReads===1)throw Error('temporary failure');
    return restoreGet(p);
  };
  h.ctx.me=await h.ctx.DB.restoreSession('svc');
  assert.equal(grantReads,2);
  assert.equal(h.run('isFounder(me)'),true);
  assert(h.subscriptions.some(s=>s.p==='weeklyProfitRecaps'));
  console.log('PASS restored service session recovers after one failed grant read, despite saved admin-off preference');

  h=harness();let release;const deferred=new Promise(r=>{release=r;});const get=h.ctx.rawGet;h.ctx.rawGet=p=>p==='users/svc'?deferred:get(p);const pending=h.ctx.DB.login('testbot','proof');await new Promise(r=>setImmediate(r));h.ctx.DB.cancelLogin();release(h.profiles.svc);await assert.rejects(pending,/superseded/);assert.equal(h.ctx.isWorkspaceAdmin(h.profiles.svc),false);
  h=harness();await h.ctx.DB.login('testbot','proof');h.ctx.DB.cancelLogin();assert.equal(h.ctx.isWorkspaceAdmin(h.profiles.svc),false);await h.ctx.DB.login('testbot','proof');await h.ctx.DB.logout();assert.equal(h.ctx.isWorkspaceAdmin(h.profiles.svc),false);
  console.log('PASS cancelled login, account transitions and logout clear service privilege');

  h=harness();h.ctx.me=h.profiles.svc;await h.ctx.DB.changePassword(h.profiles.svc,'new-proof');assert.equal(h.writes.length,2);assert.equal(h.writes[0].p,'privateAuth/byId/testbot/pwHash');assert.equal(h.writes[1].p,'authSessions/anon');assert.equal(h.writes[1].v.proof,'new-proof');assert.equal(h.writes[1].v.userUid,'svc');
  h.writes.length=0;await h.ctx.DB.changePassword(h.profiles.ic,'reset-proof');assert.equal(h.writes.length,1,'resetting somebody else never replaces the actor session');
  h.ctx.setServiceWorkspaceAdminGrant('svc',{enabled:true,loginKey:'testbot'});h.writes.length=0;await assert.rejects(h.ctx.DB.changePassword(h.profiles.admin,'blocked-proof'),/대표/);assert.equal(h.writes.length,0);
  assert(html.includes("const service=me.serviceAccount===true,min=service?12:4;"));assert(html.includes("service&&pw==='0000'"));
  console.log('PASS self password/session proof synchronization, target reset isolation and founder security protection');
  h=harness();h.ctx.ROLE_LABEL={AOP:'AOP',IC:'IC'};h.ctx.me=h.profiles.svc;h.ctx.SURVEY_EXEMPT=[];h.ctx.SURVEYS={IC:{},TL:{}};h.ctx.promotionToken=()=>{throw Error('service must not create survey token');};
  vm.runInContext(line('function isSurveyExempt(')+'\n'+line('const reqSurvey=')+'\n'+line('function buildPromotionInvite(')+'\n'+between('async function ensurePromotionInvite(','function continueLogin('),h.ctx);
  assert.equal(h.ctx.isSurveyExempt('testbot'),true);assert.equal(h.run("reqSurvey('AOP','testbot')"),null);assert.equal(h.ctx.buildPromotionInvite(h.profiles.svc,'AOP','TL'),null);assert.equal(await h.ctx.ensurePromotionInvite(h.profiles.svc),null);assert.equal(h.writes.length,0);
  vm.runInContext(line('function needsFirstField('),h.ctx);assert.equal(h.ctx.needsFirstField(h.profiles.svc),false);
  assert(html.includes("serviceHome?'adminhome'"));assert(html.includes("rolePill.hidden=isServiceAccountProfile(me)"));
  console.log('PASS service has no displayed rank, no personal surveys/first-field onboarding, and defaults to Admin Home');
}
main().catch(e=>{console.error(e);process.exitCode=1;});

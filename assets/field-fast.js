// Workbook origin only. Never send IDs, secrets or Firebase sessions to Hey.
'use strict';
(()=>{
 const HEY='https://presence-pocket-jy-2612.web.app';
 if(parent===window||parent!==top||location.hash||location.search!=='?v=175')return;
 const el=id=>document.getElementById(id);
 const form=el('login'),button=el('loginSubmitBtn');
 const policy='2026-07-17.game-entry-v1',day=86400000;
 let active=null,session=null,services=null,stops=[],expiry=0;
 function read(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}}
 function save(k,v){try{if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,JSON.stringify(v))}catch{}}
 function stop(){
  clearTimeout(expiry);
  for(const off of stops.splice(0))off();
 }
 function emit(q,type,fields={}){
  if(q&&q===active)parent.postMessage({type:'presence.field.'+type,id:q.id,date:q.date,...fields},HEY);
 }
 function error(q,code){
  if(q!==active)return;
  stop();emit(q,'error',{error:code});active=null;
 }
 function login(q,message=''){
  if(q!==active)return;
  stop();session=null;q.verified=false;q.at=0;
  form.hidden=false;button.disabled=false;el('msg').textContent=message;
  el('liPw').value='';emit(q,'login');
 }
 function remembered(){
  const s=read('presence_sess'),at=read('presence_lastauth'),now=Date.now();
  if(read('presence_auth_policy')!==policy||read('presence_remember')!==true||!s?.uid)return null;
  if(![s.t,at].every(t=>Number.isSafeInteger(t)&&t<=now+90000&&now-t<60*day))return null;
  return {uid:s.uid,until:Math.min(s.t,at)+60*day};
 }
 async function connect(){
  const [app,authMod,fb]=await Promise.all(['app','auth','database'].map(name=>import('https://www.gstatic.com/firebasejs/10.12.0/firebase-'+name+'.js')));
  // Same public Web app config and default Auth persistence as index.html.
  const instance=app.initializeApp({
  apiKey: "AIzaSyCYKKnK8myrSM-eip9HEJxYRq_hzpfPUY0",
  authDomain: "presence-team.firebaseapp.com",
  databaseURL: "https://presence-team-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "presence-team",
  storageBucket: "presence-team.firebasestorage.app",
  messagingSenderId: "1056684483470",
  appId: "1:1056684483470:web:1f50113d410b53458d3adf"
});
  const auth=authMod.initializeAuth(instance,{persistence:[authMod.indexedDBLocalPersistence,authMod.browserLocalPersistence,authMod.browserSessionPersistence]});
  // After an interrupted connection, the SDK may prefer JSONP long polling.
  // Keep script-src restricted. Use the allowed secure socket on every restore.
  fb.forceWebSockets();
  const db=fb.getDatabase(instance);
  await auth.authStateReady();
  const ref=p=>fb.ref(db,p);
  return {auth,anon:()=>authMod.signInAnonymously(auth),get:p=>fb.get(ref(p)).then(s=>s.val()),set:(p,v)=>fb.set(ref(p),v),
   on:(p,cb,bad)=>fb.onValue(ref(p),s=>cb(s.val()),bad)};
 }
 function roster(q,d){
  if(active!==q)return;
  if(!d)return error(q,'missing');
  if(d.error||d.date!==q.date)return error(q,'check');
  const rows=d.names??[],age=Date.now()-d.at;
  if(!Number.isSafeInteger(d.at)||age>=300000||age< -90000)return error(q,'stale');
  if(!Array.isArray(rows)||rows.length!==d.count||rows.length>240||rows.some(n=>typeof n!=='string'||!n||n.length>36||/[\r\n]/.test(n)))return error(q,'check');
  if(d.at<q.at)return;
  q.at=d.at;
  emit(q,'result',{rows,at:d.at,warnings:!!d.warnings});
 }
 function observe(q,svc,uid,au){
  if(q!==active)return;
  const denied=()=>login(q,'로그인 상태와 지점 명단 조회 권한을 확인해 주세요.');
  // All three subscriptions must succeed before any row leaves this frame.
  // Firebase rechecks the day rule on connection and on source updates.
  let owner=false,allowed=false,received=false,pending;
  function flush(){
   if(q!==active)return;
   if(owner&&allowed&&!q.verified){q.verified=true;emit(q,'verified')}
   if(owner&&allowed&&received){
    if(session.signIn){
     const {remember,t}=session.signIn;
     save('presence_auth_policy',policy);save('presence_remember',remember);
     save('presence_sess',remember?{uid,t}:null);if(remember)save('presence_lastauth',t);
     delete session.signIn;
    }
    received=false;roster(q,pending);pending=null;
   }
  }
  function watch(path,fn){
   if(q!==active||!form.hidden)return;
   const off=svc.on(path,v=>{
    if(q!==active||!form.hidden)return;
    if(svc.auth.currentUser?.uid!==au||Date.now()>=session?.until)return denied();
    fn(v);
   },()=>{if(q===active&&form.hidden)denied()});
   if(q===active&&form.hidden)stops.push(off);else off();
  }
  expiry=setTimeout(denied,Math.max(1,Math.min(session.until-Date.now(),1800000)));
  watch('authSessions/'+au+'/userUid',v=>{if(v!==uid)return denied();owner=true;flush()});
  watch('users/'+uid+'/mustChangePw',v=>{if(v===true)return denied();allowed=true;flush()});
  watch('fieldSetupLive/days/'+q.date,d=>{received=true;pending=d;flush()});
 }
 async function start(q){
  const s=session?.until>Date.now()?session:remembered();
  if(!s)return login(q);
  emit(q,'checking');
  const svc=await (services??=connect());
  if(q!==active)return;
  if(!svc.auth.currentUser)return login(q);
  session=s;observe(q,svc,s.uid,svc.auth.currentUser.uid);
 }
 // Use exactly the workbook login contract. Only the original workbook backend receives the proof.
 function hash(s){let h=5381;for(const c of(s||''))h=((h<<5)+h+c.charCodeAt(0))>>>0;return h.toString(36)}
 function authKey(id){return String(id||'').trim().toLowerCase().replace(/[.#$\/\[\]]/g,'_');}
 form.onsubmit=e=>e.preventDefault();
 form.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();button.click()}};
 button.onclick=async e=>{
  e.preventDefault();
  const q=active,name=el('liId').value.trim();
  if(!q||button.disabled||!name||!el('liPw').value)return;
  const proof=hash(el('liPw').value);el('liPw').value='';
  const key=authKey(name.replace(/^t\s*e\s*s\s*t\s*b\s*o\s*t$/i,'testbot'));
  button.disabled=true;el('msg').textContent='확인하고 있습니다…';emit(q,'checking',{login:true});
  try{
   const svc=await (services??=connect());
   if(q!==active)return;
   const au=svc.auth.currentUser||(await svc.anon()).user;
   if(q!==active)return;
   const uid=await svc.get('loginIndex/'+key);
   if(q!==active)return;
   if(!uid)throw Error('denied');
   await svc.set('authSessions/'+au.uid,{idKey:key,userUid:uid,proof,createdAt:Date.now()});
   if(q!==active)return;
   const remember=el('liRemember').checked,t=Date.now();
   session={uid,until:t+1800000,once:!remember,signIn:{remember,t}};
   form.hidden=true;form.reset();
   observe(q,svc,uid,au.uid);
  }catch(e){
   if(q!==active)return;
   if(/network|import|fetch|timeout/i.test(e?.message||'')){services=null;error(q,'network')}
   else login(q,'로그인 정보와 조회 권한을 확인해 주세요.');
  }
 };
 addEventListener('storage',e=>{
  if(e.key===null||['presence_sess','presence_auth_policy','presence_lastauth','presence_remember'].includes(e.key)){
   session=null;if(active)error(active,'denied');
  }
 });
 addEventListener('message',e=>{
  const m=e.data;
  if(e.origin!==HEY||e.source!==parent||!m)return;
  if(m.type==='presence.field.stop'&&m.id===active?.id){active=null;stop();return}
  if(m.type!=='presence.field.query'||!/^[a-f0-9-]{36}$/.test(m.id)||!/^20\d\d-\d\d-\d\d$/.test(m.date)||!Number.isFinite(Date.parse(m.date))||new Date(m.date).toISOString().slice(0,10)!==m.date)return;
  stop();form.hidden=true;
  if(session?.once||session?.signIn)session=null;
  const q=active={id:m.id,date:m.date,at:0};
  start(q).catch(()=>{services=null;error(q,'network')});
 });
 addEventListener('pagehide',()=>{active=null;session=null;stop()});
 try{void localStorage.length}catch{el('policy').textContent='이 화면에서 로그인 유지 · 최대 30분'}
 el('liRemember').checked=read('presence_remember')!==false;
 parent.postMessage({type:'presence.field.init'},HEY);
})();

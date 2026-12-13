// Only the Hey Presence setup request can activate this embedded view.
// The workbook authenticates locally. Never forward a profile or credential.
'use strict';
(()=>{
 const hey='https://presence-pocket-jy-2612.web.app';
 if(window===parent||parent!==top||location.search!=='?open=fieldinline&v=174'||location.hash)return;
 document.documentElement.classList.add('field-inline');
 const style=document.createElement('style');
 style.textContent=`
 html.field-inline,html.field-inline body{margin:0!important;padding:0!important;height:auto!important;min-height:0!important;background:#fff!important;overflow:auto!important}
 html.field-inline body>*:not(#authGate){display:none!important}
 html.field-inline #authGate:not(.hidden){display:block!important;position:static!important;min-height:0!important;padding:0!important;background:none!important;overflow:auto!important}
 html.field-inline #authGate .auth-card,html.field-inline #authGate .auth-box{margin:0!important;border:none!important;padding:0 4px!important;box-shadow:none!important;width:100%!important;max-width:none!important;background:none!important}
 html.field-inline #authGate :is(.auth-logo,.auth-tabs,.auth-foot){display:none!important}
 html.field-inline #authGate input:not([type=checkbox]){box-sizing:border-box!important;color:#1f3937!important;background:#f6f9fc!important;border:1px solid #cfdce8!important;border-radius:12px!important;font-size:16px!important;min-height:45px!important}
 html.field-inline #authGate .field{margin:8px 0!important}
 html.field-inline #authGate .auth-remember .tx{color:#495968!important;font-size:13px!important}
 html.field-inline #authGate .auth-remember .box{background:#184f44!important}
 html.field-inline #authGate .auth-remember input:not(:checked)+.box{background:white!important}
 html.field-inline #authGate .field label{color:#223643!important}
 html.field-inline #authGate #authMsg{color:#993427!important;font-size:14px!important;line-height:1.45!important;white-space:normal!important}
 html.field-inline #authGate #loginSubmitBtn{border-radius:13px!important;box-shadow:none!important;background:#154b40!important;color:#fff!important;min-height:46px!important}
 html.field-inline #authGate :is(.auth-card,.auth-box)::before,html.field-inline #authGate :is(.auth-card,.auth-box)::after{display:none!important}
 `;
 document.head.append(style);
 let memory=null,storage=false;
 try{storage=!!window.localStorage}catch{}
 let ready=false,request=null,started=false,alive=true;
 const emit=(type,extra={})=>{
  if(alive&&request)parent.postMessage({type:'presence.field.'+type,id:request.id,date:request.date,...extra},hey);
 };
 const finish=payload=>{
  document.getElementById('authView').replaceChildren();
  const keep=!storage&&!!memory&&payload.error!=='network';
  emit('result',{...payload,keep});
  started=false;request=null;if(!keep)alive=false;
 };
 function promptLogin(reason){
  if(!alive)return;
  memory=null;
  authState.view='login';renderAuth();
  const id=document.getElementById('liId'),pw=document.getElementById('liPw');
  id.setAttribute('aria-label','워크북 아이디');pw.setAttribute('aria-label','워크북 비밀번호');
  if(!storage){
   document.querySelector('#authGate .auth-remember .tx').textContent='이 화면을 사용하는 동안 로그인 유지';
   document.getElementById('liRemember').checked=true;
  }
  id.autocapitalize='none';id.spellcheck=false;
  id.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();pw.focus()}};
  const button=document.getElementById('loginSubmitBtn');
  button.textContent='인증하고 명단 보기';
  button.onclick=async()=>{
   if(!alive||button.disabled)return;
   const name=id.value.trim();
   if(!name||!pw.value){authMsg('아이디와 비밀번호를 입력해 주세요','err');return}
   setLoginBusy(true);emit('checking');
   try{
    const proof=hash(pw.value);pw.value='';
    const u=await authWithin(DB.login(isTestName_(name)?canonBot(name):name,proof),14500,'field sign in');
    if(!alive)return;
    if(!u)throw Error('denied');
    const remember=document.getElementById('liRemember').checked;
    lsSet('presence_auth_policy',AUTH_POLICY_VERSION);lsSet('presence_remember',remember);
    if(remember&&!storage)memory={uid:u.uid,t:Date.now()};
    if(remember){lsSet('presence_sess',{uid:u.uid,t:Date.now()});lsSet('presence_lastauth',Date.now())}
    else lsDel('presence_sess');
    finish(u.field);
   }catch(e){
    DB.cancelLogin();if(!alive)return;
    setLoginBusy(false);button.textContent='인증하고 명단 보기';
    authMsg(/timeout|network/i.test(e?.message||'')?'연결이 지연됐습니다. 다시 시도해 주세요.':'로그인 정보와 지점 명단 조회 권한을 확인해 주세요.','err');
    emit('login');
   }
  };
  pw.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();button.click()}};
  if(reason)authMsg(reason,'err');
  emit('login');
 }
 async function begin(){
  if(!ready||!request||started||!alive)return;
  started=true;emit('checking');
  if(!(await waitForFirebaseReady(10000)))return finish({error:'network'});
  const s=lsGet('presence_sess'),at=lsGet('presence_lastauth'),now=Date.now();
  const fresh=t=>Number.isSafeInteger(t)&&t<=now+90000&&now-t<SESSION_DAYS*86400000;
  const reusable=memory&&now-memory.t<1800000;
  if(reusable||rememberPref()&&lsGet('presence_auth_policy')===AUTH_POLICY_VERSION&&s?.uid&&fresh(s.t)&&fresh(at)){
   try{
    const u=await authWithin(DB.restoreSession(reusable?memory.uid:s.uid),11500,'field restore');
    if(u)return finish(u.field);
   }catch(e){
    DB.cancelLogin();
    if(/timeout|network/i.test(e?.message||''))return finish({error:'network'});
    return promptLogin('로그인 상태와 지점 명단 조회 권한을 확인해 주세요.');
   }
  }
  promptLogin();
 }
 // Firebase rules enforce the active owner / active testbot grant on every read.
 async function readDay(uid,get){
  if(!alive||!started||!request)throw Error('inactive');
  const date=request.date;
  if(await get('users/'+uid+'/mustChangePw')===true||!alive)throw Error('denied');
  const d=await get('fieldSetupLive/days/'+date);
  let field={error:'check'};
  if(!d)field={error:'missing'};
  else if(d.date===date&&!d.error){
   const rows=d.names??[];
   if(!Number.isSafeInteger(d.at)||Date.now()-d.at>300000||d.at>Date.now()+90000)field={error:'stale'};
   else if(Array.isArray(rows)&&rows.length===d.count&&rows.length<=240&&rows.every(v=>typeof v==='string'&&v&&v.length<=36&&!/[\r\n]/.test(v))){
    field={rows,at:d.at,warnings:!!d.warnings};
   }
  }
  return {uid,field};
 }
 window.addEventListener('message',e=>{
  const m=e.data;
  if(!alive||request||e.origin!==hey||e.source!==parent||m?.type!=='presence.field.query')return;
  if(!/^[a-f0-9-]{36}$/.test(m.id)||!/^20\d\d-\d\d-\d\d$/.test(m.date)||!Number.isFinite(Date.parse(m.date))||new Date(m.date).toISOString().slice(0,10)!==m.date)return;
  request={id:m.id,date:m.date};
  begin().catch(()=>finish({error:'network'}));
 });
 window.addEventListener('pagehide',()=>{alive=false;request=null});
 window.PresenceInlineField=Object.freeze({readDay,boot(){
  ready=true;
  parent.postMessage({type:'presence.field.init'},hey);
  begin().catch(()=>finish({error:'network'}));
 }});
})();

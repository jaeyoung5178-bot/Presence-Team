// The only receiver is an active request from the paired Hey Presence window.
// No roster in a URL, referrer, local storage, telemetry, or an unauthenticated response.
(()=>{
 'use strict';
 const hey='https://presence-pocket-jy-2612.web.app';
 let teardown=()=>{};
 function start({get,allowed}){
  const q=new URLSearchParams(location.search);
  if(q.get('open')!=='fieldsetup'||location.hash||q.getAll('date').length!==1)return;
  teardown();
  const date=q.get('date'), id=q.get('request')||'';
  if(!/^20\d\d-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)return;
  const parent=/^[a-f0-9-]{36}$/.test(id)?window.opener:null;
  const modal=document.createElement('dialog');
  modal.setAttribute('aria-label','셋업인원');
  modal.style.cssText='box-sizing:border-box;width:min(93vw,440px);padding:26px;border:1px solid #d4c7aa;border-radius:25px;background:#fffaf0;color:#154634;box-shadow:0 18px 72px #112e2740';
  modal.innerHTML='<small style="font-weight:800;letter-spacing:2px;color:#527761">PRESENCE　/　FIELD</small><h2 style="margin:14px 0">지점 전체 셋업인원</h2><div role="status"></div><pre style="white-space:pre-wrap;font:700 17px/1.9 system-ui;overflow-wrap:anywhere;user-select:text"></pre><div style="display:flex;gap:7px;flex-wrap:wrap"><button hidden>명단 복사</button><button hidden>다시 조회</button><button>닫기</button></div>';
  const [copy,retry,done]=modal.querySelectorAll('button'),status=modal.querySelector('[role=status]'),pre=modal.querySelector('pre');
  [copy,retry,done].forEach((b,i)=>b.style.cssText='border-radius:13px;min-height:43px;padding:9px 15px;font-weight:750;cursor:pointer;border:1px solid #b5c9ba;'+(i?'background:#f3f5ea;color:#174b37':'background:#174b37;color:white'));
  status.textContent='접근 권한과 최신 시트 확인 중…';
  document.body.append(modal);modal.showModal();
  let active=true,linked=false,payload=null,sent=false;
  const live=()=>active&&allowed();
  const send=()=>{
    if(!parent||parent.closed||!linked||!payload||sent||!active)return;
    if(payload.rows&&(!live()||Date.now()-payload.at>300000))payload={error:'stale'};
    sent=true;
    parent.postMessage({type:'presence.field.result',id,date,...payload},hey);
  };
  const receive=e=>{
    if(!parent||e.origin!==hey||e.source!==parent||e.data?.id!==id)return;
    if(e.data.type==='presence.field.receive'){linked=true;send()}
    if(e.data.type==='presence.field.ack'&&sent){teardown();window.close()}
  };
  const expire=setTimeout(()=>teardown(),240000);
  const revoke=setInterval(()=>{if(payload?.rows&&!live())teardown()},1500);
  teardown=()=>{
   if(!active)return;
   active=false;clearInterval(revoke);clearTimeout(expire);window.removeEventListener('message',receive);
   window.removeEventListener('pagehide',teardown);
   payload=null;pre.textContent='';modal.remove();
  };
  modal.oncancel=()=>teardown();window.addEventListener('pagehide',teardown);
  if(parent&&!parent.closed){window.addEventListener('message',receive);parent.postMessage({type:'presence.field.ready',id,date},hey)}
  done.onclick=()=>{teardown();if(parent&&!parent.closed)window.close()};
  retry.onclick=()=>location.reload();
  copy.onclick=async()=>{
   if(!live()||!payload?.rows||Date.now()-payload.at>300000){teardown();return}
   try{await navigator.clipboard.writeText(pre.textContent);copy.textContent='복사 완료'}
   catch{status.textContent='명단을 길게 눌러 복사해 주세요.'}
  };
  const fail=code=>{
    if(!active)return;
    status.textContent=({denied:'조회 권한 또는 로그인 상태를 확인해 주세요.',missing:'해당 날짜의 주간 탭이 없거나 조회 범위를 벗어났습니다.',check:'날짜 중복 또는 시트 합계를 확인해 주세요.',stale:'시트 동기화가 지연되고 있습니다. 잠시 후 다시 확인해 주세요.'})[code];
    payload={error:code};retry.hidden=false;send();
  };
  if(!allowed()){fail('denied');return}
  Promise.resolve().then(()=>get('fieldSetupLive/days/'+date)).then(d=>{
    if(!live())return fail('denied');
    if(!d)return fail('missing');
    if(d.error||d.date!==date)return fail('check');
    if(!Number.isSafeInteger(d.at)||Date.now()-d.at>300000||d.at>Date.now()+90000)return fail('stale');
    const rows=d.names??[];
    if(!Array.isArray(rows)||rows.length!==d.count||rows.length>240||rows.some(v=>typeof v!=='string'||!v||v.length>36||/[\r\n]/.test(v)))return fail('check');
    const blocks=[];for(let i=0;i<rows.length;i+=5)blocks.push(rows.slice(i,i+5).join(' '));
    pre.textContent=[+date.slice(5,7)+'/'+(+date.slice(8))+' 필드인원',blocks.join('\n')||'체크된 인원이 없습니다.','('+rows.length+'명)'].join('\n\n');
    status.textContent='지점 전체 · '+new Date(d.at).toLocaleTimeString('ko-KR',{timeZone:'Asia/Seoul'})+' 동기화'+(d.warnings?' · 이름 확인 필요':'');
    copy.hidden=false;retry.hidden=false;
    payload={at:d.at,rows,warnings:Number(d.warnings)||0};send();
  }).catch(()=>fail('denied'));
 }
 window.PresenceFieldSetup={start,close:()=>teardown()};
})();

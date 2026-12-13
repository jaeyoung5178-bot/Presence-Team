(function(root){
'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const pad=n=>String(n).padStart(2,'0');
const today=()=>new Date(Date.now()+32400000).toISOString().slice(0,10);
const shift=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
function week(d){
  const from=shift(d,-((new Date(d+'T00:00:00Z').getUTCDay()+6)%7));
  return {from,to:shift(from,6),weekly:true};
}
const empty=()=>({booked:0,show:0,or:0,pr:0});
const teams={presence:'Presence',fuse:'FUSE',youngwave:'YOUNG WAVE',unassigned:'소속 확인'};
const channels={carrot:'당근마켓',alba:'알바몬',heaven:'알바천국',local:'동네알바',unknown:'채널 미확인'};
const directions={IN:'IN',OUT:'OUT',unknown:'방향 미확인'};
const add=(v,row)=>{
  for(const k of ['booked','show','or','pr'])v[k]+=row[k];
  return v;
};
const teamOf=r=>Object.hasOwn(teams,r.team)?r.team:'unassigned';
const channelOf=r=>Object.hasOwn(channels,r.channel)?r.channel:'unknown';
const directionOf=r=>Object.hasOwn(directions,r.direction)?r.direction:'unknown';
const inScope=(r,group,channel,direction)=>(!group||teamOf(r)===group)&&(!channel||channelOf(r)===channel)&&(!direction||directionOf(r)===direction);
const scoped=r=>inScope(r,group,channel,direction)&&(!person||r.uid===person);
function groupAdd(map,id,name,r){
  if(!map.has(id))map.set(id,{uid:id,name,...empty()});
  add(map.get(id),r);
}
const rate=v=>v.booked?(100*v.show/v.booked).toFixed(1)+'%':'—';
function report(data,{from,to,weekly=false,uid='',allowed=null,team:group='',channel='',direction=''}){
  if(allowed!==null&&!Array.isArray(allowed))return null;
  if(!data?.success||!from||!to||from>to)return null;
  const months=data.months||[];
  if(!months.some(m=>m>=from.slice(0,7)&&m<=to.slice(0,7)))return null;
  let partial=false;
  for(let m=from.slice(0,7);m<=to.slice(0,7);){
    if(!months.includes(m))partial=true;
    const d=new Date(m+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+1);m=d.toISOString().slice(0,7);
  }
  const team=new Map(Object.entries(data.staff||{}).filter(([id])=>(!uid||uid===id)&&(!allowed||allowed.includes(id)))
    .map(([id,name])=>[id,{uid:id,name,...empty()}]));
  if((uid||allowed)&&!team.size)return null;
  const total=empty(),days={},byTeam=new Map(),byChannel=new Map(),byDirection=new Map(),byPair=new Map(),seen=new Set();
  for(const r of data.days||[]){
    const k=weekly?r.day:r.month;
    if(k<from||k>to||!team.has(r.uid)||!inScope(r,group,channel,direction))continue;
    const t=teamOf(r),c=channelOf(r),d=directionOf(r);
    seen.add(r.uid);
    groupAdd(byTeam,t,teams[t],r);
    groupAdd(byChannel,c,channels[c],r);
    groupAdd(byDirection,d,directions[d],r);
    groupAdd(byPair,JSON.stringify([t,r.uid,c,d]),teams[t]+' · '+team.get(r.uid).name+' · '+channels[c]+' · '+directions[d],r);
    add(total,r);add(team.get(r.uid),r);
    add(days[r.day]||(days[r.day]=empty()),r);
  }
  return {total,days,partial,rows:[...team.values()].filter(x=>!(group||channel)||seen.has(x.uid)),
    teams:[...byTeam.values()],channels:[...byChannel.values()],directions:[...byDirection.values()],breakdown:[...byPair.values()]};
}
const stamp=t=>new Date(t+32400000).toISOString().slice(5,16).replace('T',' ');
const stale=d=>d?.failed||!d?.success||Date.now()-d.success>600000;
function status(d){
  return !d?.success?(d?.failed?'동기화 실패':'연결 대기'):(d.failed?'동기화 실패 · 이전 자료':stale(d)?'갱신 지연':'동기화 완료')+' · '+stamp(d.success)+' KST';
}
function rank(rows,key){
  const score=r=>key==='rate'?(r.booked?r.show/r.booked:-1):(r[key]??-1);
  let pos=0;
  return [...rows].sort((a,b)=>score(b)-score(a)||b.booked-a.booked||a.name.localeCompare(b.name,'ko'))
    .map((r,i,arr)=>{if(!i||score(arr[i-1])!==score(r))pos=i+1;return {...r,rank:score(r)>0?pos:0}});
}
const symbols=[
  '<rect x="3.5" y="5" width="17" height="16" rx="4"/><path d="M8 3v4m8-4v4M4 10h16m-12 5h3"/>',
  '<circle cx="9" cy="7" r="4"/><path d="M2 21v-2a7 6 0 0 1 10-6m1 4 3 3 6-7"/>',
  '<path d="M4 19 20 4"/><circle cx="6.5" cy="6.5" r="3"/><circle cx="17.5" cy="17.5" r="3"/>',
  '<path d="M12 21v-7c0-5-7-3-7-8V3m7 11c0-5 7-3 7-8V3M2 6l3-3 3 3m8 0 3-3 3 3"/>',
  '<path d="M3 7h17m-4-4 4 4-4 4M21 17H4m4-4-4 4 4 4"/>'
];
const icon=i=>'<svg class="iv-symbol" aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+symbols[i]+'</svg>';
const labels=['부킹','쇼업','쇼업률','OR','PR'];
const vals=v=>[v.booked,v.show,rate(v),v.or,v.pr];
const cells=v=>vals(v).map(n=>'<td>'+esc(n)+'</td>').join('');
function table(r,key='booked',label='팀원'){
  return '<div class="iv-scroll"><table><thead><tr><th>'+label+'</th>'+labels.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+
    rank(r.rows,key).map(x=>'<tr><th><i class="iv-rank r'+x.rank+'">'+(x.rank||'·')+'</i>'+esc(x.name)+'</th>'+cells(x)+'</tr>').join('')+
    '</tbody><tfoot><tr><th>합계</th>'+cells(r.total)+'</tr></tfoot></table></div>';
}
let live,detail,audit,account,host,timer,expiry,denied=false,seq=0,off=[],filters={},options={};
function subtable(r,collection,title){
  return table({rows:r[collection],total:r.total},'booked',title);
}
function slices(r){
  return '<div class="iv-grid iv-split"><section class="iv-card"><h3>팀별 실적</h3>'+subtable(r,'teams','팀')+'</section><section class="iv-card"><h3>유입 채널</h3>'+subtable(r,'channels','채널')+'</section></div><details class="iv-card iv-drill"><summary>방향별 실적 · IN / OUT</summary>'+subtable(r,'directions','방향')+'</details>';
}
function channelStrip(report){
  const hits=new Map(report.channels.map(c=>[c.uid,c]));
  return '<div class="iv-sources" aria-label="채널별 부킹 및 쇼업">'+Object.entries(channels).filter(([k])=>k!=='unknown'||hits.has(k)||channel===k).map(([k,name])=>{
    const v=hits.get(k)||empty(),selected=k===channel;
    return '<button type="button" class="iv-source iv-source-'+k+'" data-source="'+k+'" aria-pressed="'+selected+'" aria-label="'+name+' 부킹 '+v.booked+' 쇼업 '+v.show+'"><i aria-hidden="true"></i><span><b>'+name+'</b><span>부킹 <strong>'+v.booked+'</strong> · 쇼업 <strong>'+v.show+'</strong></span></span></button>';
  }).join('')+'</div>';
}
function drill(r){
  return '<details class="iv-card iv-drill"><summary>팀 · 팀원 · 채널 · 방향별 상세</summary>'+subtable(r,'breakdown','팀 / 팀원 / 채널 / 방향')+'</details>';
}
let month='',day='',weekly=false,person='',group='',channel='',direction='',sort='booked';
function clearRecap(id){
  delete filters[id];
  document.getElementById(id)?.replaceChildren();
}
function canRead(){return !!account&&options.admin===true&&(!options.check||options.check(account)===true)}
function recap(id,scope){
  if(!canRead()){clearRecap(id);return}
  filters[id]=scope;
  const el=document.getElementById(id);if(!el)return;
  const savedOpen=!!el.querySelector('details[open]');
  const r=report(live,scope);
  const range=scope.from+(scope.from===scope.to?'':' – '+scope.to);
  el.innerHTML='<section class="iv-card"><div class="iv-flex"><strong>리쿠르팅 · '+(scope.teamLabel?'우리 팀 '+(scope.weekly?'주간':'월간')+' · ':'')+esc(range)+'</strong><small>'+status(live)+'</small></div>'+
    (r?'<p>부킹 '+r.total.booked+' · 쇼업 '+r.total.show+' · '+rate(r.total)+' · OR '+r.total.or+' / PR '+r.total.pr+(r.partial?' · 일부 월 누락':'')+'</p>'+table(r)+slices(r)+drill(r):'<p>해당 기간의 연동 자료가 없습니다.</p>')+'</section>';
  if(savedOpen&&el.querySelector('details'))el.querySelector('details').open=true;
}
function slides(pptx,scope){
  if(!canRead())return false;
  const r=report(live,scope);
  if(!r)return false;
  for(const [label,list] of [['팀원',r.rows],['팀',r.teams],['채널',r.channels],['방향',r.directions]]){
  const rows=rank(list,'booked');if(!rows.length)continue;
  for(let i=0;i<Math.max(1,rows.length);i+=10){
    const slide=pptx.addSlide();slide.background={color:'161E26'};
    function write(text,x,y,w,size,color='F2EFE8'){
      slide.addText(String(text),{x,y,w,h:.36,fontFace:'Noto Sans KR',fontSize:size,color,margin:0,fit:'shrink',bold:true});
    }
    write('리쿠르팅   /   '+scope.from+' – '+scope.to,.65,.45,12,23);
    write(status(live)+(r.partial?' · 일부 월 누락':'')+'     |     인터뷰로그 · 월 탭 기준',.65,1,12,12,'A2ABB9');
    const line=(v,n,color)=>v.forEach((x,j)=>write(x,j?3.6+(j-1)*1.5:.7,1.6+n*.46,j?1.46:2.85,14,color));
    line([label,...labels],0,'8AE05C');
    rows.slice(i,i+10).forEach((row,n)=>line([row.name,...vals(row)],n+1));
    line(['전체 합계',...vals(r.total)],11,'8AE05C');
  }
  }
  return true;
}
function calendar(r,scope){
  const start=weekly?scope.from:month+'-01';
  const count=weekly?7:new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).getUTCDate();
  const offset=weekly?0:(new Date(start).getUTCDay()+6)%7;
  let html='<div class="iv-days">'+[...'월화수목금토일'].map(d=>'<small>'+d+'</small>').join('')+'<span></span>'.repeat(offset);
  for(let i=0;i<count;i++){
    const d=shift(start,i),v=r.days[d]||empty();
    html+='<button data-day="'+d+'" aria-pressed="'+(d===day)+'" aria-label="'+d+' 부킹 '+v.booked+' 쇼업 '+v.show+'" class="'+(d===today()?'now ':'')+(v.show?'done':'')+'">'+Number(d.slice(-2))+
      '<b>'+(v.booked?v.booked+' <em>✓'+v.show+'</em>':'·')+'</b></button>';
  }
  const v=r.days[day]||empty();
  return html+'</div><p class="iv-pick">'+day.slice(5)+'　부킹 '+v.booked+'　✓ 쇼업 '+v.show+'　OR '+v.or+' / PR '+v.pr+'</p>';
}
function chart(r,scope){
  const bars=[];
  for(let i=0;i<(weekly?7:5);i++){
    const v=empty();
    for(const [d,counts] of Object.entries(r.days)){
      if(weekly?d===shift(scope.from,i):Math.floor((+d.slice(-2)-1)/7)===i)add(v,counts);
    }
    if(!weekly&&i===4&&new Date(month+'-01').getUTCMonth()===1&&!Object.keys(r.days).some(d=>+d.slice(-2)>28))continue;
    bars.push({...v,label:weekly?'월화수목금토일'[i]:[1,8,15,22,29][i]+'일~'});
  }
  const max=Math.max(1,...bars.map(b=>b.booked));
  return '<div class="iv-chart">'+bars.map(v=>'<div><small>'+v.booked+' / '+v.show+'</small><div><i style="height:'+v.booked/max*100+'%"></i><i style="height:'+v.show/max*100+'%"></i></div>'+v.label+'</div>').join('')+'</div>';
}
function upcoming(){
  const now=new Date(Date.now()+32400000).toISOString(),date=now.slice(0,10);
  const list=(live.days||[]).filter(d=>d.day>=date&&d.booked>d.show&&scoped(d)).sort((a,b)=>a.day.localeCompare(b.day));
  const sum=list.filter(d=>d.day===date).reduce((n,d)=>n+d.booked-d.show,0);
  const slots=detail?.success===live.success?detail.slots||[]:null;
  const shown=slots?slots.filter(s=>s.day>=date&&scoped(s)).sort((a,b)=>(a.day+(a.time||'99')).localeCompare(b.day+(b.time||'99'))):list;
  return '<h3>오늘과 다가오는 면접 <em>'+sum+'건 · 오늘</em></h3><small>오늘 이후 쇼업 미체크 · 전체 기간</small>'+
    (shown.slice(0,6).map(s=>'<div class="iv-row"><time>'+s.day.slice(5)+' '+(slots?esc(s.time||'미정'):'')+'</time><b>'+esc(live.staff?.[s.uid])+'</b><em>'+(s.count||s.booked-s.show)+'건</em></div>').join('')||'<p>예정된 면접이 없습니다.</p>');
}
function receiveSummary(value){
  live=value?{...value,days:value.days||[]}:null;
  options.onData?.();
  openRequestedReminders();
}
function paint(){
  if(!canRead()){if(account)stop();return}
  for(const [id,s] of Object.entries(filters))recap(id,s);
  if(!host)return;
  const expanded=[...host.querySelectorAll('details')].map(d=>d.open);
  const focus=host.contains(document.activeElement)?document.activeElement:null;
  const selector=focus?.dataset.filter?'[data-filter="'+focus.dataset.filter+'"]':focus?.type==='date'?'input[type=date]':null;
  const past=options.archive?.();
  const links=(past?'<details class="iv-card"><summary>내 이전 수기 기록 · 집계 제외</summary>'+past+'</details>':'')+(options.links||'');
  if(!live?.success){
    host.innerHTML='<div class="iv-card iv-hero"><small>INTERVIEW LOG</small><h2>리쿠르팅</h2><p>'+(denied?'조회 권한 또는 연결을 확인해 주세요.':status(live)+' · 동기화 전에는 수치를 표시하지 않습니다.')+'</p></div>'+links;return;
  }
  if(!live.months.includes(month)&&!weekly){month=live.months.includes(today().slice(0,7))?today().slice(0,7):live.months.at(-1);day=today().startsWith(month)?today():month+'-01'}
  if(person&&!Object.hasOwn(live.staff||{},person))person='';
  const scope=weekly?week(day):{from:month,to:month};
  const values=live.days||[];
  const teamKeys=[...new Set(values.map(teamOf))],channelKeys=Object.keys(channels);
  if(group&&!teamKeys.includes(group))teamKeys.push(group);
  const members=Object.entries(live.staff||{}).filter(([id])=>!group||values.some(d=>d.uid===id&&teamOf(d)===group));
  if(person&&!members.some(([id])=>id===person))person='';
  const r=report(live,{...scope,uid:person,team:group,channel,direction});
  const context=report(live,{...scope,uid:person,team:group,direction});
  const heading=[teams[group],person&&live.staff[person],channels[channel],directions[direction]].filter(x=>typeof x==='string'&&x).join(' · ');
  const opts=(arr,selected)=>arr.map(([v,l])=>'<option value="'+esc(v)+'" '+(selected===v?'selected':'')+'>'+esc(l)+'</option>').join('');
  const recent=(live.recent||[]).filter(e=>live.staff?.[e.uid]&&scoped(e)).slice(0,6);
  const title=weekly?scope.from+' ~ '+scope.to:month.replace('-','년 ')+'월';
  host.innerHTML=`<header class="iv-hero iv-card"><small>INTERVIEW LOG　 /　 PRESENCE</small><h2>리쿠르팅</h2>
    <p class="iv-welcome">함께할 동료를 만나는 곳</p>
    <span class="iv-sync ${stale(live)?'warn':''}" role="status">${status(live)}</span></header>
    ${options.remind?'<div class="iv-reminder"><button type="button" data-remind><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-8l-6 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/><path d="M8 9h8M8 12h5"/></svg>오늘 면접 리마인드 ↗</button><small>내 허브 일정 · 문자 앱에서 직접 전송</small></div>':''}
    <div class="iv-flex iv-tools"><div><button data-mode="month" aria-pressed="${!weekly}">월간</button><button data-mode="week" aria-pressed="${weekly}">주간</button></div>
    ${weekly?'<input aria-label="주간 기준일" type="date" value="'+day+'">':'<select aria-label="월 선택" data-filter="month">'+opts(live.months.map(m=>[m,m.replace('-','년 ')+'월']),month)+'</select>'}
    <select aria-label="팀 선택" data-filter="team">${opts([['','모든 팀'],...teamKeys.map(k=>[k,teams[k]])],group)}</select>
    <select aria-label="팀원 선택" data-filter="person">${opts([['','모든 팀원'],...members],person)}</select>
    <select aria-label="채널 선택" data-filter="channel">${opts([['','모든 채널'],...channelKeys.map(k=>[k,channels[k]])],channel)}</select>
    <select aria-label="방향 선택" data-filter="direction">${opts([['','모든 방향'],...Object.entries(directions)],direction)}</select></div>
    <p class="iv-period">${esc(heading||"팀 전체")}　·　${title}　·　${weekly?'면접일 기준':'월 탭 기준'}${r?.partial?' · 일부 월 누락':''}</p>`;
  if(!r){host.insertAdjacentHTML('beforeend','<p>해당 주의 월 탭이 없습니다.</p>');return}
  const v=r.total;
  const countDirection=k=>r.directions.find(d=>d.uid===k)?.booked||0;
  host.insertAdjacentHTML('beforeend',`<div class="iv-kpis">${['부킹','쇼업','쇼업률','OR / PR','IN / OUT'].map((l,i)=>'<div class="iv-card">'+icon(i)+'<small>'+l+'</small><strong>'+[v.booked,v.show,rate(v),v.or+' / '+v.pr,countDirection('IN')+' / '+countDirection('OUT')][i]+'</strong></div>').join('')}</div>
    <div class="iv-source-title"><h3>모집 채널</h3><small>채널을 눌러 필터 적용 · 다시 누르면 전체</small></div>
    ${channelStrip(context)}
    <div class="iv-grid"><section class="iv-card iv-calendar"><h3>체크 캘린더</h3><small>부킹 수　<em>✓ 쇼업 O</em> · 날짜를 눌러 확인</small>${calendar(r,scope)}</section>
    <section class="iv-card"><h3>활동 추이</h3><small class="iv-legend"><span>부킹</span><span>쇼업</span></small>${chart(r,scope)}
    <p>OR/PR 미분류 ${v.booked-v.or-v.pr}건 · 방향 미확인 ${countDirection('unknown')}건 · 쇼업과 OR/PR은 별도 집계</p></section></div>
    ${slices(r)}
    <section class="iv-card"><div class="iv-flex"><h3>팀원 리더보드</h3><select data-filter="sort" aria-label="순위 기준">${opts([['booked','부킹 순'],['show','쇼업 순'],['rate','쇼업률 순']],sort)}</select></div>${table(r,sort)}</section>${drill(r)}
    <div class="iv-grid"><section class="iv-card">${upcoming()}</section>
    <section class="iv-card"><h3>최근 체크</h3><small>전체 기간 · 동기화 간 순증 기준</small>
    ${recent.map(e=>'<div class="iv-row"><time>'+stamp(e.at)+'</time><b>'+esc(live.staff?.[e.uid]||'이전 팀원')+'</b><em>'+(e.booked?'부킹 +'+e.booked:'')+(e.show?' ✓ 쇼업 +'+e.show:'')+'</em></div>').join('')||'<p>첫 동기화 이후 변경 내역이 표시됩니다.</p>'}</section></div>
    <details class="iv-card"><summary>집계 기준 및 연결 정보</summary><p>부킹은 유효한 면접 행 수, 쇼업은 O 체크 수, 쇼업률은 쇼업 ÷ 부킹입니다. OR/PR은 해당 열의 구분값입니다. 모집 채널은 A열의 당근마켓, 알바몬, 알바천국, 동네알바만 인정합니다. INBOUND 열의 IN과 OUT은 방향별로 구분하고, MO 조직 코드는 제외합니다. 빈칸이나 다른 값도 부킹에 한 번 포함하고 해당 항목은 미확인으로 표시합니다. 원본 인터뷰로그에서 수정하면 자동 반영됩니다. 이전 수기 기록은 합산하지 않습니다.</p>
    ${audit?.success===live.success?'<p>관리자 검증 · '+month+' 명단 불일치 '+(audit.excluded?.[month]??'—')+'건<br>전체 탭 · 날짜 오류 '+audit.skipped+' · 중복 '+audit.duplicates+' · 다른 월 면접 '+audit.offMonth+'</p>':''}</details>${links}`);
  host.querySelectorAll('details').forEach((d,i)=>d.open=!!expanded[i]);
  if(selector)host.querySelector(selector)?.focus({preventScroll:true});
}
let reminderUntil=0;
function openRequestedReminders(){
  if(!reminderUntil)return;
  if(!canRead()||!options.remind||Date.now()>reminderUntil){reminderUntil=0;return}
  if(!live?.success)return;
  reminderUntil=0;
  options.remind();
}
function requestReminders(){
  if(!canRead()||!options.remind)return false;
  reminderUntil=Date.now()+15000;
  openRequestedReminders();
  return true;
}
function stop(){
  reminderUntil=0;
  seq++;for(const fn of off)fn?.();off=[];clearInterval(timer);clearTimeout(expiry);
  if(host){host.onchange=null;host.onclick=null;}
  host?.replaceChildren();for(const id of Object.keys(filters))document.getElementById(id)?.replaceChildren();
  filters={};live=detail=audit=host=account=null;denied=weekly=false;day=month=person=group=channel=direction='';sort='booked';options={};
}
function start(db,user,config={}){
  if(!user?.uid||user.status!=='active'||config.admin!==true||(config.check&&!config.check(user.uid))){stop();return}
  if(account===user.uid&&!!options.admin===!!config.admin&&options.until===config.until)return;
  stop();account=user.uid;const token=seq;
  host=document.getElementById('interviewBoard');options=config;
  if(!host){stop();return}
  host.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.hasAttribute('data-remind')){requestReminders();return}
    if(b.dataset.source){
      channel=channel===b.dataset.source?'':b.dataset.source;paint();
      host.querySelector('[data-source="'+b.dataset.source+'"]')?.focus({preventScroll:true});return;
    }
    if(b.dataset.day)day=b.dataset.day;
    else if(b.dataset.mode){weekly=b.dataset.mode==='week';month=day.slice(0,7)}
    else return;
    paint();if(b.dataset.mode){host.querySelector('[data-mode="'+b.dataset.mode+'"]')?.focus({preventScroll:true});return}host.querySelector('[data-day="'+day+'"][aria-pressed=true]')?.focus({preventScroll:true});
  };
  host.onchange=e=>{
    const x=e.target;
    if(x.dataset.filter==='team'){group=x.value;person=''}
    if(x.dataset.filter==='channel')channel=x.value;
    if(x.dataset.filter==='direction')direction=x.value;
    if(x.dataset.filter==='person')person=x.value;
    if(x.dataset.filter==='sort')sort=x.value;
    if(x.dataset.filter==='month'){month=x.value;day=month+'-01'}
    if(x.type==='date'&&x.value){day=x.value;month=day.slice(0,7)}
    paint();
  };
  const subscribe=(key,set)=>{
    if(token!==seq)return;
    const cancel=db.on('interviewActivity/'+key,v=>{
      if(token!==seq)return;
      if(!canRead()){stop();return}
      set(v);paint();
    },()=>{
      if(token!==seq)return;
      const node=host,onDenied=options.onDenied;
      stop();
      if(node)node.textContent='관리자 권한과 연결을 다시 확인해 주세요.';
      onDenied?.();
    });
    if(token===seq)off.push(cancel);else cancel?.();
  };
  subscribe('summary',v=>{denied=false;receiveSummary(v)});
  if(config.admin){subscribe('schedule',v=>detail=v);subscribe('audit',v=>audit=v)}
  if(token!==seq)return;
  const expire=()=>{
    if(token!==seq)return;
    if(!canRead()){
      const onExpired=options.onExpired;
      stop();onExpired?.();return;
    }
    if(Number.isFinite(options.until)&&options.until>Date.now())
      expiry=setTimeout(expire,Math.min(2147483647,options.until-Date.now()+5));
  };
  expire();
  if(token!==seq)return;
  timer=setInterval(()=>{if(!canRead()||!host?.contains(document.activeElement))paint()},60000);paint();
}
root.InterviewBoard={start,stop,requestReminders,clearRecap,refresh:paint,recap,report,week,rate,rank,slides,summary:scope=>canRead()?report(live,scope):null};
})(globalThis);

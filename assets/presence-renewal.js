/* Presence approved Christmas workspace, 2026-12-05.
 * The existing database, authorization, recap engines and garden remain owners.
 * Approved decorations use transparent artwork; business data retains its owners.
 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const E = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const W = window.PresenceWorkspace, C = window.PresenceWorkspaceCore;
  if (!W || !C) return;
  const version = '20261205.6';
  const art = 'assets/presence-christmas-garland-cutout-20261205.png';
  let homeDate = '', analyticsKind = 'week', analyticsDate = '', managerKind = 'weekly', managerDate = '', session = '', queued = false, initialized = false;
  let localPreview = false, dialogReturn = null, moreOpen = false, drawSequence = 0;
  let managerDownload = null, downloadEpoch = 0;
  const feedback={uid:'',owner:'',epoch:0,watches:new Map(),sources:new Map(),phase:new Map(),people:[],query:'',team:'',kind:'',range:'7',from:'',to:'',limit:30,filtersOpen:false,open:new Set()};
  const actor = () => typeof me === 'undefined' ? null : me;
  const workspaceAdmin = user => {try{return !!user&&user.status==='active'&&(typeof window.PresenceAdminAccess?.isAdmin==='function'?window.PresenceAdminAccess.isAdmin(user)===true:user.uid==='admin')&&typeof isFounder==='function'&&isFounder(user);}catch(error){return false;}};
  const service = () => workspaceAdmin(actor()) && window.PresenceAdminAccess?.isService?.(actor()) === true;
  const role = () => window.__previewRole || actor()?.role || 'IC';
  const trainer = () => ['TL','AOP','OP','O'].includes(role());
  const managerAllowed = () => !!actor() && actor().status === 'active' && !window.__previewRole && typeof isTlHomeUser === 'function' && isTlHomeUser(actor());
  const feedbackAllowed = () => !!actor() && actor().status==='active' && !window.__previewRole && !window.__adminOff && typeof isFounder==='function' && isFounder(actor());
  const today = () => C.dateKey();
  const visible = tab => typeof tabVisible === 'function' && tabVisible(tab);
  const format = (value, digits = 0) => value == null ? '—' : Number(value).toLocaleString('ko-KR', {maximumFractionDigits:digits});
  const short = value => value.slice(5).replace('-', '.');
  const iconPaths = {box:'M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10',site:'M21 21l-5-5M18 10a7 7 0 1 0-14 0 7 7 0 0 0 14 0',result:'M5 20V11M12 20V4M19 20V8',note:'M5 3h14v18H5zM8 8h8M8 12h8M8 16h4',book:'M12 5C9 3 5 3 2 4v15c4-1 7-1 10 1 3-2 6-2 10-1V4c-3-1-7-1-10 1v15',calendar:'M5 5h14v16H5zM8 2v6M16 2v6M5 10h14',check:'M20 11v1a8 8 0 1 1-5-7M8 11l4 4 9-10',people:'M16 21v-3a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v3M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8M17 4a4 4 0 0 1 0 7M22 21v-3a4 4 0 0 0-3-4',news:'M3 8v8h5l10 4V4L8 8zM8 16l2 6'};
  const icon = key => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+(iconPaths[key]||iconPaths.note)+'"/></svg>';
  Object.assign(iconPaths,{download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',home:'M3 10l9-7 9 7M5 9v12h14V9M9 21v-8h6v8',refresh:'M20 7v5h-5M4 17v-5h5M6 6a8 8 0 0 1 13 2M18 18a8 8 0 0 1-13-2'});
  const button = (label, action, value = '', cls = '') => '<button type="button" class="'+cls+'" data-rn="'+action+'" data-value="'+E(value)+'"'+(cls.includes('rn-inactive')?' disabled aria-disabled="true"':'')+(label==='‹'?' aria-label="이전 기간"':label==='›'?' aria-label="다음 기간"':'')+'>'+label+'</button>';
  const sprite = (name, cls = '') => name==='holly'?'<span class="rn-art rn-art-holly '+cls+'" aria-hidden="true"><svg viewBox="0 0 66 55"><path fill="#2e653f" d="M31 31C17 30 13 18 2 17l7-5-1-9 9 4 7-7c-1 12 11 16 7 31Z"/><path fill="#477d49" d="M34 31c1-14 14-16 16-29l5 8 9 1-6 8 5 8c-13-3-16 9-29 4Z"/><path d="m12 12 20 22M54 14 34 34" stroke="#b4b47b" stroke-width="1.3"/><g fill="#b82132" stroke="#8c1829" stroke-width=".6"><circle cx="28" cy="36" r="6"/><circle cx="39" cy="34" r="6"/><circle cx="34" cy="44" r="6"/></g><g fill="#f3a4a0"><circle cx="26" cy="34" r="1.5"/><circle cx="37" cy="32" r="1.5"/><circle cx="32" cy="42" r="1.5"/></g></svg></span>':'<span class="rn-art rn-art-'+name+' '+cls+'" aria-hidden="true"><img src="'+(name==='tree'?'assets/presence-christmas-tree-cutout-20261205.png':art)+'" alt="" draggable="false"></span>';
  const message = text => '<p class="rn-empty">'+E(text)+'</p>';
  function markup(el, html) { if (el && el.innerHTML !== html) el.innerHTML = html; }
  function go(tab) { if (visible(tab)) goTab(tab); else toast('현재 계정의 열람 권한을 확인해 주세요.'); }
  function stats(range) { return C.aggregate(state.sales || {}, service()?Object.values(state.users||{}).filter(u=>u&&u.status==='active'&&!isRosterExcludedAccount(u)&&!isDeparted(u.name)).map(u=>u.name):[actor().name], range.start, range.cutoff, typeof saleEntryCountsAsWork === 'function' ? saleEntryCountsAsWork : undefined); }
  function period(kind, selected) {
    const date = C.validDate(selected) && selected <= today() ? selected : today();
    if (kind !== 'quarter') return C.reportPeriod(kind, date);
    const year = Number(date.slice(0,4)), month = Number(date.slice(5,7)), q = Math.floor((month-1)/3)*3+1;
    const start = year+'-'+String(q).padStart(2,'0')+'-01';
    const shift = n => C.dateKey(new Date(Date.UTC(year, q-1+n, 1, 3)));
    const end = C.add(shift(3),-1), previousStart = shift(-3), previousEnd = C.add(start,-1), elapsed = Math.round((C.parse(date)-C.parse(start))/86400000);
    const isCurrent = today() >= start && today() <= end;
    return {kind,start,end,cutoff:end<today()?end:today(),previousStart,previousEnd,previousCutoff:isCurrent?[C.add(previousStart,elapsed),previousEnd].sort()[0]:previousEnd,isCurrent};
  }
  function shift(kind, date, amount) {
    if (kind !== 'quarter') return C.shiftPeriod(kind,date,amount);
    const r = period(kind,date); return C.dateKey(new Date(Date.UTC(+r.start.slice(0,4), +r.start.slice(5,7)-1+amount*3,1,3)));
  }
  function rangeLabel(r) { return r.start.replaceAll('-','.')+' — '+r.end.replaceAll('-','.'); }
  function ownLearning() { return W.data.learning[actor()?.uid] || {}; }
  function readNote(id) { try { return JSON.parse(ownLearning()[id]?.note || '{}'); } catch (_) { return {}; } }
  async function saveNote(id, value, done = true) {
    const u = actor(); if (!u || u.status !== 'active' || window.__previewRole || localPreview) throw Error(localPreview?'로컬 검수에서는 실제 기록을 저장하지 않습니다.':'현재 계정에서는 저장할 수 없습니다.');
    if (!window.__firebaseReady || typeof DB === 'undefined') throw Error('서버 연결 후 다시 저장해 주세요.');
    const record = {status:done?'done':'learning', note:JSON.stringify(value), updatedAt:Date.now()};
    if(record.note.length>2000)throw Error('기록은 전체 2,000자 이내로 적어주세요.');
    await DB.set('workspaceLearning/'+u.uid+'/'+id, record);
    if (actor()?.uid !== u.uid) throw Error('계정이 변경되었습니다. 다시 확인해 주세요.');
    W.data.learning[u.uid] = W.data.learning[u.uid] || {}; W.data.learning[u.uid][id] = record; queue();
  }
  const canDownloadRecap = () => managerAllowed() && typeof prcCanReadRecapMaterials === 'function' && prcCanReadRecapMaterials(actor());
  const latestRecapMonth = () => prcLatestPayMonth(today());
  // Only an approved TL's current team projection can populate the home list.
  let pendingAccess=null;
  function clearPendingAccess(){
    const prev=pendingAccess;pendingAccess=null;prev?.off?.();
    $('rnRecapPending')?.replaceChildren();
  }
  function homePendingSession(month){
    const team=recapStudioScopedTeam(actor());
    const key=()=>JSON.stringify([actor()?.uid,actor()?.role,month,window.__recapStudioReadGeneration,recapStudioScopedTeam(actor()),state.recapStudioTeam?.roster]);
    if(pendingAccess?.key===key())return pendingAccess;
    clearPendingAccess();
    const current=pendingAccess={key:key(),phase:'loading',ticket:0};
    const valid=()=>pendingAccess===current&&curTab==='home'&&canDownloadRecap()&&current.key===key();
    current.off=DB.on('tlWorkspaceMembers/'+team,async()=>{
      if(!valid())return;
      const ticket=++current.ticket;current.phase='loading';current.session=null;queue();
      try{
        const scope=await prcCaptureMaterials(month,month,'',key);
        if(!valid()||ticket!==current.ticket)return;
        scope.sync();current.session=scope;current.phase='ready';
      }catch(e){if(!valid()||ticket!==current.ticket)return;current.phase='error';}
      queue();
    },()=>{if(valid()){current.ticket++;current.session=null;current.phase='error';queue();}});
    return current;
  }
  function pendingWeeks(weeks){
    if(!weeks.length)return '';
    const first=weeks[0],last=weeks[weeks.length-1];
    return (weeks.length>1&&last-first+1===weeks.length?first+'~'+last:weeks.join('·'))+'주차';
  }
  function homePendingHTML(){
    const month=latestRecapMonth(),title=Number(month.slice(5))+'월 리캡 미작성';
    const panel=(body,count='')=>'<aside id="rnRecapPending" aria-live="polite" aria-atomic="true"><div class="rn-pending-head">'+E(title)+(count!==''?'<b class="'+(count?'rn-open':'')+'">'+count+'명</b>':'')+'</div>'+body+'</aside>';
    const hint=message=>panel('<span class="rn-pending-hint">'+E(message)+'</span>');
    if(state.teamWeeklySalesError||state.recapStudioError)return hint('기록 확인이 필요해요');
    if(!prcPendingRecapReady())return hint('기록 확인 중…');
    const scope=workspaceAdmin(actor())?null:homePendingSession(month);
    if(scope?.phase==='loading')return hint('우리 팀 확인 중…');
    if(scope?.phase==='error')return hint('팀 권한을 확인해 주세요');
    const result=prcPendingRecapMembers(month,scope?.session);
    if(!result)return hint('팀 권한을 확인해 주세요');
    if(result.future||result.beforeFirstFriday)return hint('첫 리캡 작성일 전이에요');
    if(!result.eligible)return hint('아직 작성 대상이 없어요');
    if(!result.pending.length)return panel('<span class="rn-pending-hint">모두 한 번 이상 작성했어요</span>',0);
    const names=result.pending.map(u=>'<li><strong>'+E(u.name)+'</strong><span>'+E(pendingWeeks(u.weeks))+'</span></li>').join('');
    return panel('<ul aria-label="한 번도 저장하지 않은 팀원과 해당 주차">'+names+'</ul>',result.pending.length);
  }
  function taskItems() {
    const downloads=canDownloadRecap()?[['리캡 다운로드','recap-download','download']]:[];
    if(service())return [
      ['팀원 결과 대리 입력','sale','result'],['전체 실적 조회','profithub','people'],
      ['지난주 팀별 실적','tlmanager','calendar'],['데일리 피드백','dailyfeedback','note'],
      ['리캡센터','recaplab','book'],['TL 업무','tlhome','check'],...downloads
    ];
    return [
      [trainer()?'신입 트레이닝 계획하기':role()==='LR'?'신입 물품 함께 챙겨주기':'물품 체크리스트',trainer()?'plan':'supplies','box'],
      ['사이트 찾기','sites','site'], ['오늘의 결과등록','sale','result'],
      [trainer()?'한줄 트레이닝 후기':'한줄 필드후기','journal','note'],
      [trainer()?'트레이닝 연구':role()==='LR'?'COD 연구하기':'COD 기초 배우기',trainer()||role()==='LR'?'research':'learnhub','book'],
      ['주간리캡 작성하기','recaplab','calendar'],
      ...(window.PresenceICInbox?.allowed()?[['신입 설문자료 열람','ic-survey','note']]:[]),...downloads
    ];
  }
  function tasksHTML() {
    const status=key=>{
      if(['supplies','plan','journal','research'].includes(key)){
        const record=ownLearning()[key+'-'+today()];
        return record?.status==='done'?'작성 완료':record?'작성 중':'';
      }
      if(!service()&&key==='sale'&&(localPreview||window.__presenceWorkspaceBaseReady?.sales===true)){
        const record=typeof saleRecordFor==='function'?saleRecordFor(actor().name,today()):Object.values(state.sales||{}).find(r=>r?.name===actor().name&&r.date===today());
        return (typeof saleEntryIsRecorded==='function'?saleEntryIsRecorded(record):!!record)?'등록 완료':'';
      }
      return '';
    };
    return '<section id="rnTasks" class="rn-card"><h2>'+icon('check')+''+(service()?'팀 운영':'오늘 내가 해야 할 일')+'</h2>'+sprite('holly','rn-card-holly')+'<nav class="rn-tasks" aria-label="'+(service()?'팀 운영':'역할별 오늘 할 일')+'" >'+taskItems().map(([label,key,shape])=>{const saved=status(key);const item=button(icon(shape)+'<span class="rn-task-copy"><span>'+E(label)+'</span>'+(saved?'<small>'+E(saved)+'</small>':'')+'</span>','task',key,(key==='recaplab'?'rn-primary':'')+(saved?' rn-task-saved':''));return key==='recap-download'?'<div class="rn-recap-row">'+item+homePendingHTML()+'</div>':item;}).join('')+'</nav></section>';
  }
  function chartHTML(range) {
    const labels=['월','화','수','목','금','토','일'], points=labels.map((label,i)=>{
      const d=C.add(range.start,i),p=C.add(range.previousStart,i),current=d<=range.cutoff?stats({start:d,cutoff:d}):null,old=stats({start:p,cutoff:p});return {label,current,old};
    });
    const max=Math.max(1,...points.flatMap(p=>[p.current?.sales||0,p.old.sales]));
    return '<figure class="rn-chart"><figcaption><span><i></i>이번 주</span><span><i></i>지난주</span></figcaption><div class="rn-chart-bars">'+points.map(p=>'<div class="rn-chart-day" aria-label="'+p.label+'요일, 이번 주 '+(p.current?.days?p.current.sales+'건':'미입력')+', 지난주 '+(p.old.days?p.old.sales+'건':'미입력')+'"><div class="rn-pair"><span title="이번 주 '+(p.current?.sales||0)+'건" style="height:'+((p.current?.sales||0)/max*85)+'px"></span><span title="지난주 '+p.old.sales+'건" style="height:'+(p.old.sales/max*85)+'px"></span></div><small>'+p.label+'</small></div>').join('')+'</div></figure>';
  }
  function weekControls(date) {
    const r=period('week',date),current=r.start===C.monday(today());
    return '<div class="rn-week-controls">'+button('‹','home-shift','-1','rn-icon-button')+'<strong>'+(current?'이번 주':'선택 주')+' · '+short(r.start)+' — '+short(r.end)+'</strong>'+button('›','home-shift','1','rn-icon-button'+(current?' rn-inactive':''))+'<label class="rn-calendar" title="주차 선택">'+icon('calendar')+'<input type="date" id="rnHomeDate" aria-label="성과 조회 주차 선택" value="'+r.start+'" max="'+today()+'"></label></div>';
  }
  function metricsHTML(s) { return '<dl class="rn-metrics"><div><dt>'+icon('calendar')+'필드</dt><dd>'+format(s.days)+'<small>일</small></dd></div><div><dt>'+icon('note')+'결과</dt><dd>'+format(s.sales)+'<small>건</small></dd></div><div><dt>'+icon('result')+'평균</dt><dd>'+format(s.avg,2)+'</dd></div></dl>'; }
  function performanceHTML() {
    const r=period('week',homeDate),ready=localPreview||window.__presenceWorkspaceBaseReady?.sales===true;
    return '<section id="rnPerformance" class="rn-card"><header class="rn-card-head"><h2>'+icon('result')+''+(service()?'전체 팀 성과':'이번 주 나의 성과')+'</h2><span class="rn-live">● '+(ready?'실시간':'연결 중')+'</span>'+button('더보기','analytics','','rn-link')+'</header>'+weekControls(homeDate)+(ready?metricsHTML(stats(r))+chartHTML(r):message('성과 기록을 불러오고 있어요.'))+'</section>';
  }
  function newsHTML() {
    const items=Array.isArray(state.notices)?[...state.notices].sort((a,b)=>Number(b.t)-Number(a.t)).slice(0,2):[];
    return '<section id="rnNews" class="rn-card"><header class="rn-card-head"><h2>'+icon('news')+'팀 소식</h2><span class="rn-stocking" aria-hidden="true">♧</span>'+button('전체 보기','task','notice','rn-link')+'</header><div class="rn-news-list">'+(items.length?items.map((n,i)=>button('<span class="rn-news-icon">'+icon(i?'news':'calendar')+'</span><span class="rn-news-copy"><span class="rn-news-title"><em class="'+(i?'rn-team':'')+'">'+(i?'TEAM':'NOTICE')+'</em><strong>'+E(n.title||'팀 소식')+'</strong></span><span class="rn-news-body">'+E(String(n.body||'사진과 자세한 내용을 확인하세요.').replace(/<[^>]+>/g,'').slice(0,100))+'</span></span><time>'+E(new Date(Number(n.t)||Date.now()).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric'}))+'</time>','task','notice','rn-news-row')).join(''):message('새로운 팀 소식이 등록되면 여기에 표시됩니다.'))+'</div></section>';
  }
  function valuesHTML() { return '<footer id="rnValues"><strong>'+icon('people')+'Presence Core Values</strong><span>HAPPY</span><b>·</b><span>TOGETHER</span><b>·</b><span>EVERYONE</span><b>·</b><span>CHANGE</span>'+sprite('holly','rn-footer-holly')+'</footer>'; }
  function drawHome() {
    const u=actor(),root=$('workspaceHome'); if (!u||!root) return;
    markup($('workspaceHomeGreeting'),'<div class="rn-greeting-copy"><p class="rn-season-label">CHRISTMAS WITH PRESENCE</p><h1><span>'+E(u.name)+'님,</span> 안녕하세요</h1><p>오늘도 함께, 한 걸음씩.</p></div><time>'+icon('calendar')+E(new Date().toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric',weekday:'long'}))+'</time>'+sprite('garland','rn-header-garland'));
    markup(root,tasksHTML()+performanceHTML()+newsHTML()+valuesHTML());
    root.dataset.renewal=version;
    const garden=$('workspaceHomeGarden');
    if(garden&&!garden.querySelector('#rnGardenMore')) garden.insertAdjacentHTML('beforeend',button('정원 크게 보기','task','garden','rn-garden-more').replace('<button ','<button id="rnGardenMore" '));
    if(garden){let summary=$('rnGardenSummary');if(!summary){summary=document.createElement('div');summary.id='rnGardenSummary';garden.appendChild(summary);}const snap=W.gardenSnapshot();if(snap.ready){const total=Math.max(0,Number(snap.total)||0),next=Math.max(100,Math.ceil((total+1)/100)*100),pct=Math.min(100,Math.round(total/next*100));markup(summary,'<p>함께 가꾼 기록 <strong>'+format(total)+'회</strong></p><div class="rn-garden-progress"><span role="progressbar" aria-label="다음 성장 이정표" aria-valuemin="0" aria-valuemax="'+next+'" aria-valuenow="'+total+'"><i style="width:'+pct+'%"></i></span><b>'+pct+'%</b></div>');}else markup(summary,message(snap.error?'정원 연결을 확인해 주세요.':'정원 기록을 연결하고 있어요.'));}
  }
  function dialog(title,body) {
    let d=$('rnDialog'); if(!d){d=document.createElement('dialog');d.id='rnDialog';d.setAttribute('aria-labelledby','rnDialogTitle');document.body.appendChild(d);d.addEventListener('close',()=>dialogReturn?.focus?.({preventScroll:true}));d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}});}
    if(!d.open)dialogReturn=document.activeElement;
    d.innerHTML='<header class="rn-dialog-head"><h2 id="rnDialogTitle">'+E(title)+'</h2>'+button('×','close','','rn-icon-button')+'</header><div class="rn-dialog-body">'+body+'</div>';
    if(!d.open)d.showModal();return d;
  }
  function fieldsHTML(labels,values={}) { return labels.map(([key,label])=>'<label>'+E(label)+'<textarea name="'+key+'" maxlength="1000" required rows="2" placeholder="한 줄로 편하게 남겨주세요.">'+E(values[key]||'')+'</textarea></label>').join(''); }
  function formFooter() { return '<p class="rn-hint">본인과 기존에 지정된 리더·관리자의 열람 범위를 따릅니다.</p><p class="rn-save-status" role="status" aria-live="polite"></p><button type="submit" class="rn-primary">저장하기</button>'; }
  function openMonthlyDownload(year){
    const current=today().slice(0,7),last=prcMonthShift(current,-1);
    year=year||Number(last.slice(0,4));
    const tab=curTab,uid=actor().uid,tag=workspaceAdmin(actor())?'Presence 전체':tlHomeConfig(actor()).teamName;
    const months=Array.from({length:12},(_,i)=>year+'-'+String(i+1).padStart(2,'0'));
    const d=dialog('리캡 다운로드','<p style="margin:0 0 16px">'+E(tag)+' · 관리용 PPT</p><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;text-align:center;align-items:center"><button type="button" data-year="-1" aria-label="이전 해">‹</button><strong>'+year+'년</strong><button type="button" data-year="1" aria-label="다음 해" '+(year>=Number(current.slice(0,4))?'disabled':'')+'>›</button>'+
      months.map((m,i)=>'<button type="button" data-month="'+m+'" '+(m>current?'disabled':'')+'>'+(i+1)+'월</button>').join('')+'</div><p style="min-height:44px;margin-top:16px" role="status">월을 누르면 바로 다운로드합니다.</p>');
    d.style.margin='auto';
    const status=d.querySelector('[role=status]');
    const controls=d.querySelectorAll('[data-year],[data-month]');
    for(const el of controls){
      el.style.cssText='min-height:48px;border-radius:12px;font-size:16px;font-weight:700;border:1px solid #d1dcd4;background:#fff;color:#204839;cursor:pointer';
      if(el.disabled)el.style.opacity='.36';
      if(el.dataset.month===last)el.style.cssText+=';background:#184938;color:white';
      el.onclick=async()=>{
        if(!canDownloadRecap()||actor().uid!==uid){d.close();return;}
        if(el.dataset.year)return openMonthlyDownload(year+Number(el.dataset.year));
        const month=el.dataset.month;
        const selected=()=>d.open&&el.isConnected&&uid===actor()?.uid&&curTab===tab&&canDownloadRecap()?month:'';
        if(!selected())return;
        const active=[...controls].filter(b=>!b.disabled);
        active.forEach(b=>b.disabled=true);
        status.textContent=prcMonthLabel(month)+' 팀 기록을 확인하고 있어요…';
        try{
          const artifact=await exportProfitRecapPpt('team','lab',{month,selection:selected,prepareOnly:true});
          await artifact.validate();artifact.sync();
          if(!selected()||!artifact.blob?.size)throw Error('팀과 월을 다시 선택해 주세요.');
          const url=URL.createObjectURL(artifact.blob),link=document.createElement('a');
          link.href=url;link.download=artifact.fileName;d.appendChild(link);link.click();link.remove();
          setTimeout(()=>URL.revokeObjectURL(url),60000);
          status.textContent=prcMonthLabel(month)+' PPT 다운로드를 시작했어요.';
        }catch(e){status.textContent=/[가-힣]/.test(e.message)?e.message:'기록을 불러오지 못했어요. 다시 선택해 주세요.';}
        finally{active.forEach(b=>b.disabled=false);}
      };
    }
  }
  function openTask(key) {
    if(key==='ic-survey')return window.PresenceICInbox?.open();
    if(key==='recap-download'){
      if(!canDownloadRecap()){toast('팀 리캡 권한을 다시 확인해 주세요.');queue();return;}
      return openMonthlyDownload();
    }
    if(['supplies','journal','plan','research'].includes(key)&&W.data.learning[actor()?.uid]===undefined){dialog('기록을 연결하고 있어요',message('기존 기록을 확인한 뒤 작성할 수 있습니다. 잠시 후 다시 열어 주세요.')+button('다시 확인','task',key,'rn-primary'));return;}
    const date=today(),id=key+'-'+date,old=readNote(id);
    if(key==='supplies'){
      const names=['조끼','태블릿','ID카드','웰컴팩','후원자 굿즈','콜백싯'];
      dialog(role()==='LR'?'신입 물품 함께 챙겨주기':'물품 체크리스트','<form data-rn-form="supplies"><p class="rn-hint">'+date.replaceAll('-','.')+' · 오늘 준비한 물품을 확인해 주세요.</p>'+(role()==='LR'?'<label>함께 준비한 신입 이름<input name="member" maxlength="60" value="'+E(old.member||'')+'" required></label>':'')+'<div class="rn-checklist">'+names.map((name,i)=>'<label><input type="checkbox" name="item" value="'+i+'" '+(old.items?.includes(String(i))?'checked':'')+'>'+name+'</label>').join('')+'</div>'+formFooter()+'</form>');
    } else if(key==='journal') dialog(trainer()?'한줄 트레이닝 후기':'한줄 필드후기','<form data-rn-form="journal">'+fieldsHTML([['feeling','오늘 소감'],['learning','새롭게 배운 것'],['action','내일 개선하고 싶은 한 가지 액션']],old)+formFooter()+'</form>');
    else if(key==='plan') {
      const members=Object.values(state.users||{}).filter(u=>u.status==='active'&&!u.serviceAccount&&!u.excludeFromRoster&&u.uid!==actor().uid&&(isFounder(actor())||W.canCoach(u.uid)));
      dialog('신입 트레이닝 계획하기',members.length?'<form data-rn-form="plan"><label>트레이닝 대상<select name="member" required>'+members.map(u=>'<option value="'+E(u.uid)+'" '+(old.member===u.uid?'selected':'')+'>'+E(u.name)+'</option>').join('')+'</select></label><fieldset><legend>어떤 부분의 보완이 필요한가요?</legend><div class="rn-plan-options">'+['넘버','스킬','태도'].map((s,i)=>'<label><input name="focus" type="radio" value="'+s+'" '+((old.focus||'스킬')===s?'checked':'')+' required>'+s+'</label>').join('')+'</div></fieldset><label>오늘의 트레이닝 목표<textarea name="goal" maxlength="1000" required>'+E(old.goal||'')+'</textarea></label>'+formFooter()+'</form>':message('연결된 트레이닝 대상이 없습니다. 지정된 팀원 연결을 관리자에게 확인해 주세요.'));
    } else if(key==='research') dialog(trainer()?'트레이닝 연구':'COD 연구하기','<form data-rn-form="research">'+fieldsHTML(trainer()?[['topic','팀원들에게 필요한 토픽 주제는?'],['cod','COD 중 연구할 한 분야는?']]:[['cod','오늘 연구할 COD 분야'],['topic','현장에서 적용해 볼 방법']],old)+formFooter()+'</form>');
    else if(key==='sites'&&!visible('sites')) go('sitesbasic');
    else go(key);
  }
  async function saveForm(form) {
    const b=form.querySelector('[type=submit]'),status=form.querySelector('.rn-save-status'),key=form.dataset.rnForm; if(b.disabled)return;
    const fd=new FormData(form),data=Object.fromEntries(fd.entries()); if(key==='supplies')data.items=fd.getAll('item');
    if(key==='journal'){
      const u=actor(),previous=readNote('journal-'+today()),access=W.data.access?.[u.uid]||{},profile=typeof dossierOf==='function'?dossierOf(u.name)||{}:{};
      Object.assign(data,{feedbackVersion:1,feedbackType:trainer()?'training':'field',authorUid:u.uid,authorName:u.name,authorRole:role(),authorTeam:access.teamName||profile.teamName||'Presence',writtenOn:today(),createdAt:Number(previous.createdAt)>0?Number(previous.createdAt):ownLearning()['journal-'+today()]?null:Date.now()});
    }
    if(key==='plan'&&!Object.values(state.users||{}).some(u=>u.uid===data.member&&(isFounder(actor())||W.canCoach(u.uid)))){status.textContent='트레이닝 대상의 연결 권한을 다시 확인해 주세요.';return;}
    b.disabled=true;status.textContent='저장 중…';
    try{await saveNote(key+'-'+today(),data,key!=='supplies'||data.items.length===6);status.textContent='저장했습니다.';form.dataset.saved='true';b.textContent='저장 완료';setTimeout(()=>{if(b.isConnected){b.disabled=false;b.textContent='저장하기';}},900);}catch(e){status.textContent=e.message||'저장하지 못했습니다. 다시 시도해 주세요.';b.disabled=false;}
  }
  function drawAnalytics() {
    const range=period(analyticsKind,analyticsDate),s=stats(range),prev=stats({start:range.previousStart,cutoff:range.previousCutoff});
    const tabs=Object.entries({day:'일간',week:'주간',month:'월간',quarter:'분기별',year:'연간'}).map(([key,label])=>button(label,'analytics-period',key,analyticsKind===key?'rn-selected':'')).join('');
    const end=range.end<today()?range.end:today(),rows=Object.values(state.sales||{}).filter(e=>e?.name===actor().name&&e.date>=range.start&&e.date<=end).sort((a,b)=>b.date.localeCompare(a.date));
    dialog(service()?'전체 팀 성과':'나의 성과 자세히 보기','<div class="rn-period-tabs" role="group" aria-label="성과 집계 단위">'+tabs+'</div><div class="rn-period-nav">'+button('‹','analytics-shift','-1','rn-icon-button')+'<strong>'+rangeLabel(range)+'</strong>'+button('›','analytics-shift','1','rn-icon-button')+'<label class="rn-date-label">날짜 선택<input type="date" id="rnAnalyticsDate" value="'+(analyticsDate||today())+'" max="'+today()+'"></label></div>'+metricsHTML(s)+'<p class="rn-hint">직전 기간 '+(range.isCurrent?'같은 일수':'전체')+' 대비 결과 '+(s.sales-prev.sales>0?'+':'')+format(s.sales-prev.sales)+'건 · 미입력·NA·랠리는 필드 일수에서 제외합니다.</p>'+(analyticsKind==='week'?chartHTML(range):'')+'<div class="rn-table-scroll"><table><caption>입력된 일별 기록</caption><thead><tr><th>날짜</th><th>결과</th><th>상태</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+E(r.date)+'</td><td>'+format(r.count||0)+'건</td><td>'+E(r.na?'NA':r.rally?'랠리':r.cleared?'취소':'기록됨')+'</td></tr>').join('')+'</tbody></table></div>'+(!rows.length?message('선택한 기간의 기록이 없습니다.'):'')+'<div class="rn-actions">'+button('Profit에서 리캡 작성','task','recaplab','rn-primary')+'</div>');
  }
  function peopleHTML() {
    const people=Object.entries(state.users||{}).filter(([,u])=>u?.status==='active'&&!(typeof isRosterExcludedAccount==='function'?isRosterExcludedAccount(u):u.serviceAccount||u.excludeFromRoster||typeof isTestBot==='function'&&isTestBot(u))).map(([uid,u])=>({...u,uid})).sort((a,b)=>a.name.localeCompare(b.name,'ko'));
    const team=u=>W.data.access?.[u.uid]?.teamName||(typeof dossierOf==='function'?dossierOf(u.name)?.teamName:'')||'Presence';
    const face=u=>{const photo=W.data.profiles?.[u.uid]?.photo;return '<span class="rn-face" aria-hidden="true">'+(safeImage(photo)?'<img src="'+E(photo)+'" alt="" loading="lazy">':E((u.name||'P').slice(0,1)))+'</span>';};
    const member=u=>face(u)+'<span><strong>'+E(u.name)+'</strong><small>'+E(u.serviceAccount?'관리 계정':[team(u),typeof accountRoleLabel==='function'?accountRoleLabel(u):u.role||''].filter(Boolean).join(' · '))+'</small></span>';
    const leadId=W.data.access?.[actor().uid]?.leaderUid,lead=people.find(u=>u.uid===leadId)||people.find(u=>u.uid===actor().uid),children=lead?people.filter(u=>u.uid!==lead.uid&&W.data.access?.[u.uid]?.leaderUid===lead.uid):[];
    const relation=lead&&children.length?'<div class="rn-team-root">'+member(lead)+'</div><div class="rn-team-branches">'+children.slice(0,4).map(u=>'<div>'+member(u)+'</div>').join('')+'</div>'+(children.length>4?'<p class="rn-hint">외 '+(children.length-4)+'명 · 전체 연결은 팀트리에서 확인할 수 있어요.</p>':''):'<div class="rn-team-faces">'+people.slice(0,6).map(u=>'<div>'+face(u)+'<strong>'+E(u.name)+'</strong><small>'+E(u.serviceAccount?'':typeof accountRoleLabel==='function'?accountRoleLabel(u):u.role||'')+'</small></div>').join('')+'</div><p class="rn-hint">팀트리에서 각자의 역할과 연결을 자세히 확인하세요.</p>';
    const albums=[['net','네트워킹 사진','networkalbum'],['act','팀활동 사진','activityalbum']].map(([key,title,tab])=>{
      const items=(Array.isArray(state[key])?state[key]:[]).map((item,index)=>({item,index,src:(item.imgs||[]).find(safeImage)||item.img})).filter(x=>safeImage(x.src)),latest=items.slice(-3).reverse();
      return '<section class="rn-people-album"><header><h2>'+title+'</h2>'+button('앨범 보기','task',tab,'rn-link')+'</header>'+(latest.length?'<div class="rn-photo-strip">'+latest.map(({item,index,src})=>button('<img src="'+E(src)+'" alt="'+E(item.title||title)+'" loading="lazy"><span><strong>'+E(item.title||'함께한 순간')+'</strong><small>'+E(item.by||'')+'</small></span>','photo',key+':'+index)).join('')+'</div>':'<div class="rn-album-empty">'+icon('people')+'<div><strong>함께한 순간을 기다리고 있어요</strong><p>첫 사진과 이야기를 남겨주세요.</p></div>'+button('사진 올리기','upload',key)+'</div>')+'</section>';
    }).join('');
    return '<header class="rn-page-heading"><h1>함께하는 사람들</h1><p>'+people.length+'명의 동료, 함께 쌓아가는 이야기.</p></header><div class="rn-people-overview"><section class="rn-team-preview"><header><h2>우리 팀의 연결</h2>'+button('팀트리 보기','task','teamtree','rn-link')+'</header>'+relation+'</section><section class="rn-people-directory"><header><h2>팀원 둘러보기</h2>'+button('연락처','task','contacts','rn-link')+'</header><div>'+people.slice(0,4).map(u=>'<div class="rn-directory-row">'+member(u)+'</div>').join('')+'</div>'+button('팀원 전체 보기','task','contacts','rn-link')+'</section></div><div class="rn-people-albums">'+albums+'</div>';
  }
  function albumHTML(key) {
    const items=Array.isArray(state[key])?state[key]:[];
    return '<header class="rn-page-heading"><span>PEOPLE / ALBUM</span><h1>'+(key==='net'?'네트워킹 사진':'팀활동 사진')+'</h1><p>우리 팀이 함께 쌓아가는 기록입니다.</p>'+button('사진 올리기','upload',key,'rn-primary')+'</header><div class="rn-album-grid">'+items.map((item,i)=>{const src=(item.imgs||[])[0]||item.img;return '<article class="rn-card">'+(safeImage(src)?'<img src="'+E(src)+'" alt="'+E(item.title||'팀 사진')+'" loading="lazy">':'')+'<h2>'+E(item.title||'함께한 순간')+'</h2><p>'+E(item.by||'')+'</p>'+button('사진 보기','photo',key+':'+i,'rn-link')+'</article>';}).join('')+'</div>'+(!items.length?message('아직 등록된 사진이 없습니다. 첫 순간을 남겨보세요.'):'');
  }
  function safeImage(src) { return /^(https:\/\/|data:image\/(png|jpeg|webp|gif);base64,|assets\/)/i.test(src||''); }
  function drawProgress() {
    const root=$('workspaceLearning');if(!root||root.querySelector('#rnGrowthTools'))return;
    const heading=root.querySelector('.pw-head');if(heading){heading.querySelector('h1').textContent='학습과 트레이닝';heading.querySelector('.pw-sub').textContent='오늘의 학습을 이어가고, 현장에서 실천해 보세요.';}
    const course=root.querySelector('[role=progressbar]')?.closest('.pw-panel'),next=course&&[...course.querySelectorAll('article.pw-row')].find(el=>!el.querySelector('.pw-sub')?.textContent.includes('실천 완료'));
    const focus=document.createElement('section');focus.id='rnGrowthFocus';focus.className='rn-growth-focus';
    if(next){const actions=[...next.querySelectorAll('button')].map((b,i)=>{const clone=b.cloneNode(true);clone.textContent=i===0?'학습 이어가기':'실천 기록';if(i===0)clone.classList.add('pw-primary');return clone.outerHTML;}).join('');focus.innerHTML='<div><p>다음으로 이어갈 학습</p><h2>'+E(next.querySelector('h3')?.textContent||'나의 학습')+'</h2><span>'+E(next.querySelector('p.pw-sub')?.textContent||'')+'</span></div><div class="pw-actions">'+actions+'</div>';}
    else focus.innerHTML='<div><p>학습 실천 완료</p><h2>배운 것을 현장에 이어가세요</h2><span>오늘의 경험을 기록하며 다음 성장을 준비해요.</span></div>'+button('오늘의 후기 남기기','task','journal','rn-primary');
    if(heading)heading.after(focus);else root.prepend(focus);if(course)focus.after(course);
    const tools=document.createElement('section');tools.id='rnGrowthTools';tools.className='rn-growth-tools';tools.innerHTML='<h2>'+E(trainer()?'트레이닝과 팀 성장':role()==='LR'?'COD 연구와 현장 실천':'COD 기초와 현장 실천')+'</h2><div class="rn-actions">'+button('COD 기초 배우기','task','codbasic')+(role()!=='IC'?button(trainer()?'트레이닝 연구':'COD 연구하기','task','research'):'')+(trainer()?button('신입 트레이닝 계획','task','plan'):'')+button(trainer()?'트레이닝 후기':'필드후기 남기기','task','journal')+'</div>';
    (course||focus).after(tools);const promotion=root.querySelector('#pwPersonalPromotion');if(promotion)root.appendChild(promotion);
    const records=Object.entries(ownLearning()).filter(([key])=>/^(journal|plan|research)-/.test(key)).sort((a,b)=>(b[1].updatedAt||0)-(a[1].updatedAt||0)).slice(0,12);
    root.insertAdjacentHTML('beforeend','<section class="rn-card rn-records"><h2>나의 성장 기록</h2>'+records.map(([id,r])=>{let n;try{n=JSON.parse(r.note);}catch(_){n={};}return '<article><time>'+E(id.slice(-10))+'</time><strong>'+E(n.goal||n.topic||n.learning||'성장 기록')+'</strong><p>'+E(n.action||n.cod||'')+'</p></article>';}).join('')+(!records.length?message('후기와 연구를 남기면 여기에 쌓입니다.'):'')+'</section>');
  }
  function basicHTML(kind) {
    if(kind==='sites')return '<header class="rn-page-heading"><span>HOME / SITES</span><h1>사이트 찾기</h1><p>공식 테리토리 목록에서 지역·사이트명·코드를 검색하세요.</p></header><section class="rn-card"><label class="rn-site-search">사이트 검색<input id="rnSiteQuery" type="search" placeholder="예: 인천, 부평역 또는 테리토리 코드" autocomplete="off"></label><div id="rnSiteResults">'+siteResults('인천')+'</div></section>';
    return '<header class="rn-page-heading"><span>PROGRESS / COD</span><h1>COD 기초 배우기</h1><p>현장에서 배운 것을 내 말과 행동으로 익혀요.</p></header><section class="rn-card"><h2>오늘의 기초 학습</h2><p>기본 매뉴얼과 현장 토픽을 읽고, 오늘 시도할 한 가지 행동을 정해보세요.</p><div class="rn-actions">'+button('기초 매뉴얼','task','manual')+button('현장 토픽','task','topics')+(visible('cod')?button('COD 자료 열기','task','cod'):'')+button('배운 것 기록하기','task','journal','rn-primary')+'</div></section>';
  }
  function siteResults(query) {
    const locations=String(window.__TERRI_2026_LOC||'').split('\x1e').map(s=>s.split('\x1f').join(' ')),term=String(query||'').replace(/\s+/g,'').toLowerCase();
    if(!term)return message('지역이나 사이트 이름을 입력해 주세요.');
    const rows=String(window.__TERRI_2026_ROWS||'').split('\n').map(s=>s.split('\t')).filter(r=>r.length>=3&&(String(locations[Number(r[0])]||'')+' '+r[1]+' '+r[2]).replace(/\s+/g,'').toLowerCase().includes(term));
    return '<p class="rn-hint">'+format(rows.length)+'개 검색됨'+(rows.length>60?' · 처음 60개 표시':'')+'</p><div class="rn-site-results">'+rows.slice(0,60).map(r=>'<article><div><strong>'+E(r[1])+'</strong><p>'+E(locations[Number(r[0])]||'')+' · '+E(r[2])+'</p></div><a href="https://map.naver.com/p/search/'+encodeURIComponent((locations[Number(r[0])]||'')+' '+r[1])+'" target="_blank" rel="noopener noreferrer">지도 ↗</a></article>').join('')+'</div>'+(!rows.length?message('검색 결과가 없습니다. 다른 지역이나 이름으로 찾아보세요.'):'');
  }
  function managerPeriodAvailable(r) {
    return managerKind==='monthly' ? r.start.slice(0,7)<=latestRecapMonth() : r.end<today();
  }
  function managerDates() {
    if(managerKind==='monthly'&&!managerDate)return period('month',latestRecapMonth()+'-01');
    const base=managerDate||shift({weekly:'week',monthly:'month',quarterly:'quarter',yearly:'year'}[managerKind],today(),-1);
    const r=period({weekly:'week',monthly:'month',quarterly:'quarter',yearly:'year'}[managerKind],base);return r;
  }
  async function drawManager() {
    const host=$('rnManager');if(!host||!managerAllowed()){host?.replaceChildren();return;}
    const r=managerDates(),kind={weekly:'주간',monthly:'월간',quarterly:'분기별',yearly:'연간'}[managerKind],seq=++drawSequence;
    markup(host,'<header class="rn-page-heading"><span>TL MANAGER</span><h1>'+kind+' 리캡 열람</h1><p>월간 리캡은 최근 급여일이 포함된 달부터 볼 수 있어요.</p></header><div class="rn-period-tabs">'+button('주간리캡 열람','manager-kind','weekly',managerKind==='weekly'?'rn-selected':'')+button('월간리캡 열람','manager-kind','monthly',managerKind==='monthly'?'rn-selected':'')+'</div><section class="rn-card"><div class="rn-period-nav">'+button('‹','manager-shift','-1','rn-icon-button')+'<strong>'+rangeLabel(r)+'</strong>'+button('›','manager-shift','1','rn-icon-button')+button('더보기 '+(moreOpen?'▴':'▾'),'manager-more','','rn-link')+'</div>'+(moreOpen?'<div class="rn-manager-more"><label>다른 월·주차 선택<input type="date" id="rnManagerDate" max="'+(managerKind==='monthly'?today():C.add(today(),-1))+'" value="'+r.start+'"></label><div class="rn-period-tabs">'+Object.entries({weekly:'주간',monthly:'월간',quarterly:'분기별',yearly:'연간'}).map(([key,label])=>button(label,'manager-kind',key,managerKind===key?'rn-selected':'')).join('')+'</div></div>':'')+'<p class="rn-hint">'+(managerKind==='monthly'?'선택한 달의 금요일 급여일 기준입니다. 월중에는 입력된 실적이 달라질 수 있어요.':'마감된 기간의 기록만 표시합니다.')+'</p></section><div id="rnManagerReport" aria-live="polite"></div>');
    const controls=host.querySelector('.rn-card');
    if(controls){controls.insertAdjacentHTML('beforeend','<div id="rnManagerDownload"></div>');paintManagerDownload();}
    const unit={weekly:'week',monthly:'month',quarterly:'quarter',yearly:'year'}[managerKind],nextDate=shift(unit,r.start,1),nextRange=period(unit,nextDate),next=host.querySelector('[data-rn="manager-shift"][data-value="1"]');
    if(next){next.disabled=nextDate>today()||!managerPeriodAvailable(nextRange);next.setAttribute('aria-disabled',String(next.disabled));}
    try{
      if(managerKind==='weekly'){
        if(typeof tlhSubscribe==='function')tlhSubscribe();await ensureTeamWeeklyAssets();
        if(seq!==drawSequence||!managerAllowed()||curTab!=='tlmanager')return;
        const env=teamWeeklyRecapEnv(null,r);if(!env)throw Error('팀 리캡 열람 권한을 확인해 주세요.');
        env.now=C.parse(C.add(r.start,7)).getTime();env.back=()=>go('tlmanager');
        if(service())env.openDay=(member,date)=>{
          if(date<r.start||date>r.end||!env.isActiveOn(member,date)||serviceSaleTarget(member.name)?.uid!==member.uid)return toast('현재 활동 중인 팀원의 날짜만 수정할 수 있어요.');
          openTeamSale(member.name,date);
        };
        env.expectedOn=(member,date)=>{let answer=null;Object.values((state.teamWeeklyOps||{})[r.start]||{}).forEach(rec=>Object.values(rec?.schedule||{}).forEach(row=>{if(row?.name===member.name&&Object.prototype.hasOwnProperty.call(row.dates||{},date)){if(row.dates[date]===true)answer=true;else if(row.dates[date]===false&&answer!==true)answer=false;}}));return answer;};
        env.onSelectTeam=key=>{if(!env.teamOptions.some(t=>t.key===key))return;teamWeeklySelectedByUid[actor().uid]=key;clearManagerDownload();drawManager();};
        PresenceTeamWeeklyRecap.render($('rnManagerReport'),env);
        if(workspaceAdmin(actor())&&env.sourceStatus==='ready'){
          const teams={all:'전체',presence:'대표 직속',fuse:'FUSE',youngwave:'YOUNG WAVE'};
          const rows=Object.entries(teams).map(([key,name])=>{
            const scope=teamWeeklyRecapEnv(key,r);
            if(!scope||scope.selectedTeam!==key)return '';
            const summary=PresenceTeamWeeklyRecap.summarize(scope,r,0);
            return '<tr><th scope="row">'+name+'</th><td>'+ (summary.days?format(summary.sales)+'건':'—')+'</td><td>'+format(summary.days)+'</td><td>'+format(summary.avg,2)+'</td></tr>';
          });
          $('rnManagerReport').querySelector('.ptwr>header')?.insertAdjacentHTML('beforebegin','<table class="rn-team-summary"><caption>팀별 세일즈</caption><thead><tr><th>팀</th><th>결과</th><th>필드일</th><th>AVG</th></tr></thead><tbody>'+rows.join('')+'</tbody></table>');
        }
        const reportTitle=$('rnManagerReport').querySelector('.ptwr>header h1');if(reportTitle&&env.teamName)reportTitle.textContent=env.teamName;
        const intro=$('rnManagerReport').querySelector('.ptwr-intro');if(intro)intro.textContent='선택한 마감 주간 '+r.start+' — '+r.end+' 실적입니다. 예상 금액은 실제 입금과 다를 수 있습니다.';
      }else{
        const cfg=typeof tlHomeConfig==='function'?tlHomeConfig(actor()):null;
        if(!cfg||!window.PresenceExecutiveRecap)throw Error('리캡 자료 연결을 확인해 주세요.');
        const access=window.PresenceTLWorkspaceAccess;
        if(!isFounder(actor()))await access.authorize({teamKey:cfg.teamKey,capability:'recap'});
        if(seq!==drawSequence||!managerAllowed()||curTab!=='tlmanager')return;
        const engine=window.PresenceExecutiveRecap;engine.state.period=managerKind;engine.state.anchor=r.start.slice(0,7);engine.state.open=true;
        engine.render('rnManagerReport',{actor:actor(),config:cfg});
      }
    }catch(e){if(seq===drawSequence&&$('rnManagerReport'))$('rnManagerReport').innerHTML=message(e.message||'리캡을 불러오지 못했습니다.');}
  }
  function managerExportContext() {
    const r=managerDates(),u=actor(),cfg=typeof tlHomeConfig==='function'?tlHomeConfig(u):null;
    const weekly=managerKind==='weekly',env=weekly&&typeof teamWeeklyRecapEnv==='function'?teamWeeklyRecapEnv():null;
    const engine=window.PresenceExecutiveRecap?.state,owner=workspaceAdmin(u);
    const selected=weekly?(env?.selectedTeam||''):(owner?(engine?.scope||'presence'):cfg?.teamKey||'');
    const option=env?.teamOptions?.find(t=>t.key===selected);
    const teamKey=weekly?(option?.all?'':option?.rootKey||cfg?.teamKey||''):(selected==='presence'||selected==='person'?'':selected);
    const personUid=!weekly&&owner&&selected==='person'?engine?.personUid||'':'';
    const label=weekly?(env?.teamName||cfg?.teamName||'우리 팀'):(personUid?(state.users?.[personUid]?.name||'선택 팀원'):{presence:'Presence 전체',fuse:'FUSE',youngwave:'YOUNG WAVE'}[selected]||cfg?.teamName||'우리 팀');
    return {r,kind:managerKind,teamKey,personUid,label,ids:weekly?new Set((env?.members||[]).filter(m=>!m.terminated&&!(env?.excludedUids||[]).includes(m.uid)).map(m=>m.uid)):null,key:JSON.stringify([u?.uid,managerKind,r.start,r.end,selected,personUid,curTab])};
  }
  function clearManagerDownload() {
    downloadEpoch++;if(managerDownload?.url)URL.revokeObjectURL(managerDownload.url);managerDownload=null;
  }
  function paintManagerDownload() {
    const host=$('rnManagerDownload');if(!host)return;
    if(!managerAllowed()){clearManagerDownload();host.replaceChildren();return;}
    const key=managerExportContext().key;if(managerDownload&&managerDownload.key!==key)clearManagerDownload();
    const d=managerDownload,busy=d?.phase==='preparing',ready=d?.phase==='ready';
    markup(host,'<section class="rn-download" aria-label="팀 리캡 PPT 다운로드"><div><strong>팀 리캡을 PPT로 가져가세요</strong><p>선택한 기간과 팀 · 편집 가능한 PowerPoint 파일</p></div>'+button(icon('note')+'<span>'+(busy?'PPT 만드는 중…':ready?'최신 자료로 다시 만들기':'PPT 다운로드')+'</span>','manager-ppt','','rn-export-button')+'<div class="rn-download-status" role="status" aria-live="polite">'+(d?.message?'<p class="'+(d.error?'rn-download-error':'')+'">'+E(d.message)+'</p>':'')+(ready?'<strong>'+E(d.fileName)+'</strong><div class="rn-download-actions"><a class="rn-primary" data-rn="manager-save" href="'+E(d.url)+'" download="'+E(d.fileName)+'">PPT 파일 저장 ↓</a>'+(d.canShare?button('공유 · 파일에 저장','manager-share'):'')+'</div><small>iPhone·iPad는 공유창에서 ‘파일에 저장’을 선택할 수 있어요. 다운로드가 보이지 않으면 브라우저 다운로드 목록을 확인해 주세요.</small>':'')+'</div></section>');
    const b=host.querySelector('[data-rn=manager-ppt]');if(b){b.disabled=!!busy;b.setAttribute('aria-busy',String(!!busy));}
  }
  async function captureManagerMaterials(context) {
    const cfg=tlHomeConfig(actor());
    if(!managerAllowed()||!cfg)throw Error('팀 리캡 권한을 확인해 주세요.');
    if(!workspaceAdmin(actor()))await window.PresenceTLWorkspaceAccess.authorize({teamKey:cfg.teamKey,capability:'recap'});
    if(!prcCanReadRecapMaterials(actor()))throw Error('관리자가 허용한 우리 팀 리캡 자료만 내려받을 수 있습니다.');
    const module=await prcMaterialAssets(),weekly=context.kind==='weekly',pay=weekly?C.add(context.r.end,5):'';
    const from=weekly?pay.slice(0,7):context.r.start.slice(0,7),to=weekly?from:context.r.end.slice(0,7),meta=prcReportPeriodMeta(from,to);
    if(weekly){meta.pays=[pay];meta.period=prcPeriodForPays([pay]);meta.payLabels=[pay.slice(5).replace('-','/')];}
    const selection=()=>managerExportContext().key;
    if(selection()!==context.key)throw Error('선택한 기간이나 팀이 바뀌었습니다. 다시 준비해 주세요.');
    const api={actor,get:path=>DB.get(path),generation:()=>window.__recapStudioReadGeneration||0,selection,localAllowed:u=>managerAllowed()&&prcCanReadRecapMaterials(u),eligible:prcMemberEligibleForRecap,week:prcWeekInfo,payType:prcPayTypeOf,resubmits:prcResubmitTotal,rejectRate:prcRejectRate,finalize:prcFinalizeSalesTotals,sortPeople:joinSort,countsAsWork:saleEntryCountsAsWork};
    const session=await prcCaptureApprovedSession(module,api,{from,to,uid:context.personUid,meta});
    const data=await session.readData(),people=new Map(session.people.map(p=>[p.uid,p]));
    data.rows=data.rows.filter(row=>!context.ids||context.ids.has(row.uid)).map(row=>{
      const allowed=data.pays.map(pay=>!!people.get(row.uid)?.teamPays[pay]&&(!context.teamKey||people.get(row.uid)?.teamPays[pay]===context.teamKey));
      const records=row.records.map((record,i)=>allowed[i]?record:null),saved=records.filter(Boolean),performance=saved.filter(x=>prcPayTypeOf(x)==='performance');
      const weekly=row.weekly.map((n,i)=>allowed[i]?n:0),weeklyFieldDays=row.weeklyFieldDays.map((n,i)=>allowed[i]?n:0);
      return {...row,records,weekly,weeklyFieldDays,expectedWeeks:allowed.filter(Boolean).length,savedWeeks:saved.length,sales:weekly.reduce((a,b)=>a+b,0),fieldDays:weeklyFieldDays.reduce((a,b)=>a+b,0),income:saved.reduce((n,r)=>n+Number(r.netPayment??r.hourlyPay??0),0),rejects:performance.reduce((n,r)=>n+prcRejectTotal(r),0),resubmits:performance.reduce((n,r)=>n+prcResubmitTotal(r),0)};
    }).filter(row=>row.fieldDays||row.sales||row.savedWeeks);
    if(!data.rows.length)throw Error('선택한 기간에 확인된 팀 자료가 없습니다. 다른 주차나 월을 선택해 주세요.');
    await session.assertFresh();return {session,data};
  }
  function managerDeck(PptxGenJS,data,context) {
    const pptx=new PptxGenJS();pptx.layout='LAYOUT_WIDE';pptx.author='Presence';pptx.company='Presence';pptx.lang='ko-KR';pptx.title=context.label+' '+context.r.start+' '+context.kind+' Recap';pptx.theme={headFontFace:'Malgun Gothic',bodyFontFace:'Malgun Gothic',lang:'ko-KR'};
    const pine='174B37',ink='20352E',muted='65756D',paper='FAF7F0',red='B82132',line='DDD7CA';
    const kind={weekly:'주간',monthly:'월간',quarterly:'분기',yearly:'연간'}[context.kind];
    const text=(slide,value,x,y,w,h,size=16,color=ink,bold=false,align='left')=>slide.addText(String(value),{x,y,w,h,fontFace:'Malgun Gothic',fontSize:size,color,bold,align,margin:0,breakLine:false,valign:'mid',fit:'shrink'});
    let page=0;const sheet=(title,subtitle,dark=false)=>{const s=pptx.addSlide();s.background={color:dark?pine:paper};text(s,'PRESENCE / '+kind.toUpperCase()+' RECAP',.6,.35,11.8,.22,10,dark?'D6E2CB':muted,true);text(s,title,.6,.95,12.1,.65,30,dark?'FFFFFF':ink,true);text(s,subtitle,.6,1.75,12.1,.4,13,dark?'D6E2CB':muted);text(s,'HAPPY  ·  TOGETHER  ·  EVERYONE  ·  CHANGE',.6,7.03,11.6,.18,8,dark?'D6E2CB':muted);text(s,String(++page),12.1,7.01,.6,.2,10,dark?'FFFFFF':muted,false,'right');return s;};
    const totals=data.rows.reduce((t,r)=>({sales:t.sales+r.sales,days:t.days+r.fieldDays,income:t.income+r.income,saved:t.saved+r.savedWeeks,rejects:t.rejects+r.rejects,resubmits:t.resubmits+r.resubmits}),{sales:0,days:0,income:0,saved:0,rejects:0,resubmits:0});
    const coverage=data.rows.reduce((n,r)=>n+r.expectedWeeks,0),subtitle=context.r.start+' — '+context.r.end+' · '+context.label;
    const cover=sheet(context.label+' '+kind+' 리캡',subtitle,true);
    text(cover,'함께 쌓아 온 성과를, 다음 성장으로.',.65,2.55,11.8,.65,26,'FFFFFF',true);
    const metrics=[['세일즈',format(totals.sales)+'건'],['합산 필드일',format(totals.days)+'일'],['평균 / 필드일',totals.days?format(totals.sales/totals.days,2):'—'],['확인된 실제 인컴',totals.saved?'₩'+format(totals.income):'미입력']];
    metrics.forEach(([label,value],i)=>{const x=.65+i*3.08;cover.addShape(pptx.ShapeType.roundRect,{x,y:3.8,w:2.8,h:1.6,rectRadius:.12,fill:{color:'FFFFFF'},line:{color:'FFFFFF',transparency:100}});text(cover,label,x+.18,4.06,2.44,.25,12,muted);text(cover,value,x+.18,4.52,2.44,.43,i===3?20:28,pine,true);});
    text(cover,'리캡 입력 '+totals.saved+' / '+coverage+'명·주 · 누락된 입금액과 리젝은 확정값으로 간주하지 않습니다.',.65,5.88,11.8,.48,12,'D6E2CB');
    const trend=sheet('성과의 흐름',subtitle);
    const labels=data.pays.map(p=>prcWeekInfo(p).ed.slice(5).replace('-','/')),values=data.pays.map((_,i)=>data.rows.reduce((n,r)=>n+r.weekly[i],0));
    const chartOpts={x:.7,y:2.5,w:11.9,h:3.65,showTitle:true,title:context.kind==='weekly'?'팀원별 세일즈':'주차별 세일즈 · 활동 종료일 기준',titleFontFace:'Malgun Gothic',titleFontSize:17,titleColor:ink,catAxisLabelFontFace:'Malgun Gothic',catAxisLabelFontSize:10,valAxisLabelFontSize:10,valAxisMinVal:0,valAxisLabelFormatCode:'0',showLegend:false,showValue:true,dataLabelPosition:'outEnd',dataLabelFormatCode:'0',dataLabelColor:pine,chartColors:[pine],barDir:'col',barGrouping:'clustered',catGridLine:{style:'none'},valGridLine:{color:line,size:.6},showCatName:false,chartArea:{fill:{color:paper},border:{color:paper,pt:0}},plotArea:{fill:{color:paper},border:{color:paper,pt:0}}};
    const weekly=context.kind==='weekly',top=data.rows.slice().sort((a,b)=>b.sales-a.sales).slice(0,10);
    trend.addChart(pptx.ChartType.bar,[{name:'세일즈',labels:weekly?top.map(r=>r.name):labels,values:weekly?top.map(r=>r.sales):values}],chartOpts);
    text(trend,weekly?'세일즈 상위 10명 · 전체 팀원은 뒤의 상세 표에서 확인하세요.':'인컴일이 선택한 기간에 포함된 주간 기록을 집계합니다. 활동일과 인컴일은 다를 수 있습니다.',.7,6.45,11.9,.3,11,muted);
    for(let start=0;start<data.rows.length;start+=7){const rows=data.rows.slice(start,start+7),s=sheet('팀원별 성과',subtitle+' · '+(start+1)+'–'+(start+rows.length)+' / '+data.rows.length+'명');
      const headers=['팀원','필드일','세일즈','AVG','실제 인컴','리젝 / 리섭','리캡 입력'];
      const cell=(value,fill= 'FFFFFF',bold=false,color=ink)=>({text:String(value),options:{fill,color,bold,align:'center',valign:'middle',margin:.08}});
      const table=[headers.map(h=>cell(h,pine,true,'FFFFFF')),...rows.map((r,i)=>{const bg=i%2?'F0F2E9':'FFFFFF';return [r.name+' '+r.role,r.fieldDays+'일',r.sales+'건',r.fieldDays?format(r.sales/r.fieldDays,2):'—',r.savedWeeks?'₩'+format(r.income):'미입력',r.savedWeeks?r.rejects+' / '+r.resubmits:'미입력',r.savedWeeks+' / '+r.expectedWeeks].map(v=>cell(v,bg));})];
      s.addTable(table,{x:.65,y:2.45,w:12.03,h:.49*table.length,colW:[2.1,1.2,1.2,1.1,2.45,1.85,2.13],rowH:.49,fontFace:'Malgun Gothic',fontSize:12,border:{type:'solid',color:line,pt:.5},margin:.08,autoPage:false});
      text(s,'실제 인컴·리젝·리섭은 저장된 리캡 원본 기준입니다. 미입력 주차는 0원 확정이 아닙니다.',.65,6.5,12,.25,11,muted);
    }
    const notes=sheet('다음 성장을 위한 체크',subtitle);
    [['입력 현황',totals.saved+' / '+coverage+'명·주 확인 · 미입력 '+Math.max(0,coverage-totals.saved)+'명·주'],['리젝과 리섭','입력된 리캡 기준 리젝 '+totals.rejects+'건 · 리섭 '+totals.resubmits+'건'],['집계 기준','활동일 '+(data.period.from||'')+' — '+(data.period.to||'')+' / 인컴일 '+data.pays[0]+' — '+data.pays.at(-1)],['팀 미팅에서 정할 것','이어갈 강점 한 가지, 보완할 행동 한 가지, 다음 주 확인할 지표 한 가지']].forEach(([heading,body],i)=>{const y=2.45+i*.9;notes.addShape(pptx.ShapeType.roundRect,{x:.65,y,w:12.03,h:.72,rectRadius:.1,fill:{color:'FFFFFF'},line:{color:line,pt:.6}});text(notes,heading,.85,y+.17,2.2,.3,14,i===0?red:pine,true);text(notes,body,3.15,y+.12,9.1,.44,12,ink);});
    return pptx;
  }
  async function prepareManagerDownload() {
    if(managerDownload?.phase==='preparing'||!managerAllowed())return;
    clearManagerDownload();const epoch=downloadEpoch,context=managerExportContext();
    managerDownload={phase:'preparing',key:context.key,message:'승인된 팀 자료를 확인하고 PPT를 만들고 있어요.'};paintManagerDownload();
    try{
      if(context.personUid===''&&context.kind!=='weekly'&&window.PresenceExecutiveRecap?.state.scope==='person')throw Error('내려받을 팀원을 먼저 선택해 주세요.');
      const {session,data}=await captureManagerMaterials(context),PptxGenJS=await prcPptLoad();
      await session.assertFresh();session.sync();const pptx=managerDeck(PptxGenJS,data,context),bytes=await pptx.write({outputType:'arraybuffer'});
      if(!window.PresenceRecapPptx)throw Error('PPT 검증 도구를 불러오지 못했습니다. 새로고침 후 다시 시도해 주세요.');
      const blob=await PresenceRecapPptx.prepare(bytes);await session.assertFresh();session.sync();
      if(epoch!==downloadEpoch||context.key!==managerExportContext().key)return;
      const label={weekly:'주간',monthly:'월간',quarterly:'분기',yearly:'연간'}[context.kind],fileName='Presence_'+context.label.replace(/[^\p{L}\p{N}_-]+/gu,'_')+'_'+context.r.start+'_'+context.r.end+'_'+label+'리캡.pptx';
      const file=typeof File==='function'?new File([blob],fileName,{type:'application/vnd.openxmlformats-officedocument.presentationml.presentation'}):null;
      let canShare=false;try{canShare=!!file&&!!navigator.canShare?.({files:[file]});}catch(_){}
      managerDownload={phase:'ready',key:context.key,message:'파일이 준비됐어요. 아래에서 저장해 주세요.',blob,file,fileName,canShare,sync:()=>session.sync(),url:URL.createObjectURL(blob)};
    }catch(error){if(epoch===downloadEpoch)managerDownload={phase:'error',key:context.key,message:error.message||'PPT를 만들지 못했습니다. 연결 상태를 확인하고 다시 시도해 주세요.',error:true};}
    finally{if(epoch===downloadEpoch)paintManagerDownload();}
  }
  function deliverManagerDownload(share) {
    const d=managerDownload;
    try{
      if(!managerAllowed()||!d||d.phase!=='ready'||d.key!==managerExportContext().key)throw Error('기간이나 권한이 변경됐어요. PPT를 다시 준비해 주세요.');
      d.sync();
      if(share){if(!d.canShare||!d.file)return;navigator.share({files:[d.file]}).catch(error=>{if(managerDownload===d){d.message=error.name==='AbortError'?'공유를 취소했어요. 준비된 PPT는 다시 저장할 수 있어요.':'공유하지 못했어요. PPT 파일 저장 버튼으로 내려받아 주세요.';paintManagerDownload();}});return;}
      const link=document.createElement('a');link.href=d.url;link.download=d.fileName;document.body.appendChild(link);link.click();link.remove();d.message='저장을 요청했어요. 브라우저 다운로드 목록을 확인해 주세요.';paintManagerDownload();
    }catch(error){clearManagerDownload();managerDownload={phase:'error',key:managerExportContext().key,message:error.message,error:true};paintManagerDownload();}
  }
  function feedbackPeople() {
    return Object.entries(state.users||{}).filter(([,u])=>u&&u.status!=='pending'&&!(typeof isRosterExcludedAccount==='function'?isRosterExcludedAccount(u):u.serviceAccount||u.excludeFromRoster||typeof isTestBot==='function'&&isTestBot(u))).map(([uid,u])=>({...u,uid}));
  }
  function feedbackRecord(uid,key,record,person) {
    const match=/^journal-(\d{4}-\d{2}-\d{2})$/.exec(key);if(!match||!C.validDate(match[1])||!record||typeof record.note!=='string')return null;
    let note;try{note=JSON.parse(record.note);}catch(_){return null;}if(!note||typeof note!=='object'||Array.isArray(note))return null;
    const fields=['feeling','learning','action'];if(!fields.some(k=>typeof note[k]==='string'&&note[k].trim()))return null;
    const created=Number(note.createdAt),updated=Number(record.updatedAt),validStamp=n=>Number.isFinite(n)&&n>0&&n<=Date.now()+60000;
    const profile=typeof dossierOf==='function'&&person?.name?dossierOf(person.name)||{}:{},access=W.data.access?.[uid]||{};
    return {id:uid+'|'+key,uid,key,date:match[1],name:person?.name||uid,role:person?.serviceAccount?'':typeof note.authorRole==='string'?note.authorRole:person?.role||'',team:String(note.authorTeam||access.teamName||profile.teamName||'소속 미기록'),kind:['field','training'].includes(note.feedbackType)?note.feedbackType:'legacy',createdAt:validStamp(created)?created:null,updatedAt:validStamp(updated)?updated:null,...Object.fromEntries(fields.map(k=>[k,typeof note[k]==='string'?note[k].slice(0,2000):'']))};
  }
  function feedbackRows() {
    const people=new Map(feedback.people.map(p=>[p.uid,p])),rows=[];
    for(const [uid,records] of feedback.sources)for(const [key,record] of Object.entries(records||{})){const row=feedbackRecord(uid,key,record,people.get(uid));if(row)rows.push(row);}
    return rows.sort((a,b)=>b.date.localeCompare(a.date)||(b.updatedAt||b.createdAt||0)-(a.updatedAt||a.createdAt||0)||a.uid.localeCompare(b.uid));
  }
  function stopFeedback(reset=false) {
    feedback.epoch++;for(const off of feedback.watches.values())try{off();}catch(_){}feedback.watches.clear();feedback.sources.clear();feedback.phase.clear();feedback.people=[];feedback.uid='';$('rnFeedback')?.replaceChildren();
    if(reset){Object.assign(feedback,{owner:'',query:'',team:'',kind:'',range:'7',from:'',to:'',limit:30,filtersOpen:false});feedback.open.clear();}
  }
  function feedbackTime(stamp) { return stamp?new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(stamp)):'시각 미기록'; }
  function syncFeedback() {
    if(!feedbackAllowed()||curTab!=='dailyfeedback'){if(feedback.uid)stopFeedback(true);return;}
    if(feedback.uid!==actor().uid){stopFeedback(feedback.owner!==actor().uid);feedback.uid=actor().uid;feedback.owner=actor().uid;}
    const people=feedbackPeople(),ids=new Set(people.map(p=>p.uid)),epoch=feedback.epoch,uid=feedback.uid;feedback.people=people;
    for(const [id,off] of feedback.watches)if(!ids.has(id)){try{off();}catch(_){}feedback.watches.delete(id);feedback.sources.delete(id);feedback.phase.delete(id);}
    for(const person of people){if(feedback.watches.has(person.uid))continue;let active=true,unsubscribe;feedback.phase.set(person.uid,'loading');feedback.watches.set(person.uid,()=>{active=false;if(typeof unsubscribe==='function')unsubscribe();});
      const guard=()=>active&&epoch===feedback.epoch&&uid===actor()?.uid&&feedbackAllowed()&&curTab==='dailyfeedback';
      try{unsubscribe=DB.on('workspaceLearning/'+person.uid,records=>{if(!guard())return;feedback.sources.set(person.uid,Object.fromEntries(Object.entries(records||{}).filter(([key])=>key.startsWith('journal-'))));feedback.phase.set(person.uid,'ready');paintFeedback();},()=>{if(!guard())return;feedback.sources.delete(person.uid);feedback.phase.set(person.uid,'error');paintFeedback();});}
      catch(_){feedback.phase.set(person.uid,'error');}
    }
    paintFeedback();
  }
  function feedbackCard(row) {
    const kinds={field:'필드 피드백',training:'트레이닝 피드백',legacy:'기존 피드백'},saved=row.updatedAt||row.createdAt;
    return '<details class="rn-feedback-item" data-feedback-id="'+E(row.id)+'"'+(feedback.open.has(row.id)?' open':'')+'><summary><div class="rn-feedback-identity"><span class="rn-feedback-initial" aria-hidden="true">'+E(row.name.slice(0,1))+'</span><div><strong>'+E(row.name)+'</strong><span>'+E(row.team)+' · '+E(row.role)+(feedback.people.find(p=>p.uid===row.uid)?.status==='retired'?' · 퇴사':'')+'</span></div><span class="rn-feedback-kind rn-kind-'+row.kind+'">'+kinds[row.kind]+'</span></div><div class="rn-feedback-date"><time datetime="'+row.date+'">활동일 '+row.date.replaceAll('-','.')+'</time><span>'+E(row.createdAt?'작성 '+feedbackTime(row.createdAt):'최종 저장 '+feedbackTime(saved))+'</span></div><p class="rn-feedback-preview">'+E(row.feeling||row.learning||row.action)+'</p><span class="rn-feedback-expand">피드백 읽기 <span aria-hidden="true">⌄</span></span></summary><div class="rn-feedback-content">'+[['feeling','오늘 소감'],['learning','새롭게 배운 것'],['action','내일 개선하고 싶은 한 가지 액션']].map(([key,label])=>'<section><h3>'+label+'</h3><p>'+E(row[key]||'작성 내용 없음')+'</p></section>').join('')+'<footer><span>활동일 '+row.date.replaceAll('-','. ')+(row.createdAt?' · 최초 작성 '+new Date(row.createdAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',hour12:false}):' · 최초 작성시각 미기록')+(row.updatedAt&&row.createdAt&&row.updatedAt>row.createdAt+1000?' · 최종 수정 '+new Date(row.updatedAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',hour12:false}):'')+'</span><span>계정 ID '+E(row.uid)+'</span>'+(row.kind==='legacy'?'<span>기존 기록에는 필드·트레이닝 유형이 저장되어 있지 않습니다.</span>':'')+'</footer></div></details>';
  }
  function feedbackShell() {
    return '<header class="rn-page-heading rn-feedback-heading"><div><h1>데일리 피드백</h1><p>팀원별 현장 경험과 내일의 액션을 읽어보세요.</p></div><div class="rn-actions"><button type="button" class="rn-icon-button" data-rn="feedback-back" aria-label="관리자 홈" title="관리자 홈">'+icon('home')+'</button><button type="button" class="rn-icon-button" data-rn="feedback-reload" aria-label="새로고침" title="새로고침">'+icon('refresh')+'</button></div></header><section class="rn-card rn-feedback-filters" aria-label="피드백 검색과 필터"><div class="rn-feedback-quick"><label class="rn-feedback-query-label"><span>작성자·내용 검색</span><input id="rnFeedbackQuery" type="search" placeholder="이름 또는 피드백 검색" autocomplete="off"></label><label class="rn-feedback-range-label"><span>조회 기간</span><select id="rnFeedbackRange" aria-label="조회 기간">'+[['1','오늘'],['7','최근 7일'],['30','최근 30일'],['all','전체 기간'],['custom','날짜 선택']].map(([key,label])=>'<option value="'+key+'">'+label+'</option>').join('')+'</select></label></div><details id="rnFeedbackFilterDetails"'+(feedback.filtersOpen?' open':'')+'><summary><strong>팀·유형 필터</strong><span id="rnFeedbackFilterSummary">전체 팀 · 전체 유형</span></summary><div class="rn-feedback-search"><label>소속 팀<select id="rnFeedbackTeam" aria-label="소속 팀"><option value="">전체 팀</option></select></label><label>피드백 유형<select id="rnFeedbackKind" aria-label="피드백 유형"><option value="">전체 유형</option><option value="field">필드</option><option value="training">트레이닝</option><option value="legacy">기존 기록</option></select></label></div></details><div id="rnFeedbackDates" hidden><label>시작일<input type="date" id="rnFeedbackFrom" max="'+today()+'"></label><label>종료일<input type="date" id="rnFeedbackTo" max="'+today()+'"></label></div></section><div id="rnFeedbackStatus" role="status" aria-live="polite"></div><section id="rnFeedbackResults" aria-label="팀원 데일리 피드백 목록"></section><div id="rnFeedbackMore" class="rn-actions"></div>';
  }
  function paintFeedback() {
    const host=$('rnFeedback');if(!host||!feedbackAllowed()||curTab!=='dailyfeedback')return;
    if(!host.querySelector('#rnFeedbackResults')){
      host.innerHTML=feedbackShell();
      $('rnFeedbackQuery').value=feedback.query;$('rnFeedbackKind').value=feedback.kind;
    }
    const rows=feedbackRows(),teams=[...new Set(rows.map(r=>r.team))].sort((a,b)=>a.localeCompare(b,'ko'));
    if(feedback.team&&!teams.includes(feedback.team))teams.push(feedback.team);
    const team=$('rnFeedbackTeam'),options='<option value="">전체 팀</option>'+teams.map(t=>'<option value="'+E(t)+'">'+E(t)+'</option>').join('');if(team.dataset.options!==options){team.innerHTML=options;team.dataset.options=options;}team.value=feedback.team;
    $('rnFeedbackRange').value=feedback.range;
    $('rnFeedbackFilterSummary').textContent=(feedback.team||'전체 팀')+' · '+({field:'필드',training:'트레이닝',legacy:'기존 기록'}[feedback.kind]||'전체 유형');
    host.querySelectorAll('[data-rn=feedback-range]').forEach(b=>{const selected=b.dataset.value===feedback.range;b.classList.toggle('rn-selected',selected);b.setAttribute('aria-pressed',String(selected));});
    $('rnFeedbackDates').hidden=feedback.range!=='custom';$('rnFeedbackFrom').value=feedback.from;$('rnFeedbackTo').value=feedback.to;
    const query=feedback.query.trim().normalize('NFKC').toLocaleLowerCase('ko'),from=feedback.range==='all'?'':feedback.range==='custom'?feedback.from:C.add(today(),1-Number(feedback.range)),to=feedback.range==='custom'?feedback.to:today();
    const invalid=from&&to&&from>to,selected=invalid?[]:rows.filter(r=>(!from||r.date>=from)&&(!to||r.date<=to)&&(!feedback.kind||r.kind===feedback.kind)&&(!feedback.team||r.team===feedback.team)&&(!query||[r.name,r.uid,r.team,r.feeling,r.learning,r.action].join(' ').normalize('NFKC').toLocaleLowerCase('ko').includes(query)));
    const phases=[...feedback.phase.values()],pending=phases.filter(p=>p==='loading').length,failed=phases.filter(p=>p==='error').length,ready=phases.filter(p=>p==='ready').length;
    markup($('rnFeedbackStatus'),'<div class="rn-feedback-count"><strong>'+selected.length+'<span>개 피드백</span></strong><span>작성자 '+new Set(selected.map(r=>r.uid)).size+'명 · '+(feedback.range==='all'?'전체 기간':(from||'시작일 미선택')+' — '+(to||'종료일 미선택'))+'</span></div>'+(pending?'<p>팀원 기록을 연결하고 있어요. '+ready+' / '+phases.length+'명 확인</p>':'')+(failed?'<p class="rn-feedback-error">'+failed+'명의 기록을 불러오지 못했습니다. 아래 목록은 확인된 기록이며, 새로고침으로 다시 시도할 수 있습니다.</p>':'')+(invalid?'<p class="rn-feedback-error">시작일을 종료일 이전으로 선택해 주세요.</p>':''));
    markup($('rnFeedbackResults'),selected.length?selected.slice(0,feedback.limit).map(feedbackCard).join(''):'<div class="rn-feedback-empty"><h2>'+E(pending?'피드백을 불러오고 있습니다':failed?'연결된 피드백이 없습니다':invalid?'조회 기간을 확인해 주세요':'선택한 조건의 피드백이 없습니다')+'</h2><p>'+E(pending?'작성자와 저장된 기록을 확인한 뒤 목록에 표시합니다.':'날짜·팀·유형을 바꾸거나 전체 기간에서 찾아보세요.')+'</p>'+(!pending?button('전체 피드백 보기','feedback-reset'):'')+'</div>');
    $('rnFeedbackResults').classList.toggle('rn-feedback-single',selected.length===1);
    markup($('rnFeedbackMore'),selected.length>feedback.limit?button('피드백 더 보기 ('+(selected.length-feedback.limit)+'개)','feedback-more'):'');
  }
  function decorateFeedbackEntry() {
    const host=$('adminHomeMount');if(!host||host.hidden||!feedbackAllowed())return;
    const actions=host.querySelector('.pah-actions');if(!actions||actions.querySelector('[data-rn=feedback-open]'))return;
    actions.insertAdjacentHTML('afterbegin','<button type="button" class="pah-action" data-rn="feedback-open"><span class="pah-action-top"><span class="pah-action-code" aria-hidden="true"><svg class="pah-action-icon" viewBox="0 0 24 24"><path d="M4 4h16v13H9l-5 4V4ZM8 8h8M8 12h6"/></svg></span><span class="pah-status">DAILY</span></span><span class="pah-action-copy"><strong>데일리 피드백</strong><small>작성자·소속·작성일을 확인하고 필드·트레이닝 후기를 읽습니다.</small></span><span class="pah-action-go" aria-hidden="true">→</span></button>');
  }
  function navigateConfig() {
    const home=NAV.find(g=>g.k==='home'),people=NAV.find(g=>g.k==='people'),progress=NAV.find(g=>g.k==='progress'),profit=NAV.find(g=>g.k==='profit');
    if(!home||!people||!progress||!profit)return;
    NAV.splice(0,NAV.length,...NAV.filter(g=>g.k!=='today'&&g.k!=='tlmanager'&&g.k!=='recruiting'));
    home.tabs=[...new Set([...home.tabs,'today','notice','kakao','sites','sitesbasic','setupkit'])];
    people.tabs=['peoplehub','teamtree','contacts','networkalbum','activityalbum','oneonone','corevalues'];
    progress.tabs=[...new Set(['learnhub','codbasic',...progress.tabs])];
    profit.tabs=[...new Set(['profithub','sale','recaplab',...profit.tabs.filter(t=>t!=='recruitdaily')])];
    NAV.splice(NAV.indexOf(profit)+1,0,{k:'recruiting',e:'♙',l:'리쿠르팅',tabs:['recruitdaily']},
      {k:'tlmanager',e:'▤',l:'TL Manager',tabs:['tlmanager']});
    SUBRAIL_PRIMARY.home=['home','sites','notice'];SUBRAIL_PRIMARY.people=['peoplehub','teamtree','networkalbum','activityalbum'];SUBRAIL_PRIMARY.progress=['learnhub','codbasic','topics','journey'];SUBRAIL_PRIMARY.profit=['profithub','sale','recaplab'];SUBRAIL_PRIMARY.tlmanager=['tlmanager'];
    SUBRAIL_SECTIONS.people=[['팀과 관계',['peoplehub','teamtree','contacts','oneonone']],['함께한 순간',['networkalbum','activityalbum']],['우리의 약속',['corevalues']]];
    SUBRAIL_SECTIONS.tlmanager=[['팀 리캡',['tlmanager']]];
    TABMETA.tlmanager={e:'▤',l:'TL Manager',g:managerAllowed};TABMETA.networkalbum={e:'◎',l:'네트워킹 사진',g:()=>!!actor()};TABMETA.activityalbum={e:'◎',l:'팀활동 사진',g:()=>!!actor()};TABMETA.codbasic={e:'↗',l:'COD 기초',g:()=>!!actor()};TABMETA.sitesbasic={e:'⌖',l:'사이트 찾기',g:()=>!!actor()};
    const admin=NAV.find(g=>g.k==='admin');if(admin)admin.tabs=[...new Set([...admin.tabs,'adminusage','dailyfeedback'])];
    TABMETA.dailyfeedback={e:'▤',l:'데일리 피드백',g:feedbackAllowed};SUBRAIL_PRIMARY.admin=[...new Set(['admin','adminusage','dailyfeedback',...(SUBRAIL_PRIMARY.admin||[])])];
    if(typeof SEARCH_ALIASES!=='undefined')SEARCH_ALIASES.adminusage=['이용 통계','이용통계','이용 현황','접속 통계','방문자','사용 시간대','방문 횟수'];
    if(typeof SEARCH_ALIASES!=='undefined')SEARCH_ALIASES.dailyfeedback=['데일리 피드백','일일 피드백','필드 후기','트레이닝 후기'];
  }
  function monthlyEntry(){
    const todayHost=$('todaySec');
    if(todayHost){
      let group=todayHost.querySelector('.ic-today-actions');
      if(!group){
        group=document.createElement('div');group.className='ic-today-actions';
        todayHost.querySelector('.sec-head')?.after(group);
      }
      markup(group,(canDownloadRecap()?button('리캡 다운로드','task','recap-download'):'')+
        (window.PresenceICInbox?.allowed()?button('신입 설문자료 열람','task','ic-survey'):''));
    }
    const host=document.querySelector('#m-home.pah-admin-active .pah-actions');
    if(!host)return;
    const existing=host.querySelector('[data-value="recap-download"]');
    if(!canDownloadRecap()){existing?.remove();return;}
    if(!existing)host.insertAdjacentHTML('beforeend',button('리캡 다운로드','task','recap-download','pah-action'));
  }
  function route() {
    monthlyEntry();
    window.PresenceICInbox?.refresh();
    const tab=typeof curTab==='string'?curTab:'',generalHome=tab==='home'&&!$('m-home')?.classList.contains('pah-admin-active');document.body.classList.toggle('rn-home-active',generalHome);document.body.classList.toggle('rn-recap-active',tab==='recaplab');document.body.classList.toggle('rn-feedback-active',tab==='dailyfeedback'&&feedbackAllowed());
    if(tab!=='tlmanager'&&managerDownload)clearManagerDownload();
    if(!feedbackAllowed()&&feedback.owner)stopFeedback(true);
    else if(tab!=='dailyfeedback'&&feedback.uid)stopFeedback();
    if(tab==='dailyfeedback'){if(feedbackAllowed())syncFeedback();else{stopFeedback(true);go('home');}}
    decorateFeedbackEntry();
    if(!generalHome||!canDownloadRecap()||workspaceAdmin(actor())&&pendingAccess)clearPendingAccess();
    if(generalHome)drawHome();
    if(tab==='peoplehub')markup($('workspacePeople'),peopleHTML());
    if(tab==='learnhub')drawProgress();
    if(tab==='networkalbum'||tab==='activityalbum')markup($('rn'+tab),albumHTML(tab==='networkalbum'?'net':'act'));
    if(tab==='codbasic'||tab==='sitesbasic')markup($('rn'+tab),basicHTML(tab==='sitesbasic'?'sites':'cod'));
    if(tab==='tlmanager')drawManager();
    decorateRail();
  }
  function decorateRail() {
    const rail=$('rail');if(!rail)return;
    if(typeof isFounder==='function'&&!isFounder(actor()))rail.querySelector('[data-group=admin]')?.remove();
    if(!rail.querySelector('.rn-sidebar-tree'))rail.insertAdjacentHTML('beforeend',sprite('tree','rn-sidebar-tree'));
    const admin=rail.querySelector('[data-group=admin]'),tree=rail.querySelector('.rn-sidebar-tree');
    if(admin){
      const gear='<span class="em presence-ui-icon" data-ui-icon="admin" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2h4l.6 3 2 .9 2.6-1.3 2 3.5-2.1 2.1v2.4l2.1 2.1-2 3.5-2.6-1.3-2 .9-.6 3h-4l-.6-3-2-.9-2.6 1.3-2-3.5 2.1-2.1v-2.4L2.8 8.1l2-3.5 2.6 1.3 2-.9Z"/><circle cx="12" cy="12" r="3.2"/></svg></span><span>Admin</span>';
      if(admin.innerHTML!==gear)admin.innerHTML=gear;
      admin.setAttribute('aria-label','Admin 관리 화면');
      if(tree&&tree.nextElementSibling!==admin)rail.insertBefore(tree,admin);
    }
    const group=rail.querySelector('[data-group=tlmanager]');if(group&&!managerAllowed())group.remove();
    for(const b of document.querySelectorAll('#rail [data-group=recruiting],#botbar [data-group=recruiting]')){
      if(!visible('recruitdaily')){b.remove();continue;}
      if(b.classList.contains('active'))b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
    }
  }
  function queue() { if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;const u=actor();if(!u){window.PresenceICInbox?.clear();clearPendingAccess();clearManagerDownload();stopFeedback(true);if(session){session='';homeDate='';analyticsDate='';managerDate='';$('rnDialog')?.close();document.body.classList.remove('rn-home-active');}return;}if(session!==u.uid){window.PresenceICInbox?.clear();clearPendingAccess();clearManagerDownload();stopFeedback(true);session=u.uid;homeDate='';analyticsDate='';managerDate='';moreOpen=false;$('rnDialog')?.close();}route();}); }
  function handleClick(e) {
    const b=e.target.closest('[data-rn]');if(!b)return;const action=b.dataset.rn,value=b.dataset.value;
    if(action==='manager-save'){
      try{const d=managerDownload;if(!managerAllowed()||d?.phase!=='ready'||d.key!==managerExportContext().key)throw Error('기간이나 권한이 변경됐어요. PPT를 다시 준비해 주세요.');d.sync();const status=$('rnManagerDownload')?.querySelector('.rn-download-status>p');if(status)status.textContent='저장을 요청했어요. 브라우저 다운로드 목록을 확인해 주세요.';}
      catch(error){e.preventDefault();clearManagerDownload();managerDownload={phase:'error',key:managerExportContext().key,message:error.message,error:true};paintManagerDownload();}
      return;
    }
    e.preventDefault();
    if(action==='close')$('rnDialog')?.close();
    else if(action==='task'){if(!['supplies','journal','plan','research'].includes(value))$('rnDialog')?.close();if(service()&&value==='tlmanager'){managerKind='weekly';managerDate='';}openTask(value);}
    else if(action==='home-shift'){const next=C.add(period('week',homeDate).start,Number(value)*7);if(next<=today()){homeDate=next;drawHome();}}
    else if(action==='analytics'){analyticsDate=homeDate||today();analyticsKind='week';drawAnalytics();}
    else if(action==='analytics-period'){analyticsKind=value;drawAnalytics();}
    else if(action==='analytics-shift'){const next=shift(analyticsKind,analyticsDate,Number(value));if(next<=today()){analyticsDate=next;drawAnalytics();}}
    else if(action==='manager-kind'){managerKind=value;managerDate='';drawManager();}
    else if(action==='manager-shift'){const next=shift({weekly:'week',monthly:'month',quarterly:'quarter',yearly:'year'}[managerKind],managerDates().start,Number(value));const nextRange=period({weekly:'week',monthly:'month',quarterly:'quarter',yearly:'year'}[managerKind],next);if(next<=today()&&managerPeriodAvailable(nextRange)){managerDate=next;drawManager();}}
    else if(action==='manager-more'){moreOpen=!moreOpen;drawManager();}
    else if(action==='manager-ppt')prepareManagerDownload();
    else if(action==='manager-share')deliverManagerDownload(true);
    else if(action==='feedback-open'){if(feedbackAllowed())go('dailyfeedback');}
    else if(action==='feedback-back'){if(feedbackAllowed())goTab('adminhome');}
    else if(action==='feedback-reload'){stopFeedback();syncFeedback();}
    else if(action==='feedback-range'){if(['1','7','30','all','custom'].includes(value)){feedback.range=value;feedback.limit=30;if(value==='custom'&&!feedback.from){feedback.from=C.add(today(),-6);feedback.to=today();}paintFeedback();}}
    else if(action==='feedback-reset'){Object.assign(feedback,{query:'',team:'',kind:'',range:'all',from:'',to:'',limit:30});const host=$('rnFeedback');if(host){host.querySelector('#rnFeedbackQuery').value='';host.querySelector('#rnFeedbackKind').value='';}paintFeedback();}
    else if(action==='feedback-more'){feedback.limit+=30;paintFeedback();}
    else if(action==='upload'&&['net','act'].includes(value))openPhoto(value);
    else if(action==='photo'){const [key,i]=value.split(':'),item=state[key]?.[Number(i)];if(item){const imgs=(item.imgs||[item.img]).filter(safeImage);dialog(item.title||'팀 사진','<div class="rn-photo-view">'+imgs.map(src=>'<img src="'+E(src)+'" alt="'+E(item.title||'팀 사진')+'">').join('')+'</div>');}}
  }
  const css = `
  :root{--rn-pine:#174b37;--rn-red:#b82132;--rn-ink:#20352e;--rn-line:#dfcfbd;--rn-paper:#faf7f0}
  body.presence-renewal #app{font-family:Pretendard,-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",sans-serif}
  body.presence-renewal{background:#faf7f0!important;color:var(--rn-ink)}
  body.presence-renewal #app .top{background:#faf7f0!important;border-bottom-color:#e7dece!important}
  body.presence-renewal #app .top .logo .nm{font-family:Georgia,serif!important;font-size:25px!important;color:#124c38!important;letter-spacing:-1px}
  body.presence-renewal #app #rail{background:#faf7f0!important;border-right:1px solid #e6d9c8!important;overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding:24px 16px 12px!important}
  body.presence-renewal #rail:before{content:'WORKSPACE';display:block;color:#8b652f;font-size:11px;letter-spacing:2px;margin:0 12px 12px;font-weight:650}
  body.presence-renewal #rail button.mtab{flex:0 0 auto;min-height:48px;border-radius:10px!important;background:transparent!important;color:#20352e!important;border:0!important;text-align:left;font-size:16px!important;padding:12px 16px!important}
  body.presence-renewal #rail button.mtab.active{background:#174b37!important;color:white!important;box-shadow:inset 5px 0 #be2937!important}
  body.presence-renewal #rail button[data-group=admin]{margin-top:auto;border-top:1px solid #dfcfbd!important;border-radius:0!important;padding-top:18px!important}
  .rn-art{display:block;position:relative;overflow:hidden;pointer-events:none;flex-shrink:0}.rn-art img{position:absolute!important;max-width:none!important;height:auto!important;border:0!important;border-radius:0!important}
  .rn-art-tree{width:160px;aspect-ratio:190/280}.rn-art-tree img{width:808.42%!important;left:-5.26%;top:-196.43%}
  .rn-sidebar-tree{margin:clamp(12px,3vh,48px) auto 32px;min-height:140px}
  .rn-art-garland{width:350px;aspect-ratio:390/100}.rn-art-garland img{width:393.85%!important;left:-212.82%;top:0}
  .rn-art-holly{width:46px;aspect-ratio:66/55}.rn-art-holly img{width:2327.27%!important;left:-1257.57%;top:-345.45%}
  body.rn-home-active #app main{background:radial-gradient(ellipse at 5% 6%,#f4eadc75,transparent 55%),#faf7f0!important}
  body.rn-home-active #m-home>.wrap{max-width:1480px!important;padding:26px 28px 36px!important;display:grid!important;grid-template-columns:minmax(0,1.08fr) minmax(0,.95fr);gap:16px;align-items:stretch}
  body.rn-home-active #m-home>.wrap> :not(#workspaceHomeGreeting):not(#workspaceHomeGarden):not(#workspaceHome){display:none!important}
  body.rn-home-active #workspaceHomeGreeting{grid-column:1/-1;position:relative;margin:0!important;padding:0 0 16px!important;display:flex!important;align-items:flex-end;justify-content:space-between;gap:20px;min-width:0}
  #workspaceHomeGreeting .rn-season-label{color:#b82132!important;font-size:12px!important;letter-spacing:1.5px;font-weight:650;margin:0 0 18px!important}
  body.rn-home-active #workspaceHomeGreeting h1{font-size:clamp(24px,2.4vw,34px)!important;line-height:1.3!important;letter-spacing:-1.1px;margin:0 0 8px!important;color:#172b23!important;word-break:keep-all;overflow-wrap:anywhere}
  #workspaceHomeGreeting h1 span{white-space:nowrap}#workspaceHomeGreeting p{font-size:16px!important;color:#46534d!important;margin:0!important}
  #workspaceHomeGreeting>time{font-size:14px;white-space:nowrap;display:flex;align-items:center;gap:8px;padding-bottom:4px}
  .rn-header-garland{position:absolute;right:190px;top:-26px;width:280px;z-index:0}.rn-greeting-copy,#workspaceHomeGreeting>time{position:relative;z-index:1}
  body.rn-home-active #workspaceHome{display:contents!important}
  .rn-card{position:relative;background:#fffdfa!important;border:1px solid var(--rn-line)!important;border-radius:15px!important;padding:22px!important;min-width:0;box-shadow:0 2px 6px #58401c03!important;color:#20352e!important}
  .rn-card h2{display:flex;align-items:center;gap:10px;font-size:21px!important;line-height:1.35;letter-spacing:-.65px;color:#182a23!important;margin:0!important;font-weight:720!important;word-break:keep-all}
  .rn-card svg,#workspaceHomeGreeting svg,.rn-dialog-head svg,#rnValues svg{width:23px;height:23px;flex:0 0 23px;color:#17503a}
  .rn-card button,.rn-dialog-body button{font:inherit;cursor:pointer;color:inherit;min-height:44px;border:1px solid var(--rn-line);border-radius:9px;background:#fffdfa;padding:9px 13px}
  .rn-card button:hover,.rn-dialog-body button:hover{background:#f4f0e6}
  body.presence-renewal button:focus-visible,body.presence-renewal input:focus-visible,body.presence-renewal textarea:focus-visible,body.presence-renewal select:focus-visible{outline:3px solid #a68037!important;outline-offset:3px}
  .rn-tasks{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:23px}
  .rn-tasks button{display:flex;align-items:center;gap:12px;text-align:left;min-height:52px;min-width:0;padding:11px 14px;font-size:15px;font-weight:650;line-height:1.4;background:linear-gradient(180deg,#fffdfa,#faf6ef);word-break:keep-all}
  .rn-tasks button>span:not(.rn-arrow){flex:1}.rn-arrow{margin-left:auto;font-size:23px;line-height:1}.rn-tasks button:nth-child(2) svg,.rn-tasks button:nth-child(3) svg,.rn-tasks button:nth-child(5) svg{color:#9b733b}
  .rn-primary{background:#b82132!important;color:white!important;border-color:#ad2030!important;font-weight:650!important}.rn-primary svg{color:white!important}.rn-primary:hover{background:#a21d2b!important}
  .rn-card-holly{position:absolute;right:20px;top:14px}
  #rnTasks{grid-column:1;grid-row:2}#rnPerformance{grid-column:1;grid-row:3}#rnNews{grid-column:2;grid-row:3}
  .rn-card-head{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:8px}.rn-card-head .rn-link{margin-left:auto}
  .rn-live{font-size:12px;color:#246942;white-space:nowrap}.rn-link{border:0!important;background:transparent!important;padding:6px 0!important;font-size:13px!important;color:#205b3f!important;font-weight:650}
  .rn-week-controls{display:flex;align-items:center;gap:8px;border-bottom:1px solid #e7ded2;padding-bottom:10px;margin-top:4px}.rn-week-controls strong{flex:1;text-align:center;font-size:13px;font-weight:650;white-space:nowrap}
  .rn-icon-button{min-width:44px;min-height:44px;display:inline-flex;align-items:center;justify-content:center;font-size:23px!important;padding:0!important}.rn-inactive{opacity:.35}
  .rn-calendar{position:relative;display:flex;align-items:center;justify-content:center;width:44px;height:44px;flex:0 0 44px;border:1px solid var(--rn-line);border-radius:8px;cursor:pointer}.rn-calendar input{position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:pointer;font-size:16px}.rn-calendar:focus-within{outline:3px solid #a68037;outline-offset:2px}
  .rn-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));margin:16px 0 10px;padding:0}.rn-metrics>div{border-right:1px solid #e6d9c8;text-align:center;padding:0 8px}.rn-metrics>div:last-child{border:0}.rn-metrics dt{font-size:13px;display:flex;align-items:center;justify-content:center;gap:8px}.rn-metrics dt svg{width:18px;height:18px;flex-basis:18px}.rn-metrics dd{font-size:30px;font-weight:700;line-height:1.3;letter-spacing:-1px;margin:3px 0 0;font-variant-numeric:tabular-nums}.rn-metrics dd small{font-size:19px;margin-left:2px}
  .rn-chart{margin:10px 0 0}.rn-chart figcaption{display:flex;justify-content:flex-end;gap:14px;font-size:11px}.rn-chart figcaption>span{display:flex;gap:6px;align-items:center}.rn-chart i{width:10px;height:10px;display:block;background:#175039;border-radius:2px}.rn-chart figcaption span+span i{background:#c3ceb7}
  .rn-chart-bars{display:flex;justify-content:space-around;margin-top:8px;background:repeating-linear-gradient(to top,transparent,transparent 24px,#e6dfd4 24px,#e6dfd4 25px)}.rn-chart-day{flex:1;min-width:0;text-align:center}.rn-pair{height:90px;display:flex;align-items:flex-end;justify-content:center;gap:4px}.rn-pair span{display:block;width:22px;max-width:32%;background:#175039;border-radius:6px 6px 0 0}.rn-pair span+span{background:#c3ceb7}.rn-chart-day small{display:block;font-size:11px;background:#fffdfa;padding:6px 0 0}
  .rn-news-list{border-top:1px solid #e7ded2;margin-top:14px}.rn-news-row{display:flex!important;width:100%;align-items:flex-start;gap:12px;border:0!important;border-bottom:1px solid #e7ded2!important;border-radius:0!important;padding:24px 0!important;background:transparent!important;text-align:left}.rn-news-row:last-child{border-bottom:0!important}.rn-news-icon{display:flex;padding:9px;background:#f4f1e8;border-radius:9px;flex:0 0 40px}.rn-news-icon svg{width:22px;height:22px}.rn-news-copy{min-width:0;flex:1}.rn-news-title{display:flex;align-items:center;gap:7px;flex-wrap:wrap}.rn-news-title strong{font-size:15px;line-height:1.5;word-break:keep-all;overflow-wrap:anywhere}.rn-news-title em{font-size:9px;font-style:normal;background:#b82132;color:white;border-radius:4px;padding:2px 6px;line-height:1.5}.rn-news-title em.rn-team{background:#879c7d}.rn-news-body{display:block;font-size:13px;color:#657067;line-height:1.6;margin-top:5px;overflow-wrap:anywhere}.rn-news-row time{font-size:11px;color:#667067;flex-shrink:0;padding-top:4px}.rn-stocking{color:#b82132;font-size:21px}
  body.rn-home-active #workspaceHomeGarden{grid-column:2;grid-row:2;display:block!important;position:relative;padding:0!important;margin:0!important;border:1px solid var(--rn-line)!important;border-radius:15px!important;background:#fffdfa!important;overflow:hidden;min-width:0}
  body.rn-home-active #pwHomeGardenToggle{display:flex!important;border:0!important;background:transparent!important;font-size:21px!important;line-height:1.35!important;font-weight:720!important;padding:20px 20px 14px!important;min-height:54px;color:#182a23!important;text-align:left;pointer-events:none}body.rn-home-active #pwHomeGardenToggle span{display:none!important}
  body.rn-home-active #treeSecHome{display:block!important;padding:0 16px 14px!important;margin:0!important;background:transparent!important;border:0!important;box-shadow:none!important;max-width:none!important}
  body.rn-home-active #treeSecHome>.sec-head,body.rn-home-active #treeSecHome .tree-side,body.rn-home-active #workspaceGardenLeaders{display:none!important}
  body.rn-home-active #treeSecHome .tree-layout{display:block!important;grid-template-columns:1fr!important;padding:0!important;gap:0!important}
  body.rn-home-active #treeSecHome .tree-stage{width:100%!important;height:auto!important;aspect-ratio:2.85!important;min-height:0!important;max-height:none!important;border-radius:11px!important;overflow:hidden!important;margin:0!important}
  body.rn-home-active #treeSecHome .tree-v2-background{object-fit:cover!important}body.rn-home-active #treeSecHome .tree-v2-atmosphere{object-fit:cover!important}
  #rnGardenMore{position:relative;margin:0 20px 12px!important;font-size:12px;min-height:30px;color:#215c41;background:none;border:0;cursor:pointer}
  #rnValues{grid-column:1/-1;grid-row:4;position:relative;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;min-width:0;padding:20px 26px;background:#123f31;border:1px solid #123c2e;border-bottom:4px solid #b82132;border-radius:13px;color:white;font-size:12px;letter-spacing:2px}
  #rnValues>strong{font-family:Georgia,serif;letter-spacing:-.5px;font-size:21px;display:flex;align-items:center;gap:14px;border-right:1px solid #ac8b56;padding-right:20px;margin-right:10px}#rnValues svg{color:#b99756}#rnValues>b{color:#dec7a2}#rnValues>span:not(.rn-art){font-weight:650;white-space:nowrap}.rn-footer-holly{position:absolute;right:10px;top:0;opacity:.8}
  .rn-empty{padding:20px 0;color:#6b726b;font-size:14px;line-height:1.6}.rn-hint{font-size:13px;color:#667168;line-height:1.65;margin:12px 0}.rn-page-heading{margin:0 0 22px}.rn-page-heading>span{color:#a47e3f;font-size:11px;letter-spacing:2px}.rn-page-heading h1{font-size:30px;line-height:1.35;margin:8px 0}.rn-page-heading p{font-size:15px;color:#657067;line-height:1.6}
  .rn-hub-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.rn-hub-grid p,.rn-records p{font-size:15px;line-height:1.6}.rn-actions{display:flex;gap:10px;flex-wrap:wrap;margin:18px 0 0}.rn-actions button,.rn-period-tabs button{min-height:44px;padding:9px 14px;border:1px solid var(--rn-line);border-radius:8px;color:#244d3b;background:#fffdfa;font-size:14px;cursor:pointer}
  .rn-records{margin-top:18px}.rn-records article{padding:18px 0;border-bottom:1px solid #e6dfd4}.rn-records article time{font-size:12px;display:block;color:#6b726b}.rn-records article strong{display:block;margin-top:6px;overflow-wrap:anywhere}
  #rnDialog{width:min(880px,calc(100% - 32px));max-height:calc(100dvh - 40px);padding:0;border:1px solid #d5c4ae;border-radius:17px;background:#fffdfa;color:#20352e;box-sizing:border-box;box-shadow:0 24px 80px #172b2330;overflow:auto;font-family:Pretendard,sans-serif}#rnDialog::backdrop{background:#172b2366;backdrop-filter:blur(3px)}body:has(#rnDialog[open]){overflow:hidden}
  .rn-dialog-head{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:18px 24px;border-bottom:1px solid #e6dfd4;background:#fffdfa;position:sticky;top:0;z-index:5}.rn-dialog-head h2{font-size:21px;line-height:1.4;margin:0;word-break:keep-all}.rn-dialog-head button{background:transparent;border:1px solid #dfcfbd;border-radius:8px;color:#274c3a}
  .rn-dialog-body{padding:24px}.rn-dialog-body form>label,.rn-manager-more>label{display:flex;flex-direction:column;gap:8px;margin-bottom:18px;font-size:15px;line-height:1.5;font-weight:600}.rn-dialog-body input:not([type=checkbox]):not([type=radio]),.rn-dialog-body textarea,.rn-dialog-body select,.rn-manager-more input{font:400 16px/1.55 Pretendard,sans-serif;color:#20352e;background:white;border:1px solid #cfc6b7;border-radius:8px;padding:11px;width:100%;box-sizing:border-box}.rn-dialog-body textarea{resize:vertical;min-height:78px}.rn-checklist{display:grid;grid-template-columns:1fr 1fr;gap:10px}.rn-checklist label,.rn-plan-options label{display:flex;align-items:center;gap:12px;min-height:48px;padding:10px 14px;border:1px solid #d8cfbf;border-radius:8px;font-size:16px}.rn-checklist input,.rn-plan-options input{width:20px;height:20px;accent-color:#174b37}.rn-plan-options{display:flex;gap:10px;flex-wrap:wrap}.rn-dialog-body fieldset{border:0;padding:0;margin:0 0 18px}.rn-dialog-body legend{font-size:15px;margin-bottom:10px}.rn-save-status{font-size:14px;color:#7e4f25;min-height:22px}.rn-dialog-body form>[type=submit]{min-width:150px}
  .rn-period-tabs{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 18px}.rn-selected{background:#174b37!important;color:white!important;border-color:#174b37!important}.rn-period-nav{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.rn-period-nav strong{flex:1;text-align:center;font-size:16px;line-height:1.5}.rn-date-label{font-size:12px!important;display:flex;gap:6px;align-items:center;max-width:190px}.rn-date-label input{max-width:150px}.rn-table-scroll{overflow-x:auto;margin-top:20px}.rn-table-scroll table{width:100%;border-collapse:collapse;font-size:14px}.rn-table-scroll th,.rn-table-scroll td{text-align:left;border-bottom:1px solid #e2d8c8;padding:12px;white-space:nowrap}.rn-table-scroll caption{text-align:left;font-weight:650;padding:12px}.rn-manager-more{border-top:1px solid #e6dfd4;margin-top:18px;padding-top:18px}.rn-manager-more>label{max-width:240px}.rn-album-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}.rn-album-grid img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:10px;margin-bottom:16px}.rn-photo-view img{width:100%;height:auto;display:block;margin-bottom:18px}
  body.presence-renewal #rnManager{max-width:1320px;margin:auto}.rn-manager-more .rn-period-tabs{margin-bottom:0}#rnManagerReport .ers-toolbar{display:none}#rnManagerReport{margin-top:18px}
  body.rn-recap-active #presenceRecapLabRoot{font-family:Pretendard,sans-serif!important}body.rn-recap-active #presenceRecapLabRoot h1{word-break:keep-all!important}body.rn-recap-active #presenceRecapLabRoot input,body.rn-recap-active #presenceRecapLabRoot select{font-size:16px!important}
  @media(min-width:980px){body.rn-home-active #subRail{display:none!important}body.rn-home-active #app main{padding-top:var(--top-h,68px)!important}body.presence-renewal #rail{width:196px!important}body.presence-renewal #app main{margin-left:196px!important}}
  @media(max-width:1150px) and (min-width:980px){body.rn-home-active #m-home>.wrap{padding:20px 20px 30px!important;gap:14px}.rn-card{padding:16px!important}.rn-card h2{font-size:18px!important}.rn-tasks{gap:8px;margin-top:18px}.rn-tasks button{font-size:13px;padding:10px;gap:8px}.rn-card-head{gap:8px}.rn-header-garland{width:210px;right:130px}.rn-live{font-size:11px}.rn-week-controls{gap:8px}.rn-week-controls strong{font-size:11px}#rnValues{padding:16px;gap:10px;letter-spacing:1px}#rnValues>strong{font-size:18px;width:100%;border:0;padding:0;margin:0}.rn-news-row{gap:8px}.rn-news-icon{display:none}.rn-news-row time{font-size:10px}.rn-news-title strong{font-size:14px}.rn-sidebar-tree{width:140px}}
  @media(max-width:979px){body.presence-renewal #app main{margin-left:0!important}body.presence-renewal #rail{display:none!important}.rn-sidebar-tree{display:none}body.presence-renewal #botbar{background:#faf7f0!important;border-top:1px solid #dfcfbd!important;display:flex!important;padding-bottom:env(safe-area-inset-bottom);gap:8px}body.presence-renewal #botbar button{flex:1;min-width:0;min-height:52px;font-size:11px!important;color:#25543d!important}body.presence-renewal #botbar button.active{background:#e8ede0!important}body.rn-home-active #subRail{display:none!important}body.rn-home-active #m-home>.wrap{padding:20px 20px 100px!important;gap:16px}.rn-header-garland{right:120px;width:210px;top:-20px}#rnValues{font-size:11px;letter-spacing:1px;gap:12px}#rnValues>strong{font-size:19px;width:100%;border:0;margin:0;padding:0}.rn-tasks button{font-size:14px}.rn-card{padding:18px!important}.rn-card h2{font-size:19px!important}.rn-news-row time{display:none}.rn-album-grid{grid-template-columns:1fr 1fr}}
  @media(max-width:650px){body.rn-home-active #m-home>.wrap{grid-template-columns:minmax(0,1fr);padding:20px 16px 110px!important;gap:16px}body.rn-home-active #workspaceHomeGreeting{grid-column:1;display:block!important;padding-bottom:10px!important}#workspaceHomeGreeting .rn-season-label{font-size:9px!important;letter-spacing:1px;max-width:65%;margin-bottom:14px!important}body.rn-home-active #workspaceHomeGreeting h1{font-size:25px!important;max-width:100%;padding-right:0;line-height:1.4!important}#workspaceHomeGreeting h1 span{display:inline-block}#workspaceHomeGreeting p{font-size:16px!important}#workspaceHomeGreeting>time{margin-top:10px;font-size:12px}.rn-header-garland{width:135px;right:-8px;top:-10px}#rnTasks{grid-column:1;grid-row:2}body.rn-home-active #workspaceHomeGarden{grid-column:1;grid-row:3}#rnPerformance{grid-column:1;grid-row:4}#rnNews{grid-column:1;grid-row:5}#rnValues{grid-column:1;grid-row:6;padding:18px 16px;font-size:9px;letter-spacing:.6px;gap:7px}#rnValues>strong{font-size:20px;margin-bottom:7px}#rnValues>b{font-size:10px}.rn-footer-holly{width:35px}.rn-card h2{font-size:19px!important}.rn-card-head{gap:8px}.rn-card-head .rn-live{font-size:10px}.rn-card-head .rn-link{font-size:12px!important}.rn-card{padding:18px 16px!important}.rn-card-holly{width:34px;right:12px;top:11px}.rn-tasks{margin-top:18px;gap:10px}.rn-tasks button{min-height:60px;padding:10px;font-size:14px;gap:8px}.rn-tasks svg{width:19px;height:19px;flex-basis:19px}.rn-tasks .rn-arrow{font-size:20px}.rn-week-controls{gap:8px}.rn-week-controls strong{font-size:11px;white-space:normal}.rn-metrics dd{font-size:28px}.rn-metrics dt{font-size:12px;gap:6px}.rn-news-row{padding:20px 0!important}.rn-news-row time{display:block;font-size:10px}.rn-news-icon{display:none}.rn-news-title strong{font-size:16px}.rn-news-body{font-size:14px}.rn-news-title em{font-size:10px}body.rn-home-active #pwHomeGardenToggle{font-size:19px!important;padding:18px 16px 12px!important}body.rn-home-active #treeSecHome .tree-stage{aspect-ratio:2.5!important}.rn-hub-grid,.rn-album-grid{grid-template-columns:1fr}.rn-page-heading h1{font-size:26px}.rn-page-heading p{font-size:16px}.rn-dialog-head{padding:14px 16px}.rn-dialog-head h2{font-size:19px}.rn-dialog-body{padding:18px 16px}.rn-checklist{grid-template-columns:1fr}.rn-period-nav strong{font-size:13px}.rn-date-label{width:100%;max-width:none;justify-content:flex-end}.rn-period-tabs button{flex:1;min-width:64px}.rn-dialog-body .rn-hint{font-size:13px}#rnDialog{width:calc(100% - 24px);max-height:calc(100dvh - 24px)}.rn-plan-options{gap:8px}.rn-plan-options label{padding:9px}.rn-dialog-body form>[type=submit]{width:100%}.rn-card p{font-size:16px}}
  @media(prefers-reduced-motion:reduce){body.presence-renewal *,body.presence-renewal *:before,body.presence-renewal *:after{scroll-behavior:auto!important}}
  `;
  const feedbackCSS = `
  body.presence-renewal #app [data-rn=feedback-open] .pah-action-code{background-image:url('assets/winter-icons/chat.svg')!important;background-position:center!important;background-repeat:no-repeat!important;background-size:30px 30px!important}
  body.presence-renewal.rn-feedback-active #app main{background:#faf7f0!important}
  body.presence-renewal.rn-feedback-active :is(#fxCanvas,#presenceWinterCanvas){display:none!important}
  body.presence-renewal #app #rnFeedback{max-width:1240px!important;margin:0 auto!important;min-width:0!important;color:#20352e!important;padding-bottom:110px!important}
  body.presence-renewal #app #rnFeedback *{box-sizing:border-box}
  body.presence-renewal #app #rnFeedback .rn-feedback-heading{display:flex!important;align-items:flex-start!important;justify-content:space-between!important;gap:18px!important;flex-wrap:wrap!important;margin-bottom:22px!important}
  body.presence-renewal #app #rnFeedback h1{font-size:30px!important;line-height:1.35!important;letter-spacing:-1px!important;word-break:keep-all!important;margin:7px 0 10px!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-heading>div>span{font-size:11px!important;letter-spacing:1.3px!important;color:#7c6949!important;font-weight:700!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-heading p{font-size:16px!important;line-height:1.6!important;margin:0!important;color:#65756d!important}
  body.presence-renewal #app #rnFeedback button{font:inherit!important;font-size:14px!important;min-height:44px!important;min-width:44px!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;padding:10px 15px!important;border:1px solid #d9cebd!important;border-radius:9px!important;color:#244d3b!important;background:#fffdfa!important;cursor:pointer!important;white-space:nowrap!important}
  body.presence-renewal #app #rnFeedback button:hover{background:#f0f2e9!important}
  body.presence-renewal #app #rnFeedback .rn-actions{display:flex!important;gap:8px!important;flex-wrap:wrap!important;margin:0!important}
  body.presence-renewal #app #rnFeedback .rn-period-tabs{display:flex!important;gap:8px!important;flex-wrap:wrap!important;margin:0 0 18px!important}
  body.presence-renewal #app #rnFeedback button.rn-selected{background:#174b37!important;color:#fff!important;border-color:#174b37!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-search{display:grid!important;grid-template-columns:minmax(0,2fr) repeat(2,minmax(0,1fr))!important;gap:14px!important}
  body.presence-renewal #app #rnFeedback label{display:flex!important;flex-direction:column!important;gap:8px!important;font-size:13px!important;color:#4b5c51!important;font-weight:650!important;min-width:0!important;margin:0!important}
  body.presence-renewal #app #rnFeedback :is(input,select){display:block!important;width:100%!important;min-width:0!important;max-width:100%!important;min-height:48px!important;font:400 16px/1.5 Pretendard,-apple-system,sans-serif!important;color:#20352e!important;padding:10px 12px!important;border:1px solid #d9cebd!important;background:#fffdfa!important;border-radius:9px!important;box-shadow:none!important}
  body.presence-renewal #app #rnFeedback select{padding-right:30px!important}
  body.presence-renewal #app #rnFeedback #rnFeedbackDates:not([hidden]){display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:14px!important;margin:0 0 18px!important}
  body.presence-renewal #app #rnFeedback [hidden]{display:none!important}
  body.presence-renewal #app #rnFeedback #rnFeedbackStatus{padding:22px 0 16px!important;min-height:78px!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-count{display:flex!important;justify-content:space-between!important;gap:12px!important;align-items:center!important;flex-wrap:wrap!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-count>strong{font-size:25px!important;font-variant-numeric:tabular-nums!important;color:#174b37!important;line-height:1.4!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-count>strong>span{font-size:15px!important;margin-left:6px!important;color:#20352e!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-count>span{font-size:13px!important;color:#65756d!important;line-height:1.5!important}
  body.presence-renewal #app #rnFeedback #rnFeedbackStatus>p{font-size:14px!important;line-height:1.6!important;margin:10px 0 0!important;color:#65756d!important}
  body.presence-renewal #app #rnFeedback #rnFeedbackStatus .rn-feedback-error{color:#a61d2e!important}
  body.presence-renewal #app #rnFeedbackResults{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;align-items:start!important;gap:16px!important;min-width:0!important}
  body.presence-renewal #app #rnFeedbackResults.rn-feedback-single{grid-template-columns:minmax(0,900px)!important;justify-content:center!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-item{display:block!important;min-width:0!important;margin:0!important;padding:0!important;border:1px solid #dfcfbd!important;border-radius:15px!important;background:#fffdfa!important;overflow:hidden!important;box-shadow:0 2px 6px #58401c03!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-item>summary{display:block!important;list-style:none!important;position:relative!important;cursor:pointer!important;padding:20px!important;min-height:44px!important;margin:0!important;background:transparent!important;color:#20352e!important}
  body.presence-renewal #app #rnFeedback summary::-webkit-details-marker{display:none!important}
  body.presence-renewal #app #rnFeedback summary:focus-visible{outline:3px solid #a68037!important;outline-offset:-4px!important;border-radius:14px!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-identity{display:flex!important;align-items:center!important;gap:10px!important;min-width:0!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-initial{width:38px!important;height:38px!important;flex:0 0 38px!important;display:grid!important;place-items:center!important;background:#edf1e5!important;color:#174b37!important;border:1px solid #d9e2ce!important;border-radius:12px!important;font-size:17px!important;font-weight:700!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-identity>div{min-width:0!important;flex:1!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-identity strong{display:block!important;font-size:19px!important;line-height:1.4!important;color:#20352e!important;word-break:keep-all!important;overflow-wrap:anywhere!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-identity>div>span{display:block!important;font-size:12px!important;line-height:1.5!important;color:#65756d!important;margin-top:3px!important;word-break:keep-all!important;overflow-wrap:anywhere!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-kind{flex:0 0 auto!important;font-size:12px!important;line-height:1.5!important;padding:5px 8px!important;background:#edf3e8!important;color:#275d3b!important;border-radius:7px!important;font-weight:650!important;white-space:nowrap!important}
  body.presence-renewal #app #rnFeedback .rn-kind-training{background:#f7edd9!important;color:#83602c!important}
  body.presence-renewal #app #rnFeedback .rn-kind-legacy{background:#f0eeea!important;color:#6c7069!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-date{display:flex!important;flex-wrap:wrap!important;gap:6px 12px!important;margin-top:16px!important;font-size:12px!important;line-height:1.5!important;color:#65756d!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-date>time{font-weight:650!important;color:#40594a!important;white-space:nowrap!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-date>span{white-space:nowrap!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-preview{font-size:16px!important;line-height:1.7!important;word-break:keep-all!important;overflow-wrap:anywhere!important;margin:13px 0!important;display:-webkit-box!important;-webkit-line-clamp:2!important;-webkit-box-orient:vertical!important;overflow:hidden!important;min-height:54px!important;color:#354c3f!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-expand{display:flex!important;justify-content:space-between!important;align-items:center!important;font-size:13px!important;font-weight:650!important;color:#275d3b!important;margin-top:12px!important}
  body.presence-renewal #app #rnFeedback details[open] .rn-feedback-expand>span{transform:rotate(180deg)}
  body.presence-renewal #app #rnFeedback .rn-feedback-content{border-top:1px solid #e8dfd1!important;padding:0 20px 20px!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-content>section{padding:18px 0!important;border-bottom:1px solid #eee8dc!important;margin:0!important;background:transparent!important}
  body.presence-renewal #app #rnFeedback h3{font-size:13px!important;line-height:1.5!important;letter-spacing:0!important;color:#64775f!important;margin:0 0 8px!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-content p{font-size:16px!important;line-height:1.75!important;white-space:pre-wrap!important;word-break:keep-all!important;overflow-wrap:anywhere!important;margin:0!important;color:#20352e!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-content>footer{display:flex!important;flex-direction:column!important;gap:5px!important;margin-top:16px!important;font-size:12px!important;color:#738175!important;line-height:1.6!important;overflow-wrap:anywhere!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-empty{grid-column:1/-1!important;text-align:center!important;padding:48px 20px!important;border:1px dashed #d6c9b6!important;border-radius:15px!important;background:#fffdfa!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-empty h2{font-size:19px!important;line-height:1.5!important;color:#20352e!important;word-break:keep-all!important;margin:0 0 10px!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-empty p{font-size:15px!important;line-height:1.6!important;margin:0 0 20px!important;color:#65756d!important;word-break:keep-all!important}
  body.presence-renewal #app #rnFeedbackMore{justify-content:center!important;margin-top:20px!important}
  @media(max-width:1100px){body.presence-renewal #app #rnFeedbackResults{grid-template-columns:minmax(0,1fr)!important}}
  @media(max-width:650px){body.presence-renewal #app #rnFeedback .rn-feedback-search{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:12px!important}body.presence-renewal #app #rnFeedback .rn-feedback-search>label:first-child{grid-column:1/-1!important}body.presence-renewal #app #rnFeedback h1{font-size:27px!important}body.presence-renewal #app #rnFeedback .rn-feedback-heading{gap:14px!important;margin-bottom:18px!important}body.presence-renewal #app #rnFeedback .rn-period-tabs{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:8px!important}body.presence-renewal #app #rnFeedback .rn-period-tabs button{padding:10px 6px!important;font-size:14px!important}body.presence-renewal #app #rnFeedback #rnFeedbackDates:not([hidden]){grid-template-columns:minmax(0,1fr)!important}body.presence-renewal #app #rnFeedback .rn-feedback-kind{font-size:12px!important;padding:5px 6px!important}body.presence-renewal #app #rnFeedback .rn-feedback-item>summary{padding:18px 16px!important}body.presence-renewal #app #rnFeedback .rn-feedback-content{padding:0 16px 18px!important}body.presence-renewal #app #rnFeedback .rn-feedback-identity strong{font-size:18px!important}body.presence-renewal #app #rnFeedback .rn-feedback-initial{width:34px!important;height:34px!important;flex-basis:34px!important}}
  `;
  const refinementCSS = `
  body.presence-renewal #app #rnManagerReport .rn-team-summary{width:100%!important;max-width:100%!important;min-width:0!important;table-layout:fixed!important;font-size:clamp(13px,3.6vw,16px);font-variant-numeric:tabular-nums;line-height:1.5;border-collapse:collapse;margin:8px 0 26px;color:#233c30}
  body.presence-renewal #app #rnManagerReport .rn-team-summary caption{font-weight:750;font-size:18px;text-align:left;padding:0 0 10px}
  body.presence-renewal #app #rnManagerReport .rn-team-summary :is(th,td){padding:12px 5px;border-bottom:1px solid #d7dece;white-space:nowrap;text-align:right;color:#214233}
  body.presence-renewal #app #rnManagerReport .rn-team-summary th:first-child{width:37%!important;text-align:left}
  body.presence-renewal #app #rnManagerReport .rn-team-summary :is(th,td){min-width:0!important;box-sizing:border-box!important}
  body.presence-renewal #app #rnManagerReport .rn-team-summary tbody th{font-size:clamp(12px,3.2vw,15px)!important;white-space:normal!important;word-break:keep-all!important}
  body.presence-renewal #app #rnManagerReport .rn-team-summary tbody tr:first-child>*{background:#e5efde;font-weight:750}
  body.presence-renewal #app #rnManagerReport .ptwr-team{color:#305342!important}
  body.presence-renewal #app #rnManagerReport .ptwr-team select{color:#163f31!important;background:#fffefa!important;border:1px solid #bfcbbd!important;font-size:16px!important;min-height:44px!important}
  body.presence-renewal #app #tlHomeRoot .tlh-performance-metrics strong em{color:inherit!important}
  #app main #serviceWorkspaceNav[hidden]{display:none!important}
  #app main #serviceWorkspaceNav:not([hidden]){display:flex!important;align-items:center;flex-wrap:wrap;gap:8px;box-sizing:border-box;margin:0 auto;padding:12px clamp(10px,2.5vw,30px) 4px;background:transparent;color:#144733}
  #serviceWorkspaceNav div{display:grid;gap:3px;flex:1 1 350px;word-break:keep-all;font-size:14px}
  #serviceWorkspaceNav button{font:inherit;font-size:15px;font-weight:750;border:1px solid #cbd9cb;background:#fffefb;color:#214533;min-height:46px;min-width:0;padding:0 15px;border-radius:10px;cursor:pointer;white-space:nowrap}
  #serviceWorkspaceNav button[aria-pressed=true]{background:#104d36;color:white;border-color:#104d36}
  #app #m-sale.service-sales #serviceMemberList:not([hidden]){display:grid;grid-template-columns:repeat(auto-fit,minmax(min(126px,100%),1fr));gap:8px}
  #app #m-sale.service-sales #serviceMemberList button{display:flex;align-items:center;justify-content:space-between;gap:6px;min-width:0;min-height:48px;padding:8px 10px;border:1px solid #cdd8ca;border-radius:10px;line-height:1.3;cursor:pointer}
  #serviceMemberList strong{overflow-wrap:anywhere;font-weight:720;font-size:15px}
  #serviceMemberList span{color:#5e715f;font-size:13px;white-space:nowrap}
  body.presence-renewal #app #m-sale.service-sales :is(.admin-sale-help,.sh-unit,.sh-count,#saleDailyPanel>.sales-hero~.gauge-card,#saleDailyPanel>.sfeed,.sale-cal-controls,#saleDailyGoal){display:none!important}
  body.presence-renewal #app #m-sale.service-sales .sales-hero::before,body.presence-renewal #app #m-sale.service-sales:has(#serviceMemberList:not([hidden])) .sale-mini-tabs{display:none!important}
  body.presence-renewal #app #m-sale.service-sales #saleStatus{font-size:13px!important;word-break:keep-all;line-height:1.5}
  body.presence-renewal #app #m-sale.service-sales .sale-cal-week span{color:#52675a!important;font-size:13px!important}
  body.presence-renewal #app #m-sale.service-sales .sale-calendar{padding:4px!important;margin:0 auto 12px!important;max-width:630px!important}
  body.presence-renewal #app #m-sale.service-sales .sale-calendar :is(.sale-cal-head,.sale-cal-context,.sale-cal-legend,.sale-cal-context small,.sale-cal-context span,.sale-cal-head button,.sale-cal-head b){color:#24533e!important}
  body.presence-renewal #app #m-sale.service-sales .sale-cal-head button{background:#f2f6ee!important;border:1px solid #d2ddd0!important;min-width:44px;min-height:44px}
  body.presence-renewal #app #m-sale.service-sales .sale-cal-days button:not(.blank){background:#f6f6ef!important;color:#294737!important;min-height:50px;padding:3px 0!important;font-size:15px!important;border-radius:8px;box-shadow:none!important}
  body.presence-renewal #app #m-sale.service-sales .sale-cal-days button.has{background:#d8ecdd!important}
  body.presence-renewal #app #m-sale.service-sales .sale-cal-days button.zero{background:#ffe8e6!important;color:#a53236!important}
  body.presence-renewal #app #m-sale.service-sales .sale-cal-days button.na{background:#ffedc9!important;color:#7a500e!important}
  body.presence-renewal #app #m-sale.service-sales .sale-cal-days button.sel{background:#14543c!important;color:white!important}
  body.presence-renewal #app #m-sale.service-sales .sale-cal-days button :is(em,span){color:inherit!important;opacity:1!important}
  body.presence-renewal #app #m-sale.service-sales .sale-cal-days button em{font-size:11px!important;white-space:nowrap!important;letter-spacing:-.5px}
  body.presence-renewal #app #m-sale.service-sales .sale-stepper{display:grid!important;grid-template-columns:48px minmax(60px,1fr) 48px 58px;gap:8px;max-width:430px;margin:14px auto}
  body.presence-renewal #app #m-sale.service-sales .sale-stepper :is(button,input){width:100%!important;min-width:0!important;height:48px!important;border-radius:10px!important;border:1px solid #bfcfbf!important;background:#fff!important;box-shadow:none!important;color:#164830!important;text-align:center;font-size:18px;font-weight:700;padding:0!important}
  body.presence-renewal #app #m-sale.service-sales #serviceResultCount{font-size:21px;font-weight:750}
  body.presence-renewal #app #m-sale.service-sales #saleNA.on{background:#ffedc9!important;color:#734503!important}
  body.presence-renewal #app #m-sale.service-sales #saleDone{background:#0e5138!important;color:white!important;scroll-margin-block-end:110px;min-height:48px;max-width:430px;margin-inline:auto!important;word-break:keep-all;box-shadow:none!important}
  body.presence-renewal #app #m-sale.service-sales #saleClear{color:#9c2633!important;background:#fffaf8!important;min-height:44px;max-width:430px;margin-inline:auto!important}
  @media(max-width:719px){
    #app main #serviceWorkspaceNav button{flex:1 1 0;padding:0 3px;font-size:clamp(13px,3.8vw,15px)}
    body.presence-renewal #app #m-sale.service-sales .sale-cal-days{gap:3px!important}
    body.presence-renewal #app #m-sale.service-sales .sale-cal-legend{font-size:12px!important;gap:5px 8px!important}
    body.presence-renewal #app #m-sale.service-sales .sale-cal-context{display:block!important}
    body.presence-renewal #app #m-sale.service-sales .sale-cal-context small{display:none!important}
  }
  body.presence-renewal #app #m-sale.service-sales .sales-hero{border:1px solid #e4e1d2!important;padding:6px!important;background:#fffefa!important;color:#203e30!important}
  body.presence-renewal #app #m-sale.service-sales .sales-hero :is(.sh-who,.sh-count,.sh-date,.sh-unit,.sh-month,.sale-status,.sale-clear-help){color:#214533!important}
  body.presence-renewal #app #m-sale.service-sales .sale-calendar{border:none!important;background:#fffefa!important}
  @media(max-width:360px){body.presence-renewal #app #rnManagerReport .rn-team-summary :is(th,td){padding:10px 2px;font-size:12px}}

  body.presence-renewal #app #m-sale.service-sales .perfseg,
  body.presence-renewal #app #m-sale.service-sales .admin-sale-link-state,
  body.presence-renewal #app #m-sale.service-sales #adminSaleEdit .btn[onclick="testSheet()"],
  body.presence-renewal #app #m-sale.service-sales .sec-head .ko{display:none!important}
  body.presence-renewal #app #m-sale.service-sales .sec,
  body.presence-renewal #app #m-sale.service-sales #adminSaleEdit{background:#fffefa!important;color:#203e30!important;border:1px solid #dbddce!important;border-radius:14px!important;padding:clamp(12px,2vw,22px)!important;box-sizing:border-box!important}
  body.presence-renewal #app #m-sale.service-sales #adminSaleEdit{background:#f7f6ed!important}
  body.presence-renewal #app #m-sale.service-sales :is(.sec-head h2,#aseTitle,.sec-head .meta,.admin-sale-help){color:#214533!important;line-height:1.5!important;word-break:keep-all!important}
  body.presence-renewal #app #m-sale.service-sales #aseTitle{font-size:16px!important;letter-spacing:0!important}
  body.presence-renewal #app #m-sale.service-sales :is(.sale-mini-tabs,#adminSaleEdit input,#adminSaleEdit select,#adminSaleEdit button){background:#fff!important;color:#184734!important;font-size:16px!important;border:1px solid #cbd5c7!important;box-shadow:none!important;min-width:0!important;min-height:44px!important;color-scheme:light}
  body.presence-renewal #app #m-sale.service-sales .sale-mini-tabs button{color:#274634!important;font-size:15px!important;min-height:44px!important}
  body.presence-renewal #app #m-sale.service-sales #adminSaleEdit button[onclick="aseSave()"],
  body.presence-renewal #app #m-sale.service-sales .sale-mini-tabs button.on{background:#15543b!important;color:#fff!important;box-shadow:none!important}
  body.presence-renewal #app #m-sale.service-sales .admin-sale-stepper{gap:8px!important;grid-template-columns:44px minmax(0,1fr) 44px minmax(64px,1fr)!important}
  body.presence-renewal #app #m-sale.service-sales #aseDate{width:100%!important;box-sizing:border-box!important;max-width:100%!important}
  body.presence-renewal #app #m-sale.service-sales .admin-sale-select-row{gap:10px!important}
  body.presence-renewal #app #m-sale.service-sales .admin-sale-help{font-size:13px!important}
  body.presence-renewal #app #m-sale.service-sales [hidden]{display:none!important}
  body.presence-renewal #app #tlHomeRoot :is(.tlh-performance-card,.tlh-submit-card,.tlh-quick-status,.tlh-card,.tlh-section){background:#fffefa!important;color:#193d30!important}
  body.presence-renewal #app #tlHomeRoot :is(.tlh-performance-top span,.tlh-performance-metrics strong,.tlh-current-row strong,.tlh-submit-meta strong,.tlh-quick-status strong,.tlh-plan-metric strong,.tlh-member b){color:#14523b!important}
  body.presence-renewal #app #tlHomeRoot :is(.tlh-performance-card,.tlh-section,.tlh-quick-status) :is(.tlh-performance-metrics span,.tlh-current-row span,.tlh-quick-status span,.tlh-section-head p,.tlh-performance-top small,.tlh-performance-foot small,.tlh-member small,.tlh-submit-meta div){color:#486354!important}
  body.presence-renewal #app #tlHomeRoot .tlh-pending-person:is(button){display:flex!important;justify-content:space-between!important;color:#194531!important;background:#f2f5ed!important;border:1px solid #ccd6c6!important;padding:10px 14px!important;gap:8px!important;align-items:center!important}
  body.presence-renewal #app #tlHomeRoot .tlh-pending-person:is(button) small{color:#18553a!important;white-space:nowrap!important}
  @media(max-width:540px){body.presence-renewal #app #workspaceProfit #pwProfitRange{display:none!important}
    body.presence-renewal #app #m-sale.service-sales .admin-sale-stepper{grid-template-columns:44px minmax(0,1fr) 44px!important}
    body.presence-renewal #app #m-sale.service-sales .admin-sale-select-row{grid-template-columns:minmax(0,1fr)!important}
    body.presence-renewal #app #m-sale.service-sales #adminSaleEdit .admin-sale-stepper button[onclick="aseSave()"]{grid-column:1/-1!important}
  }
  /* One quiet workspace surface; seasonal art remains the brand accent. */
  body.presence-renewal #app main{background:#f8f6f0!important}
  body.presence-renewal #app :is(#workspaceHome,#workspacePeople,#workspaceLearning,#workspaceProfit){--bg:#f8f6f0;--surface:#fffefa;--card:#fffefa;--card-2:#eef0e5;--cream:#20392e;--text:#20392e;--muted:#64715e;--faint:#6e7867;--line:#deded3;--line-soft:#e7e8df;--green:#315c40;--green-soft:#315c40;--amber:#85612f;--danger:#a42436}
  body.presence-renewal #app :is(.rn-page-heading>span,.rn-feedback-heading>div>span,.pw-kicker){display:none!important}
  body.presence-renewal #app :is(.rn-page-heading,.pw-head){margin-bottom:22px!important}
  body.presence-renewal #app :is(.rn-page-heading h1,.pw-head h1){color:#20392e!important;letter-spacing:-.8px!important;line-height:1.3!important;margin:0 0 8px!important}
  body.presence-renewal #app :is(.rn-card,.pw-panel){box-shadow:none!important;border-color:#deded3!important}
  body.presence-renewal #app .pw-primary{background:#194c39!important;border-color:#194c39!important;color:#fff!important}
  body.presence-renewal #app .pw-primary:hover{background:#103c2b!important}
  body.presence-renewal #app :is(.rn-card-head,.rn-people-overview header,.rn-people-album header){display:flex!important;align-items:center!important;justify-content:space-between!important;gap:12px!important}
  body.presence-renewal #app .rn-link{min-height:44px!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;white-space:nowrap!important;padding:8px!important;font-size:14px!important}
  body.presence-renewal #app .rn-icon-button svg{width:21px!important;height:21px!important;display:block!important;position:static!important;margin:0!important}

  /* Home keeps the approved composition, with denser actions and honest status. */
  body.presence-renewal.rn-home-active #app #m-home>.wrap{padding-top:22px!important;align-items:start!important}
  body.presence-renewal.rn-home-active #app #workspaceHomeGreeting{padding:0!important;align-items:center!important}
  body.presence-renewal #app #workspaceHomeGreeting .rn-greeting-copy{display:grid!important;gap:6px!important}
  body.presence-renewal #app #workspaceHomeGreeting .rn-season-label{font-size:11px!important;line-height:1.45!important;letter-spacing:1.2px!important;margin:0!important}
  body.presence-renewal.rn-home-active #app #workspaceHomeGreeting h1{font-size:32px!important;line-height:1.3!important;margin:0!important}
  body.presence-renewal #app #workspaceHomeGreeting p{margin:0!important;line-height:1.5!important}
  body.presence-renewal.rn-home-active #app #workspaceHomeGreeting>time{font-size:14px!important;line-height:1.5!important;margin:0!important}
  body.presence-renewal #app :is(#rnTasks,#rnPerformance,#rnNews){padding:18px 20px!important;align-self:start!important}
  body.presence-renewal #app .rn-card h2{font-size:20px!important;line-height:1.4!important}
  body.presence-renewal #app #rnTasks .rn-tasks{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px 16px!important;margin-top:12px!important}
  body.presence-renewal #app #rnTasks .rn-tasks button{min-height:44px!important;padding:6px 4px!important;border:0!important;border-bottom:1px solid #e8e7de!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;font-size:15px!important;gap:10px!important;font-weight:600!important}
  body.presence-renewal #app #rnTasks .rn-tasks button:hover{background:#efeee5!important}
  body.presence-renewal #app #rnTasks .rn-tasks button>svg{width:20px!important;height:20px!important;flex-basis:20px!important;color:#315c45!important}
  body.presence-renewal #app #rnTasks .rn-task-copy{display:flex!important;flex-direction:column!important;align-items:flex-start!important;justify-content:center!important;gap:1px!important;min-width:0!important}
  body.presence-renewal #app #rnTasks .rn-task-copy>span{white-space:nowrap!important;line-height:1.4!important;color:#20392e!important}
  body.presence-renewal #app #rnTasks .rn-primary .rn-task-copy>span{color:#fff!important}
  body.presence-renewal #app #rnTasks .rn-task-copy>small{font-size:12px!important;line-height:1.45!important;color:#4b6d4e!important;font-weight:500!important}
  body.presence-renewal #app #rnTasks .rn-tasks .rn-primary{padding-left:10px!important;padding-right:10px!important;border:0!important;border-radius:8px!important;background:#b82132!important;color:#fff!important;box-shadow:inset 0 1px #ffffff20!important}
  body.presence-renewal #app #rnTasks .rn-tasks .rn-primary>svg{color:#fff!important}
  body.presence-renewal #app .rn-card-holly{width:32px!important;top:14px!important;right:16px!important}
  body.presence-renewal.rn-home-active #app #workspaceHomeGarden{align-self:start!important;border-color:#deded3!important}
  body.presence-renewal.rn-home-active #app #workspaceHomeGarden #pwHomeGardenToggle{font-size:20px!important;min-height:44px!important;padding:12px 108px 8px 16px!important}
  body.presence-renewal.rn-home-active #app #workspaceHomeGarden #treeSecHome{padding:0 14px 8px!important}
  body.presence-renewal.rn-home-active #app #workspaceHomeGarden #treeSecHome .tree-stage{height:auto!important;aspect-ratio:2.85!important}
  body.presence-renewal #app #rnGardenSummary{display:flex!important;align-items:center!important;gap:14px!important;flex-wrap:wrap!important;padding:4px 16px 14px!important}
  body.presence-renewal #app #rnGardenSummary p{font-size:13px!important;line-height:1.5!important;margin:0 0 5px!important}
  body.presence-renewal #app #rnGardenSummary strong{font-size:22px!important}
  body.presence-renewal #app #rnGardenSummary .rn-garden-progress{flex:1!important;min-width:120px!important}
  body.presence-renewal.rn-home-active #app #workspaceHomeGarden #rnGardenMore{position:absolute!important;top:3px!important;right:16px!important;min-height:44px!important;font-size:13px!important;margin:0!important;padding:0!important}
  body.presence-renewal #app .rn-week-controls{margin-top:0!important;padding-bottom:8px!important}
  body.presence-renewal #app #rnPerformance .rn-week-controls>button{background:#fffdfa!important;color:#214c38!important;border:1px solid #d9ddcf!important;box-shadow:none!important}
  body.presence-renewal #app #rnPerformance .rn-calendar>input{width:44px!important;max-width:none!important;height:44px!important;left:-1px!important;top:-1px!important}
  body.presence-renewal #app .rn-metrics{margin:12px 0 8px!important}
  body.presence-renewal #app #rnNews{min-height:158px!important}
  body.presence-renewal #app #rnNews .rn-empty{padding:16px 0 8px!important;font-size:14px!important}
  body.presence-renewal #app #rnNews .rn-stocking{display:none!important}
  body.presence-renewal #app #rnNews .rn-news-list{display:grid!important;gap:8px!important}
  body.presence-renewal #app #rnNews .rn-news-row{padding:16px 0!important}
  body.presence-renewal #app #rnValues{padding-top:17px!important;padding-bottom:17px!important;min-height:64px!important}

  /* People uses actual public identities, real connections and saved albums. */
  body.presence-renewal #app #workspacePeople :is(h2,p){margin:0!important}
  body.presence-renewal #app #workspacePeople h2{font-size:20px!important;line-height:1.4!important;letter-spacing:-.4px!important}
  body.presence-renewal #app #workspacePeople :is(h2,strong){color:#20392e!important}
  body.presence-renewal #app .rn-people-overview{display:grid!important;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr)!important;gap:32px!important;padding:24px 0 30px!important;border-top:1px solid #d9ddcf!important;border-bottom:1px solid #d9ddcf!important}
  body.presence-renewal #app .rn-team-preview{min-width:0!important;padding-right:28px!important;border-right:1px solid #d9ddcf!important}
  body.presence-renewal #app .rn-people-directory{min-width:0!important}
  body.presence-renewal #app .rn-face{display:flex!important;align-items:center!important;justify-content:center!important;width:44px!important;height:44px!important;flex:0 0 44px!important;border-radius:50%!important;background:#e7ecdd!important;color:#2e553d!important;font-size:19px!important;font-weight:600!important;overflow:hidden!important}
  body.presence-renewal #app .rn-face img{width:100%!important;height:100%!important;object-fit:cover!important}
  body.presence-renewal #app :is(.rn-directory-row,.rn-team-root,.rn-team-branches>div){display:flex!important;align-items:center!important;gap:12px!important;min-width:0!important}
  body.presence-renewal #app :is(.rn-directory-row,.rn-team-root,.rn-team-branches>div)>span:last-child{min-width:0!important}
  body.presence-renewal #app :is(.rn-directory-row,.rn-team-root,.rn-team-branches>div) strong{display:block!important;font-size:17px!important;line-height:1.5!important;overflow-wrap:anywhere!important}
  body.presence-renewal #app :is(.rn-directory-row,.rn-team-root,.rn-team-branches>div) small{display:block!important;font-size:13px!important;line-height:1.5!important;color:#66735e!important}
  body.presence-renewal #app .rn-directory-row{padding:12px 0!important;border-bottom:1px solid #e5e6dc!important}
  body.presence-renewal #app .rn-directory-row:last-child{border:0!important}
  body.presence-renewal #app .rn-team-root{width:max-content!important;max-width:100%!important;margin:28px auto 0!important;padding:14px 20px!important;background:#e9eee0!important;border-radius:12px!important}
  body.presence-renewal #app .rn-team-branches{position:relative!important;display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:20px 16px!important;margin-top:32px!important;padding-top:24px!important;border-top:1px solid #b5c4aa!important}
  body.presence-renewal #app .rn-team-branches:before{content:'';position:absolute;left:50%;top:-32px;height:32px;border-left:1px solid #b5c4aa}
  body.presence-renewal #app .rn-team-faces{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:22px 12px!important;margin:28px 0!important}
  body.presence-renewal #app .rn-team-faces>div{display:flex!important;flex-direction:column!important;align-items:center!important;gap:6px!important;min-width:0!important}
  body.presence-renewal #app .rn-team-faces .rn-face{width:58px!important;height:58px!important;flex-basis:58px!important;font-size:24px!important}
  body.presence-renewal #app .rn-team-faces strong{font-size:15px!important;line-height:1.5!important;overflow-wrap:anywhere!important}
  body.presence-renewal #app .rn-team-faces small{font-size:12px!important;color:#66735e!important}
  body.presence-renewal #app .rn-people-albums{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:32px!important;margin-top:28px!important}
  body.presence-renewal #app .rn-people-album{min-width:0!important}
  body.presence-renewal #app .rn-photo-strip{display:grid!important;grid-template-columns:repeat(auto-fit,minmax(120px,1fr))!important;gap:12px!important;margin-top:16px!important}
  body.presence-renewal #app .rn-photo-strip button{display:block!important;min-width:0!important;min-height:44px!important;padding:0!important;border:0!important;background:transparent!important;text-align:left!important;border-radius:8px!important;overflow:hidden!important;cursor:pointer!important}
  body.presence-renewal #app .rn-photo-strip img{width:100%!important;height:146px!important;object-fit:cover!important;display:block!important;border-radius:8px!important}
  body.presence-renewal #app .rn-photo-strip button>span{display:block!important;padding:10px 0!important}
  body.presence-renewal #app .rn-photo-strip strong{display:block!important;font-size:15px!important;line-height:1.5!important;word-break:keep-all!important;overflow-wrap:anywhere!important}
  body.presence-renewal #app .rn-photo-strip small{display:block!important;font-size:12px!important;color:#66735e!important;line-height:1.5!important}
  body.presence-renewal #app .rn-album-empty{display:flex!important;flex-wrap:wrap!important;align-items:center!important;gap:14px!important;min-height:140px!important;margin-top:16px!important;padding:20px!important;background:#eeeee5!important;border-radius:10px!important}
  body.presence-renewal #app .rn-album-empty>svg{width:30px!important;height:30px!important;flex-shrink:0!important;color:#557153!important}
  body.presence-renewal #app .rn-album-empty>div{flex:1!important;min-width:150px!important}
  body.presence-renewal #app .rn-album-empty strong{font-size:16px!important;line-height:1.5!important;word-break:keep-all!important}
  body.presence-renewal #app .rn-album-empty p{font-size:14px!important;line-height:1.6!important;margin-top:6px!important;color:#66735e!important}
  body.presence-renewal #app .rn-album-empty button{min-height:44px!important;border:1px solid #cbd3bf!important;border-radius:8px!important;padding:8px 12px!important;background:#faf9f3!important;color:#244d38!important;white-space:nowrap!important;font-size:14px!important}

  /* Growth starts with the next real lesson, then keeps the full curriculum. */
  body.presence-renewal #app #rnGrowthFocus{display:flex!important;align-items:center!important;justify-content:space-between!important;flex-wrap:wrap!important;gap:20px!important;padding:24px!important;margin-bottom:22px!important;background:#e9efdf!important;border-left:3px solid #315c40!important;border-radius:0 12px 12px 0!important}
  body.presence-renewal #app #rnGrowthFocus>div:first-child{flex:1!important;min-width:220px!important}
  body.presence-renewal #app #rnGrowthFocus p{font-size:13px!important;color:#4e6a47!important;margin:0 0 9px!important}
  body.presence-renewal #app #rnGrowthFocus h2{font-size:24px!important;line-height:1.4!important;letter-spacing:-.5px!important;word-break:keep-all!important;margin:0 0 8px!important}
  body.presence-renewal #app #rnGrowthFocus span{font-size:16px!important;line-height:1.6!important;color:#53634c!important}
  body.presence-renewal #app #rnGrowthFocus .pw-actions{margin:0!important;gap:10px!important}
  body.presence-renewal #app #rnGrowthTools{padding:24px 0!important;border-bottom:1px solid #d9ddcf!important;margin-bottom:24px!important}
  body.presence-renewal #app #rnGrowthTools h2{font-size:20px!important;line-height:1.4!important;margin:0!important}
  body.presence-renewal #app #workspaceLearning>.pw-panel{border:0!important;border-radius:0!important;padding:4px 0 12px!important;background:transparent!important}
  body.presence-renewal #app #workspaceLearning>.pw-panel>article.pw-row{padding:20px 0!important;border-bottom:1px solid #d9ddcf!important}
  body.presence-renewal #app #workspaceLearning>.pw-panel>article h3{font-size:18px!important;line-height:1.5!important;margin:5px 0!important}
  body.presence-renewal #app #workspaceLearning :is(.pw-personal-promotion-kicker,.pwp-eyebrow){display:none!important}

  /* Data is structured by alignment, with one shared visual language for periods. */
  body.presence-renewal #app #workspaceProfit>.pw-three{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:0!important;background:transparent!important;border-top:1px solid #d9ddcf!important;border-bottom:1px solid #d9ddcf!important;margin:22px 0!important;padding:20px 0!important}
  body.presence-renewal #app #workspaceProfit>.pw-three>.pw-panel{background:transparent!important;border:0!important;border-right:1px solid #d9ddcf!important;border-radius:0!important;padding:0 22px!important}
  body.presence-renewal #app #workspaceProfit>.pw-three>.pw-panel:first-child{padding-left:0!important}
  body.presence-renewal #app #workspaceProfit>.pw-three>.pw-panel:last-child{border:0!important}
  body.presence-renewal #app #workspaceProfit .pw-metric{font-size:38px!important;line-height:1.3!important;font-variant-numeric:tabular-nums!important;letter-spacing:-1px!important}
  body.presence-renewal #app #workspaceProfit .pw-period-picker{padding:16px!important;background:#fffefa!important;border-color:#deded3!important;box-shadow:none!important}
  body.presence-renewal #app #workspaceProfit .pw-period-controls{margin-top:10px!important}
  body.presence-renewal #app #workspaceProfit .pw-profit-person-picker{padding-top:10px!important;margin-top:10px!important}
  body.presence-renewal #app #rnManager>.rn-card{padding:16px 20px!important;margin-top:14px!important;margin-bottom:24px!important}
  body.presence-renewal #app #rnManagerDownload .rn-download{margin-top:10px!important;padding-top:12px!important}
  body.presence-renewal #app #rnManager .rn-download>div>p{margin:3px 0!important}
  body.presence-renewal #app #rnManagerReport .ptwr>header :is(.ptwr-period,[data-weekly-back]){display:none!important}
  body.presence-renewal #app #rnManagerReport .ptwr>header h1{font-size:22px!important;line-height:1.4!important;margin:0 0 12px!important;color:#20392e!important}
  body.presence-renewal #app #rnManagerReport .ptwr>header>p{display:none!important}
  body.presence-renewal #app #rnManagerReport .ptwr>header{margin:0!important;padding-top:0!important}
  body.presence-renewal #app #rnManagerReport .ptwr-rate-number>span{display:flex!important;align-items:center!important;gap:8px!important;min-width:0!important}
  body.presence-renewal #app #rnManagerReport .ptwr-rate-number input[type=number]{display:inline-block!important;box-sizing:border-box!important;width:80px!important;max-width:80px!important;min-width:60px!important;flex:0 1 80px!important;padding:8px!important;margin:6px 0!important}
  body.presence-renewal #app #rnManager .rn-page-heading p{max-width:720px!important}
  body.presence-renewal #app #rnManager>.rn-period-tabs button{background:#fffefa!important;color:#244d38!important;border:1px solid #d9ddcf!important}
  body.presence-renewal #app #rnManager>.rn-period-tabs .rn-selected{background:#194c39!important;color:#fff!important;border-color:#194c39!important}
  body.presence-renewal #app #rnManager>.rn-card .rn-period-nav>button:not(.rn-link){background:#fffefa!important;color:#244d38!important;border:1px solid #d9ddcf!important}
  body.presence-renewal #app #adminHomeMount :is(.pah-eyebrow,.pah-action .pah-status,.pah-action-go){display:none!important}
  body.presence-renewal #app #adminHomeMount .pah-action:after{display:none!important}

  /* Feedback keeps its identity and date together, ahead of the reading content. */
  body.presence-renewal #app #rnFeedback .rn-feedback-heading{flex-wrap:nowrap!important;align-items:flex-start!important;margin-bottom:18px!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-heading>div:first-child{min-width:0!important;flex:1!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-heading h1{margin-top:0!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-heading p{margin-bottom:0!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-heading .rn-actions{display:flex!important;flex-wrap:nowrap!important;margin:0!important;gap:8px!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-heading .rn-icon-button{display:inline-flex!important;align-items:center!important;justify-content:center!important;width:44px!important;height:44px!important;padding:0!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-heading .rn-icon-button>svg{flex:0 0 21px!important;width:21px!important;height:21px!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-filters{padding:16px 20px!important;background:#fffefa!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-quick{display:grid!important;grid-template-columns:minmax(0,1fr) 180px!important;align-items:end!important;gap:12px!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-quick label{gap:6px!important}
  body.presence-renewal #app #rnFeedback :is(.rn-feedback-query-label,.rn-feedback-range-label)>span{font-size:12px!important;line-height:1.5!important}
  body.presence-renewal #app #rnFeedback #rnFeedbackFilterDetails{margin-top:8px!important;border-top:1px solid #e4e5d9!important}
  body.presence-renewal #app #rnFeedback #rnFeedbackFilterDetails>summary{min-height:44px!important;display:flex!important;align-items:center!important;gap:14px!important;list-style:none!important;padding:6px 0!important;cursor:pointer!important;box-sizing:border-box!important}
  body.presence-renewal #app #rnFeedback #rnFeedbackFilterDetails>summary:after{content:'+';font-size:20px;line-height:1;margin-left:auto;color:#36593e}
  body.presence-renewal #app #rnFeedback #rnFeedbackFilterDetails[open]>summary:after{content:'−'}
  body.presence-renewal #app #rnFeedback #rnFeedbackFilterDetails>summary strong{font-size:14px!important;line-height:1.5!important;white-space:nowrap!important}
  body.presence-renewal #app #rnFeedback #rnFeedbackFilterSummary{font-size:12px!important;line-height:1.5!important;color:#64745d!important;word-break:keep-all!important;overflow-wrap:anywhere!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-search{grid-template-columns:repeat(2,minmax(0,1fr))!important;padding:8px 0 12px!important;gap:12px!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-search>label:first-child{grid-column:auto!important}
  body.presence-renewal #app #rnFeedback #rnFeedbackDates:not([hidden]){margin-top:12px!important;grid-template-columns:repeat(2,minmax(0,1fr))!important}
  body.presence-renewal #app #rnFeedbackResults{display:block!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-item{border:0!important;border-bottom:1px solid #d9ddcf!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;overflow:visible!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-item>summary{display:grid!important;grid-template-columns:minmax(250px,.9fr) minmax(0,1.3fr) 100px!important;grid-template-rows:auto auto!important;gap:4px 24px!important;padding:22px 0!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-identity{grid-column:1!important;grid-row:1!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-date{grid-column:1!important;grid-row:2!important;margin:8px 0 0!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-preview{grid-column:2!important;grid-row:1/3!important;align-self:center!important;margin:0!important;min-height:0!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-expand{grid-column:3!important;grid-row:1/3!important;align-self:center!important;gap:8px!important;margin:0!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-kind{font-size:12px!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-content{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:24px!important;padding:22px 0!important;border-top:1px solid #d9ddcf!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-content>section{padding:0!important;border:0!important}
  body.presence-renewal #app #rnFeedback .rn-feedback-content>footer{grid-column:1/-1!important;margin-top:0!important}
  @container rn-tasks-card (max-width:560px){body.presence-renewal #app #rnTasks .rn-tasks{grid-template-columns:minmax(0,1fr)!important}}
  @media(max-width:1250px){body.presence-renewal #app #rnTasks .rn-tasks{grid-template-columns:minmax(0,1fr)!important}}
  @media(min-width:651px) and (max-width:1400px){
    body.presence-renewal.rn-home-active #app #workspaceHome>#rnTasks{grid-column:1/-1!important;grid-row:2!important}
    body.presence-renewal #app #rnTasks .rn-tasks{grid-template-columns:repeat(2,minmax(0,1fr))!important}
    body.presence-renewal.rn-home-active #app #workspaceHome>#rnPerformance{grid-column:1!important;grid-row:3/5!important}
    body.presence-renewal.rn-home-active #app #workspaceHomeGarden{grid-column:2!important;grid-row:3!important}
    body.presence-renewal.rn-home-active #app #workspaceHome>#rnNews{grid-column:2!important;grid-row:4!important}
    body.presence-renewal.rn-home-active #app #workspaceHome>#rnValues{grid-column:1/-1!important;grid-row:5!important}
  }
  @container rn-tasks-card (max-width:560px){body.presence-renewal #app #rnTasks .rn-tasks{grid-template-columns:minmax(0,1fr)!important}}
  @media(max-width:1100px){body.presence-renewal #app #rnFeedback .rn-feedback-item>summary{grid-template-columns:minmax(250px,1fr) 100px!important}body.presence-renewal #app #rnFeedback .rn-feedback-preview{grid-column:1!important;grid-row:3!important;margin-top:8px!important}body.presence-renewal #app #rnFeedback .rn-feedback-expand{grid-column:2!important;grid-row:1/4!important}body.presence-renewal #app #rnFeedback .rn-feedback-content{grid-template-columns:minmax(0,1fr)!important}body.presence-renewal #app .rn-people-overview{gap:22px!important}body.presence-renewal #app .rn-team-preview{padding-right:20px!important}}
  @media(max-width:650px){
    body.presence-renewal.rn-home-active #app #m-home>.wrap{padding-top:16px!important;gap:14px!important}
    body.presence-renewal.rn-home-active #app #workspaceHomeGreeting h1{font-size:26px!important}
    body.presence-renewal #app #workspaceHomeGreeting .rn-season-label{font-size:10px!important}
    body.presence-renewal.rn-home-active #app #workspaceHomeGreeting>time{margin-top:8px!important;font-size:12px!important}
    body.presence-renewal #app #workspaceHomeGreeting .rn-header-garland{width:110px!important;top:-6px!important}
    body.presence-renewal #app :is(#rnTasks,#rnPerformance,#rnNews){padding:16px!important}
    body.presence-renewal #app #rnTasks .rn-tasks{margin-top:10px!important;gap:8px!important}
    body.presence-renewal #app #rnTasks .rn-tasks button{font-size:16px!important;min-height:44px!important;padding-top:6px!important;padding-bottom:6px!important}
    body.presence-renewal.rn-home-active #app #workspaceHome>#rnPerformance{grid-column:1!important;grid-row:3!important}
    body.presence-renewal.rn-home-active #app #workspaceHomeGarden{grid-column:1!important;grid-row:4!important}
    body.presence-renewal #app #rnPerformance .rn-card-head{gap:6px!important}
    body.presence-renewal #app #rnPerformance .rn-card-head h2{font-size:18px!important;gap:7px!important}
    body.presence-renewal #app #rnPerformance .rn-live{font-size:12px!important}
    body.presence-renewal #app #rnPerformance .rn-card-head .rn-link{font-size:13px!important;padding-left:0!important;padding-right:0!important}
    body.presence-renewal #app .rn-chart figcaption,body.presence-renewal #app .rn-chart-day small{font-size:12px!important}
    body.presence-renewal #app .rn-people-overview{grid-template-columns:minmax(0,1fr)!important;gap:24px!important;padding:16px 0 24px!important}
    body.presence-renewal #app .rn-team-preview{border-right:0!important;padding:0 0 24px!important;border-bottom:1px solid #d9ddcf!important}
    body.presence-renewal #app .rn-people-albums{grid-template-columns:minmax(0,1fr)!important;gap:24px!important;margin-top:24px!important}
    body.presence-renewal #app .rn-people-album h2{font-size:19px!important}
    body.presence-renewal #app .rn-album-empty{padding:16px!important}
    body.presence-renewal #app #rnGrowthFocus{padding:20px 18px!important;gap:16px!important}
    body.presence-renewal #app #rnGrowthFocus h2{font-size:22px!important}
    body.presence-renewal #app #rnGrowthFocus>div:first-child{min-width:0!important;flex-basis:100%!important}
    body.presence-renewal #app #rnGrowthFocus .pw-actions{width:100%!important}
    body.presence-renewal #app #rnGrowthFocus .pw-actions button{flex:1!important;white-space:nowrap!important}
    body.presence-renewal #app #workspaceProfit>.pw-three{grid-template-columns:repeat(2,minmax(0,1fr))!important;row-gap:20px!important}
    body.presence-renewal #app #workspaceProfit>.pw-three>.pw-panel{padding:0 12px!important;min-width:0!important}
    body.presence-renewal #app #workspaceProfit>.pw-three>.pw-panel:last-child{grid-column:1/-1!important;border-top:1px solid #d9ddcf!important;padding:18px 0 0!important}
    body.presence-renewal #app #rnFeedback .rn-feedback-heading{gap:8px!important}
    body.presence-renewal #app #rnFeedback .rn-feedback-heading h1{font-size:26px!important}
    body.presence-renewal #app #rnFeedback .rn-feedback-heading p{font-size:14px!important;line-height:1.5!important;word-break:keep-all!important}
    body.presence-renewal #app #rnFeedback .rn-feedback-filters{padding:12px 14px!important}
    body.presence-renewal #app #rnFeedback .rn-feedback-quick{grid-template-columns:minmax(0,1fr) 120px!important;gap:10px!important}
    body.presence-renewal #app #rnFeedback .rn-feedback-quick input{padding-left:10px!important;padding-right:8px!important}
    body.presence-renewal #app #rnFeedback #rnFeedbackFilterDetails>summary{gap:10px!important}
    body.presence-renewal #app #rnFeedback .rn-feedback-item>summary{display:block!important;padding:20px 0!important}
    body.presence-renewal #app #rnFeedback .rn-feedback-preview{margin-top:12px!important}
    body.presence-renewal #app #rnFeedback .rn-feedback-expand{margin-top:12px!important}
    body.presence-renewal #app #rnFeedback .rn-feedback-content{padding:18px 0!important;gap:22px!important}
    body.presence-renewal #app #rnFeedback #rnFeedbackDates:not([hidden]){grid-template-columns:minmax(0,1fr)!important}
  }
  `;
  function previewFixture() {
    // Explicit local-only visual fixture. It cannot run on the deployed origin
    // and replaces ALL database transport before a fixture identity is assigned.
    const query=new URLSearchParams(location.search),requested=query.get('renewalPreview');
    if(!['localhost','127.0.0.1','::1'].includes(location.hostname)||!['IC','LR','TL','admin'].includes(requested))return;
    const firstPreview=!localPreview,previewTab=firstPreview?'home':curTab;localPreview=true;document.body.dataset.rnLocal='true';
    const transport={on:DB.on,get:DB.get,set:DB.set,update:DB.update,push:DB.push,tx:DB.tx};
    const values={workspaceSettings:{season:'winter'},pr:312,waters:{},workspaceGarden:{},workspaceAccess:{},workspaceProfiles:{}};
    const lookup=path=>Object.prototype.hasOwnProperty.call(values,path)?values[path]:String(path||'').split('/').reduce((v,k)=>v?.[k],values)??null;
    DB.on=(path,callback,onerror)=>{queueMicrotask(()=>{if(path.startsWith('workspaceLearning/')){if(query.get('feedbackState')==='loading')return;if(query.get('feedbackState')==='error'){onerror?.();return;}}callback(lookup(path)||{});});return ()=>{};};
    DB.get=async path=>lookup(path);
    for(const key of ['set','update','push','tx','remove'])DB[key]=async()=>undefined;
    window.__firebaseReady=true;
    window.__presenceRenewalLabFixture=api=>{
      const M=window.PresenceRecapLabModel,owner=actor();let selected=owner.uid;
      const people=Object.values(state.users).filter(u=>u.status==='active'),members=requested==='admin'?people:requested==='TL'?people.filter(u=>u.uid!== 'fixture-foreign'):[owner];
      const snapshot=month=>{
        const weeks={};M.monthWeeks(month).forEach((w,i)=>{if(w.payDate<=today()&&query.get('labState')!=='empty')weeks[w.payDate]={netPaymentCents:26400000+i*3300000,rejectSWCount:i%2,rejectCLCount:0,resubmitCount:0,payType:'performance'};});
        const view=M.buildView({month,weeks,bond:query.get('labState')==='empty'?{}:{snapshots:[{id:'preview-balance',month,kind:'snapshot',balanceCents:54000000,asOfDate:month+'-01'}]},asOf:today(),permissions:{canSaveWeek:true,canSaveBond:true,canManageBond:requested==='admin',canViewBondRanking:requested==='admin',canExportRecap:['TL','admin'].includes(requested)&&query.get('denyExport')!=='1',exportLabel:requested==='admin'?'Presence 전체':'FUSE 우리 팀'}});
        view.weeks.forEach(w=>{w.editable=true;w.eligible=true;w.summary={estimateCents:30250000,estimateLabel:'참고 생산성',estimateNote:'실제 입금과 별도'};});
        Object.assign(view,{selectedUid:selected,permittedMembers:members,bondRanking:{targetMonth:M.addDays(month+'-01',-120).slice(0,7),rows:[]}});return view;
      };
      const readOnly=async()=>{throw Error('로컬 미리보기입니다. 실제 기록은 저장하지 않습니다.');};
      return {actor,canView:()=>true,model:M,month:api.month,today:today(),loadMonth:async month=>{if(query.get('labState')==='error')throw Error('연결을 확인한 뒤 다시 불러와 주세요.');return snapshot(month);},onTargetChange:uid=>{if(members.some(u=>u.uid===uid))selected=uid;},onMonthChange:month=>api.remember({month,uid:selected}),onBack:api.back,onSaveWeek:readOnly,onSaveBond:readOnly,onSavePaidDate:readOnly,recognize:(file,opts)=>window.PresenceRecapLabOCR.recognize(file,opts),cancelRecognition:()=>window.PresenceRecapLabOCR.cancel(),onPrepareRecap:async()=>{throw Error('예시 화면입니다. 실제 PPT는 로그인한 운영 화면에서 내려받을 수 있습니다.');},onViewRecap:api.viewRecap,onDownloadBondRanking:api.downloadBondRanking};
    };
    const uid=requested==='admin'?'admin':requested==='TL'?'umqn54ujf':'renewal-fixture-'+requested.toLowerCase();
    me={uid,name:requested==='admin'?'임재영':requested==='TL'?'검수 리더':'검수 팀원',role:requested==='admin'?'AOP':requested,status:'active',test:true};
    if(requested==='admin')window.__adminOff=false;
    state.users={[uid]:me};state.sales={};state.waters={};state.pr=312;state.notices=[{title:'다음 주 팀 정기 미팅 안내',body:'다음 주 팀 일정과 준비 내용을 확인해 주세요.',t:Date.now()},{title:'팀의 성장을 함께 나눠요',body:'동료와 함께 쌓아 온 현장 경험을 나눠주세요.',t:Date.now()-86400000}];
    const start=C.monday(today());[1,2,0,1,0,0].forEach((count,i)=>{if(count)state.sales['fixture-'+i]={name:me.name,date:C.add(start,i),count,checked:true,t:Date.now()};});
    if(requested==='TL'||requested==='admin'){
      // Synthetic, disconnected read-only recap data exercises the real scope/export code.
      const leader={uid:'umqn54ujf',name:'검수 리더',role:'TL',status:'active'},member={uid:'fixture-member',name:'검수 팀원',role:'IC',status:'active'},foreign={uid:'fixture-foreign',name:'다른 팀 검수',role:'IC',status:'active'};
      values.users={admin:{uid:'admin',name:requested==='admin'?me.name:'검수 관리자',role:'AOP',status:'active'},[leader.uid]:leader,[member.uid]:member,[foreign.uid]:foreign};
      const grant={active:true,teamKey:'fuse',capabilities:{recap:query.get('denyExport')!=='1'}};
      values.tlWorkspaceGrants={[leader.uid]:grant};values.recapStudioAccess={viewers:{[leader.uid]:{active:true,scope:'team',teamKey:'fuse'}}};
      values.workspaceAccess={[leader.uid]:{teamName:'FUSE',leaderUid:'admin'},[member.uid]:{teamName:'FUSE',leaderUid:leader.uid},[foreign.uid]:{teamName:'YOUNG WAVE',leaderUid:'admin'}};W.data.access=values.workspaceAccess;
      values.tlWorkspaceMembers={fuse:{[leader.uid]:leader,[member.uid]:member}};values.tlWorkspaceSales={fuse:{}};values.sales={...state.sales};
      const roster=users=>Object.fromEntries(users.map(u=>[u.uid,{name:u.name,role:u.role,activeFrom:'2026-01-01'}]));
      values.recapStudioTeams={presence:{roster:{},weekly:{}},fuse:{roster:roster([leader,member]),weekly:{}},youngwave:{roster:roster([foreign]),weekly:{}}};
      prcPayDates('2026-10','2026-12').filter(pay=>pay<=today()).forEach((pay,index)=>{
        [leader,member,foreign].forEach((person,j)=>{
          const team=j===2?'youngwave':'fuse',info=prcWeekInfo(pay),count=(index+j)%4;
          const sale={uid:person.uid,name:person.name,date:info.sd,count,checked:true};values.sales[person.uid+'|'+info.sd]=sale;
          if(team==='fuse'){values.tlWorkspaceSales.fuse[person.uid]??={};values.tlWorkspaceSales.fuse[person.uid][info.sd]={count,checked:true};}
          values.recapStudioTeams[team].weekly[pay]??={};values.recapStudioTeams[team].weekly[pay][person.uid]={uid:person.uid,name:person.name,teamKey:team,payDate:pay,activityFrom:info.sd,weekEnding:info.ed,payType:'performance',netPayment:count*60000,rejectCLCount:0,rejectSWCount:0,resubmitCount:0,bondBalance:count*40000};
        });
      });
      if(query.get('pending')==='1')for(const team of ['fuse','youngwave'])for(const [pay,records] of Object.entries(values.recapStudioTeams[team].weekly)){
        if(pay.startsWith(latestRecapMonth())){delete records[member.uid];delete records[foreign.uid];}
      }
      state.users=requested==='admin'?values.users:{[leader.uid]:leader,[member.uid]:member};state.sales=requested==='admin'?values.sales:Object.fromEntries(Object.entries(values.sales).filter(([,s])=>s.uid!==foreign.uid));
      values.workspaceLearning={};if(query.get('feedbackState')!=='empty')for(const person of [leader,member,foreign]){
        const team=person.uid===foreign.uid?'YOUNG WAVE':'FUSE',kind=person.role==='TL'?'training':'field';values.workspaceLearning[person.uid]={};
        for(let day=0;day<35;day++){const date=C.add(today(),-day),stamp=Date.now()-day*86400000-7200000;
          const note={feeling:day===0?'상대방의 이야기를 끝까지 듣고 질문하니 대화가 더 편안해졌습니다. 동료와 함께한 경험을 다음 필드에 이어가고 싶습니다.':'오늘의 경험에서 나에게 필요한 한 가지 행동을 발견했습니다.',learning:day===0?'짧은 설명보다 상대가 궁금해하는 점을 먼저 확인하는 것이 중요했습니다. <img src=x onerror=alert(1)>':'팀원이 이해한 내용을 직접 말해보게 하면 보완할 지점을 더 정확히 알 수 있습니다.',action:'내일은 첫 대화에서 열린 질문 한 가지를 먼저 시도하고, 끝난 뒤 팀원과 함께 돌아보겠습니다.'};
          if(day!==2)Object.assign(note,{feedbackVersion:1,feedbackType:kind,authorUid:person.uid,authorName:person.name,authorRole:person.role,authorTeam:team,createdAt:stamp});
          values.workspaceLearning[person.uid]['journal-'+date]={status:'done',note:JSON.stringify(note),updatedAt:stamp+120000};
        }
      }
      state.recapStudioAccess={uid,...(requested==='admin'?{active:true,scope:'all'}:values.recapStudioAccess.viewers[uid])};
      state.recapStudioTeams=requested==='admin'?values.recapStudioTeams:{fuse:values.recapStudioTeams.fuse};state.recapStudioTeam=values.recapStudioTeams.fuse;state.recapStudioTeamKey='fuse';state.recapStudioCanonicalReady=true;
      if(window.PresenceTLWorkspaceAccess){window.PresenceTLWorkspaceAccess.get=(u,cfg)=>u?.uid===leader.uid&&cfg?.teamKey==='fuse'&&grant.active?{uid:leader.uid,...grant}:null;window.PresenceTLWorkspaceAccess.authorize=async input=>{if(actor()?.uid!==leader.uid||input.teamKey!=='fuse'||grant.capabilities[input.capability]!==true)throw Error('관리자가 이 기능을 허용하지 않았습니다.');return actor();};}
    }
    prcPendingRecapReadyUid=uid;
    window.__presenceWorkspaceBaseReady={users:true,sales:true,dossier:true};
    $('authGate')?.classList.add('hidden');$('app')?.classList.remove('hidden');document.body.classList.add('app-on');
    ['presenceEntryLobby','presenceGameLoader','presenceChristmasIntro'].forEach(id=>{const el=$(id);if(el){el.classList.remove('show','on');el.style.display='none';}});
    if(firstPreview){const badge=document.createElement('div');badge.textContent='LOCAL DESIGN QA · '+requested;badge.style.cssText='position:fixed;bottom:0;right:0;z-index:99999;background:#173f34;color:white;padding:4px 8px;font:10px sans-serif;pointer-events:none';document.body.appendChild(badge);setTimeout(previewFixture,1800);}
    W.currentSeason=()=> 'winter';W.gardenSnapshot=()=>({ready:true,error:false,version:1,season:'winter',total:312,participated:0});
    W.data.settings={season:'winter'};curTab='home';curGroup='home';
    W.render('home');goTab(previewTab||'home');
    if(typeof buildRail==='function')buildRail();
    if(query.get('renewalRoute')==='dailyfeedback')goTab('dailyfeedback');
    window.PresenceTreeSceneV2?.render();
  }
  function boot() {
    if(initialized)return;initialized=true;document.body.classList.add('presence-renewal');
    const style=document.createElement('style');style.id='presenceRenewalStyle';style.textContent=feedbackCSS+css.replaceAll('body.rn-home-active #treeSecHome','body.rn-home-active #app #workspaceHomeGarden #treeSecHome')+`
    body[data-rn-local=true] #authGate,body[data-rn-local=true] #presenceEntryLobby,body[data-rn-local=true] #presenceGameLoader{display:none!important}body[data-rn-local=true] #app{display:block!important;visibility:visible!important}
    body[data-rn-local=true] :is(#fxCanvas,#presenceWinterCanvas){display:none!important}
    body.rn-home-active #app #m-home>.wrap{display:grid!important;gap:16px!important}
    body.rn-home-active #app #workspaceHome{margin:0!important;padding:0!important}
    body.rn-home-active #workspaceHome>#rnTasks{grid-column:1!important;grid-row:2!important}
    body.rn-home-active #workspaceHome>#rnPerformance{grid-column:1!important;grid-row:3!important}
    body.rn-home-active #workspaceHome>#rnNews{grid-column:2!important;grid-row:3!important}
    body.rn-home-active #workspaceHome>#rnValues{grid-column:1/-1!important;grid-row:4!important}
    body.rn-home-active #app #workspaceHomeGarden #treeSecHome .tree-wrap{display:block!important;background:transparent!important;border:0!important;box-shadow:none!important}
    body.rn-home-active #app #workspaceHomeGarden #treeSecHome .tree-stage{min-height:0!important;height:auto!important;max-height:none!important;aspect-ratio:2.85!important}
    body.rn-home-active #app #workspaceHomeGarden #treeSecHome .tree-side{display:none!important}
    body.presence-renewal.rn-home-active #app #workspaceHomeGarden #treeSecHome .tree-wrap{display:block!important;grid-template-columns:1fr!important;border:0!important;background:transparent!important;box-shadow:none!important}
    body.presence-renewal.rn-home-active #app #workspaceHomeGarden #treeSecHome .tree-stage{width:100%!important;height:auto!important;min-height:0!important;max-height:none!important;aspect-ratio:2.85!important}
    body.presence-renewal.rn-home-active #app #workspaceHomeGarden #treeSecHome .tree-side{display:none!important}
    body.presence-renewal.rn-home-active #app #workspaceHomeGarden #pwHomeGardenToggle{padding:20px 20px 14px!important;font-size:21px!important;pointer-events:none}
    body.presence-renewal.rn-home-active #app #workspaceHomeGarden #treeSecHome{height:auto!important;min-height:0!important}
    body.presence-renewal #app #rail button.mtab{font-size:16px!important;background:transparent!important;border:0!important;border-radius:10px!important;min-height:48px!important;color:#20352e!important;padding:12px 16px!important}
    body.presence-renewal #app #rail button.mtab.active{background:#174b37!important;color:white!important;box-shadow:inset 5px 0 #be2937!important}
    body.presence-renewal #app #rail:before{display:block!important}
    body.presence-renewal #app header.top .logo img,body.presence-renewal #app header.top .logo .tag{display:none!important}
    body.presence-renewal #app header.top .logo .nm{font-family:Georgia,serif!important;font-size:30px!important;letter-spacing:-1.5px!important;color:#124c38!important}
    body.presence-renewal.rn-home-active #fxCanvas{display:none!important}
    body.presence-renewal.rn-home-active #presenceWinterCanvas{display:none!important}
    body.presence-renewal #app #rail{height:calc(100dvh - 68px)!important;max-height:calc(100dvh - 68px)!important;box-sizing:border-box!important;top:68px!important;bottom:0!important}
    body.presence-renewal.rn-home-active #app #workspaceHomeGarden #treeSecHome .tree-stage{height:148px!important;aspect-ratio:auto!important}
    body.presence-renewal.rn-home-active #app #workspaceHomeGarden #pwHomeGardenToggle{min-height:48px!important;padding:16px 18px 12px!important;font-size:20px!important}
    body.presence-renewal.rn-home-active #app #workspaceHomeGreeting{min-height:0!important;padding-bottom:8px!important}
    body.presence-renewal #app #rnValues>strong{font-family:Georgia,serif!important;font-weight:600!important}
    body.presence-renewal #app header.top .logo .nm{display:block!important}body.presence-renewal #app header.top .logo .dot{display:none!important}
    body.presence-renewal #app header.top .logo .logo-chip{display:none!important}
    @media(max-width:979px){body.presence-renewal.rn-home-active #app #rnGardenMore{min-height:44px!important}}
    body.presence-renewal.rn-home-active #app #workspaceHomeGarden #treeSecHome .tree-v2-atmosphere{opacity:1!important}
    body.presence-renewal #app #rnValues .rn-footer-holly{aspect-ratio:66/65}body.presence-renewal #app #rnValues .rn-footer-holly img{width:2327.27%!important;left:-2166.67%;top:-1384.62%}
    @media(max-width:650px){body.presence-renewal #app header.top .logo .nm{font-size:25px!important}body.presence-renewal #app header.top .logo{width:auto!important;max-width:none!important}body.rn-home-active #app #m-home>.wrap{padding-top:16px!important}body.rn-home-active #app #workspaceHomeGreeting{margin-bottom:0!important}}
    .rn-site-search{display:flex;flex-direction:column;gap:10px;font-size:16px}.rn-site-search input{border:1px solid #cfbfa6;background:white;border-radius:9px;padding:12px;color:#20352e;font:16px/1.5 Pretendard,sans-serif;width:100%;box-sizing:border-box}.rn-site-results article{display:flex;gap:16px;justify-content:space-between;align-items:center;padding:16px 0;border-bottom:1px solid #e5dacc}.rn-site-results strong{font-size:16px}.rn-site-results p{font-size:13px;color:#6c756b;margin:6px 0}.rn-site-results a{display:flex;align-items:center;justify-content:center;min-width:64px;min-height:44px;border:1px solid #d4c7b3;border-radius:8px;color:#244d3b;text-decoration:none;font-size:14px}
    body.rn-home-active #app #workspaceHomeGarden{display:flex!important;flex-direction:column!important}
    body.rn-home-active #app #workspaceHomeGarden #rnGardenMore{order:4;margin:2px 20px 10px!important;align-self:flex-start}
    body.rn-home-active #app #workspaceHomeGarden #treeSecHome{order:1}
    #rnGardenSummary{order:2;padding:0 20px 8px;color:#244d3b}#rnGardenSummary p{font-size:13px;margin:0 0 8px}#rnGardenSummary strong{font-size:23px;margin-left:6px;color:#16513b}.rn-garden-progress{display:flex;gap:14px;align-items:center}.rn-garden-progress>span{display:block;flex:1;height:9px;background:#d7e0cb;border-radius:20px;overflow:hidden}.rn-garden-progress i{display:block;height:100%;background:#175039;border-radius:20px;position:relative}.rn-garden-progress i:after{content:'';width:9px;height:9px;background:#b82132;position:absolute;right:0;top:0;border-radius:50%;box-shadow:inset 0 0 0 3px #b82132}.rn-garden-progress b{font-size:14px}
    @media(max-width:650px){body.rn-home-active #workspaceHome>#rnTasks{grid-column:1!important;grid-row:2!important}body.rn-home-active #workspaceHome>#rnPerformance{grid-column:1!important;grid-row:4!important}body.rn-home-active #workspaceHome>#rnNews{grid-column:1!important;grid-row:5!important}body.rn-home-active #workspaceHome>#rnValues{grid-column:1!important;grid-row:6!important}body.rn-home-active #app #workspaceHomeGarden #treeSecHome .tree-stage{aspect-ratio:2.5!important}}
    /* Keep native global label/icon rules from moving compact controls. */
    body.presence-renewal #app #rnPerformance .rn-week-controls>label.rn-calendar{display:grid!important;place-items:center!important;box-sizing:border-box!important;width:44px!important;height:44px!important;min-width:44px!important;min-height:44px!important;margin:0!important;padding:0!important;line-height:1!important;flex:0 0 44px!important;border-radius:10px!important;background:#fffdfa!important}
    body.presence-renewal #app #rnPerformance .rn-calendar>svg{display:block!important;position:static!important;width:23px!important;height:23px!important;margin:0!important;transform:none!important}
    body.presence-renewal #app #rnPerformance .rn-calendar>input{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;padding:0!important;margin:0!important;opacity:0!important;box-sizing:border-box!important}
    body.presence-renewal #app .rn-icon-button{display:inline-flex!important;align-items:center!important;justify-content:center!important;box-sizing:border-box!important;width:44px!important;height:44px!important;padding:0!important;line-height:1!important;flex:0 0 44px!important}
    body.presence-renewal #app .rn-card :is(h2,button,dt)>svg{display:block!important;position:static!important;flex-shrink:0!important;margin:0!important;align-self:center!important}
    body.presence-renewal #app .rn-tasks button{box-sizing:border-box!important;box-shadow:0 1px 1px #6b533009!important;border-color:#e4d5c4!important}
    body.presence-renewal #app #rnTasks{container-type:inline-size;container-name:rn-tasks-card}
    body.presence-renewal #app .rn-tasks button>span:not(.rn-arrow){white-space:nowrap!important;word-break:keep-all!important;overflow-wrap:normal!important}
    body.presence-renewal #app .rn-card h2{word-break:keep-all!important;overflow-wrap:normal!important}
    body.presence-renewal #app .rn-tasks button{word-break:keep-all!important;overflow-wrap:normal!important}
    @container rn-tasks-card (max-width:560px){body.presence-renewal #app .rn-tasks{grid-template-columns:minmax(0,1fr)!important}body.presence-renewal #app .rn-tasks button{font-size:16px!important;min-height:52px!important}}
    @media(max-width:1150px){body.presence-renewal #app .rn-tasks{grid-template-columns:minmax(0,1fr)!important}body.presence-renewal #app .rn-tasks button{font-size:16px!important;min-height:52px!important}}
    body.presence-renewal #app .rn-tasks .rn-primary{background:linear-gradient(135deg,#c52636,#a7192c)!important;box-shadow:0 3px 8px #9e192319,inset 0 1px 0 #ffffff25!important}
    body.presence-renewal #app .rn-tasks .rn-primary>.rn-arrow{display:grid!important;place-items:center!important;width:24px!important;height:24px!important;flex:0 0 24px!important;background:#fff7eb!important;color:#b82132!important;border-radius:50%!important;font-size:23px!important}
    body.presence-renewal #app #rail:before{display:block!important;flex:0 0 auto!important}
    body.presence-renewal #app #rail .rn-sidebar-tree{order:20!important;flex:1 1 auto!important;display:flex!important;align-items:center!important;justify-content:center!important;width:154px!important;min-height:110px!important;max-height:300px!important;aspect-ratio:auto!important;margin:8px auto!important;overflow:visible!important;background:none!important}
    @media(min-width:980px){
      body.presence-renewal #app #rail:has(> [data-group=recruiting]) .rn-sidebar-tree{
        margin-top:clamp(8px,calc(10vh - 56px),36px)!important;
        min-height:clamp(56px,calc(100vh - 555px),110px)!important
      }
    }
    body.presence-renewal #app #rail .rn-sidebar-tree>img{display:block!important;position:static!important;inset:auto!important;width:100%!important;height:100%!important;max-height:270px!important;object-fit:contain!important;max-width:100%!important;filter:drop-shadow(0 7px 7px #72572d12)}
    body.presence-renewal #app #rail>button[data-group=admin]{order:99!important;margin-top:auto!important;display:flex!important;align-items:center!important;gap:14px!important;min-height:56px!important;flex:0 0 56px!important;padding:12px 16px!important;border-top:1px solid #dfcfbd!important;border-radius:0!important}
    body.presence-renewal #app #rail>button[data-group=admin] .em{display:flex!important;align-items:center!important;justify-content:center!important;margin:0!important}
    body.presence-renewal #app .rn-art-holly{overflow:visible!important;aspect-ratio:66/55!important}
    body.presence-renewal #app .rn-art-holly>svg{display:block!important;position:static!important;width:100%!important;height:100%!important;margin:0!important}
    body.presence-renewal #app .rn-header-garland{mix-blend-mode:normal;aspect-ratio:3/1!important;overflow:visible!important}
    body.presence-renewal #app .rn-header-garland>img{position:static!important;inset:auto!important;width:100%!important;height:100%!important;max-width:100%!important;object-fit:contain!important}
    body.presence-renewal #app #rnValues{padding-right:76px!important;gap:16px!important}
    body.presence-renewal #app #rnValues .rn-footer-holly{right:15px!important;width:39px!important;aspect-ratio:66/55!important}
    body.presence-renewal #app #rnValues>strong{font-family:Georgia,serif!important;white-space:nowrap!important}
    body.presence-renewal #app .rn-download{display:flex!important;flex-wrap:wrap!important;align-items:center!important;justify-content:space-between!important;gap:14px!important;border-top:1px solid #e5dacc!important;margin-top:18px!important;padding-top:18px!important}
    body.presence-renewal #app .rn-download strong{font-size:16px!important;line-height:1.5!important;overflow-wrap:anywhere!important}
    body.presence-renewal #app .rn-download p{font-size:14px!important;line-height:1.6!important;margin:5px 0!important;color:#637268!important}
    body.presence-renewal #app .rn-export-button{display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:8px!important;background:#174b37!important;color:#fff!important;min-height:48px!important;padding:11px 18px!important;flex-shrink:0!important}
    body.presence-renewal #app .rn-export-button svg{width:20px!important;height:20px!important;color:inherit!important}
    body.presence-renewal #app .rn-download-status{width:100%!important;min-width:0!important}
    body.presence-renewal #app .rn-download-status:empty{display:none!important}
    body.presence-renewal #app .rn-download-actions{display:flex!important;flex-wrap:wrap!important;gap:10px!important;margin:14px 0!important}
    body.presence-renewal #app .rn-download-actions>a{display:inline-flex!important;align-items:center!important;justify-content:center!important;min-height:48px!important;padding:9px 15px!important;box-sizing:border-box!important;border-radius:9px!important;text-decoration:none!important;font-size:16px!important}
    body.presence-renewal #app .rn-download small{display:block!important;font-size:12px!important;color:#637268!important;line-height:1.6!important}
    body.presence-renewal #app .rn-download-error{color:#a61d2e!important}
    #rnTasks .rn-recap-row{display:grid;grid-column:1/-1;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:center;gap:16px;min-width:0}
    body.presence-renewal #app #rnTasks .rn-tasks button[data-value="recap-download"]{width:100%!important;min-height:54px!important;padding:8px 12px!important;background:#e9f4ed!important;border:1px solid #bfd9cb!important;border-radius:8px!important;color:#174b37!important;font-weight:750!important}
    #rnRecapPending{min-width:0;line-height:1.4;letter-spacing:-.025em;text-align:left;color:#20392e;padding:3px 0;font-size:14px}
    #rnRecapPending .rn-pending-head,#rnRecapPending li{display:flex;align-items:center;flex-wrap:wrap;gap:2px 8px}
    #rnRecapPending .rn-pending-head{font-size:13px;font-weight:700;word-break:keep-all}
    #rnRecapPending .rn-pending-head b{line-height:1.55;font-weight:750;border-radius:6px;font-size:12px;padding:0 6px;background:#e6f2e9;color:#24593c}
    #rnRecapPending .rn-pending-head b.rn-open{color:#a42535;background:#fbe7e7}
    #rnRecapPending ul{display:flex;flex-wrap:wrap;list-style:none;margin:4px 0 0;padding:0;gap:3px 14px}
    #rnRecapPending li{padding:0;margin:0;gap:1px 5px;max-width:100%}
    #rnRecapPending strong{font-size:14px;font-weight:700;word-break:keep-all;overflow-wrap:anywhere}
    #rnRecapPending li span,#rnRecapPending .rn-pending-hint{color:#52675a;font-size:12px;word-break:keep-all}
    @container rn-tasks-card (max-width:420px){
      #rnTasks .rn-recap-row{grid-template-columns:minmax(0, .93fr) minmax(0, 1.07fr);gap:10px}
      body.presence-renewal #app #rnTasks .rn-tasks button[data-value="recap-download"]{justify-content:center!important;padding:8px 4px!important;gap:5px!important;font-size:14px!important}
      #rnRecapPending .rn-pending-head{gap:2px 4px;font-size:12px}
    }
    @container rn-tasks-card (max-width:310px){
      body.presence-renewal #app #rnTasks .rn-tasks button[data-value="recap-download"]{flex-direction:column!important;font-size:13px!important}
      #rnRecapPending .rn-pending-head b{padding:0 4px}
    }
    body.presence-renewal #app #rnTasks .rn-tasks button[data-value="recap-download"]:focus-visible{outline:3px solid #205cc5!important;outline-offset:2px!important}
    @media(max-height:800px) and (min-width:980px){body.presence-renewal #app #rail .rn-sidebar-tree{max-height:200px!important}body.presence-renewal #app #rail{gap:4px!important;padding-top:16px!important}body.presence-renewal #app #rail button.mtab{min-height:44px!important;padding-top:10px!important;padding-bottom:10px!important}}
    @media(max-width:1150px){body.presence-renewal #app #rnValues{gap:12px!important}body.presence-renewal #app #rnValues>strong{width:100%!important}}
    @media(max-width:650px){body.presence-renewal #app #rnValues{padding-right:18px!important;gap:6px!important}body.presence-renewal #app #rnValues>strong{font-size:19px!important;padding-right:28px!important}body.presence-renewal #app #rnValues .rn-footer-holly{top:15px!important;right:14px!important;transform:none!important;width:28px!important}body.presence-renewal #app .rn-download .rn-export-button{width:100%!important}body.presence-renewal #app .rn-download-actions>:is(button,a){flex:1!important;min-height:48px!important;font-size:15px!important}}
    @media(max-width:650px){body.presence-renewal #app header.top .bar{gap:4px!important;padding-left:8px!important;padding-right:8px!important}body.presence-renewal #app header.top .logo{display:flex!important;width:auto!important;min-width:96px!important;max-width:none!important;flex:0 0 auto!important;margin-right:auto!important;padding:0!important}body.presence-renewal #app header.top .logo>span:not(.logo-chip){display:block!important;width:auto!important;max-width:none!important;overflow:visible!important}body.presence-renewal #app header.top .logo .nm{font-size:22px!important;line-height:1!important;letter-spacing:-1.1px!important;white-space:nowrap!important}body.presence-renewal #app header.top .logo .tag{display:none!important}body.presence-renewal #app header.top :is(#tlHomeEntryBtn,#admToggle,#moreBtn,#bellBtn,.me-pill){width:44px!important;min-width:44px!important;max-width:44px!important;height:44px!important;box-sizing:border-box!important;padding:0!important;flex:0 0 44px!important}body.presence-renewal #app #workspaceHomeGreeting{margin:0!important;min-height:0!important;padding:0!important}body.presence-renewal #app #workspaceHomeGreeting .rn-season-label{margin-bottom:12px!important}body.presence-renewal #app #workspaceHomeGreeting>time{margin-top:10px!important}body.presence-renewal #app .rn-header-garland{width:118px!important;right:0!important;top:-5px!important}body.presence-renewal #app #m-home>.wrap{gap:14px!important}body.presence-renewal #app #botbar button{white-space:nowrap!important;word-break:keep-all!important;overflow-wrap:normal!important}}
    `;style.textContent+=refinementCSS;document.head.appendChild(style);
    for(const name of ['tlmanager','networkalbum','activityalbum','codbasic','sitesbasic','dailyfeedback']){if($('m-'+name))continue;const panel=document.createElement('div');panel.id='m-'+name;panel.className='mpanel';panel.innerHTML='<div class="wrap"><div id="rn'+(name==='tlmanager'?'Manager':name==='dailyfeedback'?'Feedback':name)+'" class="pw-page pw-private-root"></div></div>';document.querySelector('#app main').appendChild(panel);}
    navigateConfig();
    const nativeRender=W.render;W.render=function(){const result=nativeRender.apply(this,arguments);queue();return result;};
    const nativeNav=W.nav;W.nav=function(){const result=nativeNav.apply(this,arguments);navigateConfig();return result;};
    const nativeGo=window.goTab;window.goTab=function(tab){const previous=curTab,result=nativeGo.apply(this,arguments);queue();if(previous!==curTab)requestAnimationFrame(()=>window.scrollTo({top:0,behavior:'instant'}));return result;};window.goTab.__presenceOriginal=nativeGo;
    const nativeSelect=window.selectGroup;window.selectGroup=function(key){if(key==='profit'){curGroup='profit';goTab('profithub');return;}return nativeSelect.apply(this,arguments);};
    const observer=new MutationObserver(records=>{if(records.some(r=>r.target.id==='workspaceHome'&&!$('workspaceHome')?.dataset.renewal||r.target.id==='workspaceHome'&&![...r.addedNodes].some(n=>n.id==='rnTasks')||r.target.id==='workspaceHomeGreeting'&&!r.target.querySelector('.rn-greeting-copy')||r.target.id==='workspacePeople'&&!r.target.querySelector('.rn-people-overview')||r.target.id==='workspaceLearning'&&!r.target.querySelector('#rnGrowthTools')))queue();});
    ['workspaceHome','workspaceHomeGreeting','workspacePeople','workspaceLearning'].forEach(id=>{if($(id))observer.observe($(id),{childList:true});});
    const railObserver=new MutationObserver(decorateRail);if($('rail'))railObserver.observe($('rail'),{childList:true});
    const adminObserver=new MutationObserver(decorateFeedbackEntry);if($('adminHomeMount'))adminObserver.observe($('adminHomeMount'),{childList:true});
    document.addEventListener('click',handleClick);
    document.addEventListener('submit',e=>{const f=e.target.closest('[data-rn-form]');if(f){e.preventDefault();saveForm(f);}});
    document.addEventListener('change',e=>{const t=e.target;if(t.id==='rnHomeDate'&&C.validDate(t.value)&&t.value<=today()){homeDate=t.value;drawHome();}if(t.id==='rnAnalyticsDate'&&C.validDate(t.value)&&t.value<=today()){analyticsDate=t.value;drawAnalytics();}if(t.id==='rnManagerDate'&&C.validDate(t.value)&&t.value<=today()){const kind={weekly:'week',monthly:'month',quarterly:'quarter',yearly:'year'}[managerKind];if(!managerPeriodAvailable(period(kind,t.value))){toast('조회 가능한 기간을 선택해 주세요.');t.value=managerDates().start;return;}managerDate=t.value;drawManager();}});
    document.addEventListener('input',e=>{if(e.target.id==='rnSiteQuery')markup($('rnSiteResults'),siteResults(e.target.value));});
    document.addEventListener('input',e=>{if(e.target.id==='rnFeedbackQuery'&&feedbackAllowed()){feedback.query=e.target.value;feedback.limit=30;paintFeedback();}});
    document.addEventListener('change',e=>{if(!feedbackAllowed()||curTab!=='dailyfeedback')return;const t=e.target;if(t.id==='rnFeedbackRange'){if(!['1','7','30','all','custom'].includes(t.value))return;feedback.range=t.value;if(t.value==='custom'&&!feedback.from){feedback.from=C.add(today(),-6);feedback.to=today();}}else if(t.id==='rnFeedbackTeam')feedback.team=t.value;else if(t.id==='rnFeedbackKind')feedback.kind=t.value;else if(t.id==='rnFeedbackFrom'||t.id==='rnFeedbackTo'){if(t.value&&(!C.validDate(t.value)||t.value>today())){toast('오늘까지의 날짜를 선택해 주세요.');paintFeedback();return;}feedback[t.id==='rnFeedbackFrom'?'from':'to']=t.value;}else return;feedback.limit=30;paintFeedback();});
    document.addEventListener('toggle',e=>{const el=e.target;if(el.id==='rnFeedbackFilterDetails'&&feedbackAllowed()){feedback.filtersOpen=el.open;return;}if(!el.matches?.('.rn-feedback-item')||!feedbackAllowed())return;if(el.open)feedback.open.add(el.dataset.feedbackId);else feedback.open.delete(el.dataset.feedbackId);const label=el.querySelector('.rn-feedback-expand');if(label?.firstChild)label.firstChild.nodeValue=el.open?'피드백 접기 ':'피드백 읽기 ';},true);
    document.addEventListener('change',e=>{if(e.target.matches('[data-ers-change]'))requestAnimationFrame(paintManagerDownload);});
    document.addEventListener('click',e=>{if(e.target.closest('[data-ers-action="scope-card"]'))requestAnimationFrame(paintManagerDownload);});
    window.addEventListener('presence:team-records',queue);
    window.addEventListener('presence:seasonchange',queue);window.addEventListener('presence:firebase-ready',queue);window.addEventListener('popstate',queue);
    previewFixture();if(actor())buildRail();queue();
  }
  window.PresenceRenewal=Object.freeze({version,refresh:queue,period,managerAllowed});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();

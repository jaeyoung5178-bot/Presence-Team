/* Presence approved Christmas workspace, 2026-12-05.
 * The existing database, authorization, recap engines and garden remain owners.
 * The approved artwork is displayed through CSS viewports, never regenerated.
 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const E = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const W = window.PresenceWorkspace, C = window.PresenceWorkspaceCore;
  if (!W || !C) return;
  const version = '20261205.1';
  const art = 'assets/presence-approved-christmas-20261205.png';
  let homeDate = '', analyticsKind = 'week', analyticsDate = '', managerKind = 'weekly', managerDate = '', session = '', queued = false, initialized = false;
  let localPreview = false, dialogReturn = null, moreOpen = false, drawSequence = 0;
  const actor = () => typeof me === 'undefined' ? null : me;
  const role = () => window.__previewRole || actor()?.role || 'IC';
  const trainer = () => ['TL','AOP','OP','O'].includes(role());
  const managerAllowed = () => !!actor() && actor().status === 'active' && !window.__previewRole && typeof isTlHomeUser === 'function' && isTlHomeUser(actor());
  const today = () => C.dateKey();
  const visible = tab => typeof tabVisible === 'function' && tabVisible(tab);
  const format = (value, digits = 0) => value == null ? '—' : Number(value).toLocaleString('ko-KR', {maximumFractionDigits:digits});
  const short = value => value.slice(5).replace('-', '.');
  const iconPaths = {box:'M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10',site:'M21 21l-5-5M18 10a7 7 0 1 0-14 0 7 7 0 0 0 14 0',result:'M5 20V11M12 20V4M19 20V8',note:'M5 3h14v18H5zM8 8h8M8 12h8M8 16h4',book:'M12 5C9 3 5 3 2 4v15c4-1 7-1 10 1 3-2 6-2 10-1V4c-3-1-7-1-10 1v15',calendar:'M5 5h14v16H5zM8 2v6M16 2v6M5 10h14',check:'M20 11v1a8 8 0 1 1-5-7M8 11l4 4 9-10',people:'M16 21v-3a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v3M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8M17 4a4 4 0 0 1 0 7M22 21v-3a4 4 0 0 0-3-4',news:'M3 8v8h5l10 4V4L8 8zM8 16l2 6'};
  const icon = key => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+(iconPaths[key]||iconPaths.note)+'"/></svg>';
  const button = (label, action, value = '', cls = '') => '<button type="button" class="'+cls+'" data-rn="'+action+'" data-value="'+E(value)+'"'+(cls.includes('rn-inactive')?' disabled aria-disabled="true"':'')+(label==='‹'?' aria-label="이전 기간"':label==='›'?' aria-label="다음 기간"':'')+'>'+label+'</button>';
  const sprite = (name, cls = '') => '<span class="rn-art rn-art-'+name+' '+cls+'" aria-hidden="true"><img src="'+art+'" alt="" draggable="false"></span>';
  const message = text => '<p class="rn-empty">'+E(text)+'</p>';
  function markup(el, html) { if (el && el.innerHTML !== html) el.innerHTML = html; }
  function go(tab) { if (visible(tab)) goTab(tab); else toast('현재 계정의 열람 권한을 확인해 주세요.'); }
  function stats(range) { return C.aggregate(state.sales || {}, [actor().name], range.start, range.cutoff, typeof saleEntryCountsAsWork === 'function' ? saleEntryCountsAsWork : undefined); }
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
  function taskItems() {
    return [
      [trainer()?'신입 트레이닝 계획하기':role()==='LR'?'신입 물품 함께 챙겨주기':'물품 체크리스트',trainer()?'plan':'supplies','box'],
      ['사이트 찾기','sites','site'], ['오늘의 결과등록','sale','result'],
      [trainer()?'한줄 트레이닝 후기':'한줄 필드후기','journal','note'],
      [trainer()?'트레이닝 연구':role()==='LR'?'COD 연구하기':'COD 기초 배우기',trainer()||role()==='LR'?'research':'learnhub','book'],
      ['주간리캡 작성하기','recaplab','calendar']
    ];
  }
  function tasksHTML() {
    return '<section id="rnTasks" class="rn-card"><h2>'+icon('check')+'오늘 내가 해야 할 일</h2>'+sprite('holly','rn-card-holly')+'<nav class="rn-tasks" aria-label="역할별 오늘 할 일">'+taskItems().map(([label,key,shape])=>button(icon(shape)+'<span>'+E(label)+'</span><span class="rn-arrow" aria-hidden="true">›</span>','task',key,key==='recaplab'?'rn-primary':'')).join('')+'</nav></section>';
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
    return '<section id="rnPerformance" class="rn-card"><header class="rn-card-head"><h2>'+icon('result')+'이번 주 나의 성과</h2><span class="rn-live">● '+(ready?'실시간':'연결 중')+'</span>'+button('더보기 ↗','analytics','','rn-link')+'</header>'+weekControls(homeDate)+(ready?metricsHTML(stats(r))+chartHTML(r):message('성과 기록을 불러오고 있어요.'))+'</section>';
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
    if(garden&&!garden.querySelector('#rnGardenMore')) garden.insertAdjacentHTML('beforeend',button('정원 크게 보기 ↗','task','garden','rn-garden-more').replace('<button ','<button id="rnGardenMore" '));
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
  function openTask(key) {
    if(['supplies','journal','plan','research'].includes(key)&&W.data.learning[actor()?.uid]===undefined){dialog('기록을 연결하고 있어요',message('기존 기록을 확인한 뒤 작성할 수 있습니다. 잠시 후 다시 열어 주세요.')+button('다시 확인','task',key,'rn-primary'));return;}
    const date=today(),id=key+'-'+date,old=readNote(id);
    if(key==='supplies'){
      const names=['조끼','태블릿','ID카드','웰컴팩','후원자 굿즈','콜백싯'];
      dialog(role()==='LR'?'신입 물품 함께 챙겨주기':'물품 체크리스트','<form data-rn-form="supplies"><p class="rn-hint">'+date.replaceAll('-','.')+' · 오늘 준비한 물품을 확인해 주세요.</p>'+(role()==='LR'?'<label>함께 준비한 신입 이름<input name="member" maxlength="60" value="'+E(old.member||'')+'" required></label>':'')+'<div class="rn-checklist">'+names.map((name,i)=>'<label><input type="checkbox" name="item" value="'+i+'" '+(old.items?.includes(String(i))?'checked':'')+'>'+name+'</label>').join('')+'</div>'+formFooter()+'</form>');
    } else if(key==='journal') dialog(trainer()?'한줄 트레이닝 후기':'한줄 필드후기','<form data-rn-form="journal">'+fieldsHTML([['feeling','오늘 소감'],['learning','새롭게 배운 것'],['action','내일 개선하고 싶은 한 가지 액션']],old)+formFooter()+'</form>');
    else if(key==='plan') {
      const members=Object.values(state.users||{}).filter(u=>u.status==='active'&&u.uid!==actor().uid&&(isFounder(actor())||W.canCoach(u.uid)));
      dialog('신입 트레이닝 계획하기',members.length?'<form data-rn-form="plan"><label>트레이닝 대상<select name="member" required>'+members.map(u=>'<option value="'+E(u.uid)+'" '+(old.member===u.uid?'selected':'')+'>'+E(u.name)+'</option>').join('')+'</select></label><fieldset><legend>어떤 부분의 보완이 필요한가요?</legend><div class="rn-plan-options">'+['넘버','스킬','태도'].map((s,i)=>'<label><input name="focus" type="radio" value="'+s+'" '+((old.focus||'스킬')===s?'checked':'')+' required>'+s+'</label>').join('')+'</div></fieldset><label>오늘의 트레이닝 목표<textarea name="goal" maxlength="1000" required>'+E(old.goal||'')+'</textarea></label>'+formFooter()+'</form>':message('연결된 트레이닝 대상이 없습니다. 지정된 팀원 연결을 관리자에게 확인해 주세요.'));
    } else if(key==='research') dialog(trainer()?'트레이닝 연구':'COD 연구하기','<form data-rn-form="research">'+fieldsHTML(trainer()?[['topic','팀원들에게 필요한 토픽 주제는?'],['cod','COD 중 연구할 한 분야는?']]:[['cod','오늘 연구할 COD 분야'],['topic','현장에서 적용해 볼 방법']],old)+formFooter()+'</form>');
    else if(key==='sites'&&!visible('sites')) go('sitesbasic');
    else go(key);
  }
  async function saveForm(form) {
    const b=form.querySelector('[type=submit]'),status=form.querySelector('.rn-save-status'),key=form.dataset.rnForm; if(b.disabled)return;
    const fd=new FormData(form),data=Object.fromEntries(fd.entries()); if(key==='supplies')data.items=fd.getAll('item');
    if(key==='plan'&&!Object.values(state.users||{}).some(u=>u.uid===data.member&&(isFounder(actor())||W.canCoach(u.uid)))){status.textContent='트레이닝 대상의 연결 권한을 다시 확인해 주세요.';return;}
    b.disabled=true;status.textContent='저장 중…';
    try{await saveNote(key+'-'+today(),data,key!=='supplies'||data.items.length===6);status.textContent='저장했습니다.';form.dataset.saved='true';b.textContent='저장 완료';setTimeout(()=>{if(b.isConnected){b.disabled=false;b.textContent='저장하기';}},900);}catch(e){status.textContent=e.message||'저장하지 못했습니다. 다시 시도해 주세요.';b.disabled=false;}
  }
  function drawAnalytics() {
    const range=period(analyticsKind,analyticsDate),s=stats(range),prev=stats({start:range.previousStart,cutoff:range.previousCutoff});
    const tabs=Object.entries({day:'일간',week:'주간',month:'월간',quarter:'분기별',year:'연간'}).map(([key,label])=>button(label,'analytics-period',key,analyticsKind===key?'rn-selected':'')).join('');
    const end=range.end<today()?range.end:today(),rows=Object.values(state.sales||{}).filter(e=>e?.name===actor().name&&e.date>=range.start&&e.date<=end).sort((a,b)=>b.date.localeCompare(a.date));
    dialog('나의 성과 자세히 보기','<div class="rn-period-tabs" role="group" aria-label="성과 집계 단위">'+tabs+'</div><div class="rn-period-nav">'+button('‹','analytics-shift','-1','rn-icon-button')+'<strong>'+rangeLabel(range)+'</strong>'+button('›','analytics-shift','1','rn-icon-button')+'<label class="rn-date-label">날짜 선택<input type="date" id="rnAnalyticsDate" value="'+(analyticsDate||today())+'" max="'+today()+'"></label></div>'+metricsHTML(s)+'<p class="rn-hint">직전 기간 '+(range.isCurrent?'같은 일수':'전체')+' 대비 결과 '+(s.sales-prev.sales>0?'+':'')+format(s.sales-prev.sales)+'건 · 미입력·NA·랠리는 필드 일수에서 제외합니다.</p>'+(analyticsKind==='week'?chartHTML(range):'')+'<div class="rn-table-scroll"><table><caption>입력된 일별 기록</caption><thead><tr><th>날짜</th><th>결과</th><th>상태</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+E(r.date)+'</td><td>'+format(r.count||0)+'건</td><td>'+E(r.na?'NA':r.rally?'랠리':r.cleared?'취소':'기록됨')+'</td></tr>').join('')+'</tbody></table></div>'+(!rows.length?message('선택한 기간의 기록이 없습니다.'):'')+'<div class="rn-actions">'+button('Profit에서 리캡 작성','task','recaplab','rn-primary')+'</div>');
  }
  function peopleHTML() {
    const cards=[['팀트리','팀의 연결과 역할을 한눈에 확인해요.','teamtree','people'],['팀원 프로필·연락처','동료를 알고, 필요한 대화를 이어가요.','contacts','people'],['네트워킹 사진','새로운 만남과 배움을 모아봐요.','networkalbum','site'],['팀활동 사진','함께한 순간을 사진으로 남겨요.','activityalbum','calendar']];
    return '<header class="rn-page-heading"><span>PEOPLE</span><h1>함께하는 사람들</h1><p>우리 팀의 연결과 함께 쌓은 순간들.</p></header><div class="rn-hub-grid">'+cards.map(([title,desc,key,shape])=>'<section class="rn-card"><h2>'+icon(shape)+E(title)+'</h2><p>'+E(desc)+'</p>'+button('열기 ↗','task',key,'rn-link')+'</section>').join('')+'</div>';
  }
  function albumHTML(key) {
    const items=Array.isArray(state[key])?state[key]:[];
    return '<header class="rn-page-heading"><span>PEOPLE / ALBUM</span><h1>'+(key==='net'?'네트워킹 사진':'팀활동 사진')+'</h1><p>우리 팀이 함께 쌓아가는 기록입니다.</p>'+button('사진 올리기','upload',key,'rn-primary')+'</header><div class="rn-album-grid">'+items.map((item,i)=>{const src=(item.imgs||[])[0]||item.img;return '<article class="rn-card">'+(safeImage(src)?'<img src="'+E(src)+'" alt="'+E(item.title||'팀 사진')+'" loading="lazy">':'')+'<h2>'+E(item.title||'함께한 순간')+'</h2><p>'+E(item.by||'')+'</p>'+button('사진 보기','photo',key+':'+i,'rn-link')+'</article>';}).join('')+'</div>'+(!items.length?message('아직 등록된 사진이 없습니다. 첫 순간을 남겨보세요.'):'');
  }
  function safeImage(src) { return /^(https:\/\/|data:image\/(png|jpeg|webp|gif);base64,|assets\/)/i.test(src||''); }
  function drawProgress() {
    const root=$('workspaceLearning');if(!root||root.querySelector('#rnGrowthTools'))return;
    root.insertAdjacentHTML('afterbegin','<section id="rnGrowthTools" class="rn-card"><h2>'+icon('book')+E(trainer()?'트레이닝과 팀 성장':role()==='LR'?'COD 연구와 현장 실천':'COD 기초와 현장 실천')+'</h2><div class="rn-actions">'+button('COD 기초 배우기','task','codbasic')+(role()!=='IC'?button(trainer()?'트레이닝 연구':'COD 연구하기','task','research'):'')+(trainer()?button('신입 트레이닝 계획','task','plan'):'')+button(trainer()?'트레이닝 후기':'필드후기 남기기','task','journal')+'</div></section>');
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
  function managerDates() {
    const base=managerDate||shift({weekly:'week',monthly:'month',quarterly:'quarter',yearly:'year'}[managerKind],today(),-1);
    const r=period({weekly:'week',monthly:'month',quarterly:'quarter',yearly:'year'}[managerKind],base);return r;
  }
  async function drawManager() {
    const host=$('rnManager');if(!host||!managerAllowed()){host?.replaceChildren();return;}
    const r=managerDates(),kind={weekly:'주간',monthly:'월간',quarterly:'분기별',yearly:'연간'}[managerKind],seq=++drawSequence;
    markup(host,'<header class="rn-page-heading"><span>TL MANAGER</span><h1>'+kind+' 리캡 열람</h1><p>마감된 기간을 기본으로 표시합니다. 기존에 승인된 팀 범위만 열람합니다.</p></header><div class="rn-period-tabs">'+button('주간리캡 열람','manager-kind','weekly',managerKind==='weekly'?'rn-selected':'')+button('월간리캡 열람','manager-kind','monthly',managerKind==='monthly'?'rn-selected':'')+'</div><section class="rn-card"><div class="rn-period-nav">'+button('‹','manager-shift','-1','rn-icon-button')+'<strong>'+rangeLabel(r)+'</strong>'+button('›','manager-shift','1','rn-icon-button')+button('더보기 '+(moreOpen?'▴':'▾'),'manager-more','','rn-link')+'</div>'+(moreOpen?'<div class="rn-manager-more"><label>다른 월·주차 선택<input type="date" id="rnManagerDate" max="'+C.add(today(),-1)+'" value="'+r.start+'"></label><div class="rn-period-tabs">'+Object.entries({weekly:'주간',monthly:'월간',quarterly:'분기별',yearly:'연간'}).map(([key,label])=>button(label,'manager-kind',key,managerKind===key?'rn-selected':'')).join('')+'</div></div>':'')+'<p class="rn-hint">기간 종료일 기준 열람 · 자료가 없거나 검증 중인 기간은 상태를 표시합니다.</p></section><div id="rnManagerReport" aria-live="polite"></div>');
    try{
      if(managerKind==='weekly'){
        if(typeof tlhSubscribe==='function')tlhSubscribe();await ensureTeamWeeklyAssets();
        if(seq!==drawSequence||!managerAllowed()||curTab!=='tlmanager')return;
        const env=teamWeeklyRecapEnv();if(!env)throw Error('팀 리캡 열람 권한을 확인해 주세요.');
        env.now=C.parse(C.add(r.start,7)).getTime();env.back=()=>go('tlmanager');
        env.expectedOn=(member,date)=>{let answer=null;Object.values((state.teamWeeklyOps||{})[r.start]||{}).forEach(rec=>Object.values(rec?.schedule||{}).forEach(row=>{if(row?.name===member.name&&Object.prototype.hasOwnProperty.call(row.dates||{},date)){if(row.dates[date]===true)answer=true;else if(row.dates[date]===false&&answer!==true)answer=false;}}));return answer;};
        env.onSelectTeam=key=>{if(!env.teamOptions.some(t=>t.key===key))return;teamWeeklySelectedByUid[actor().uid]=key;drawManager();};
        PresenceTeamWeeklyRecap.render($('rnManagerReport'),env);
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
  function navigateConfig() {
    const home=NAV.find(g=>g.k==='home'),people=NAV.find(g=>g.k==='people'),progress=NAV.find(g=>g.k==='progress'),profit=NAV.find(g=>g.k==='profit');
    if(!home||!people||!progress||!profit)return;
    NAV.splice(0,NAV.length,...NAV.filter(g=>g.k!=='today'&&g.k!=='tlmanager'));
    home.tabs=[...new Set([...home.tabs,'today','notice','kakao','sites','sitesbasic','setupkit'])];
    people.tabs=['peoplehub','teamtree','contacts','networkalbum','activityalbum','oneonone','corevalues'];
    progress.tabs=[...new Set(['learnhub','codbasic',...progress.tabs])];
    profit.tabs=[...new Set(['profithub','sale','recaplab',...profit.tabs])];
    NAV.splice(NAV.indexOf(profit)+1,0,{k:'tlmanager',e:'▤',l:'TL Manager',tabs:['tlmanager']});
    SUBRAIL_PRIMARY.home=['home','sites','notice'];SUBRAIL_PRIMARY.people=['peoplehub','teamtree','networkalbum','activityalbum'];SUBRAIL_PRIMARY.progress=['learnhub','codbasic','topics','journey'];SUBRAIL_PRIMARY.profit=['profithub','sale','recaplab'];SUBRAIL_PRIMARY.tlmanager=['tlmanager'];
    SUBRAIL_SECTIONS.people=[['팀과 관계',['peoplehub','teamtree','contacts','oneonone']],['함께한 순간',['networkalbum','activityalbum']],['우리의 약속',['corevalues']]];
    SUBRAIL_SECTIONS.tlmanager=[['팀 리캡',['tlmanager']]];
    TABMETA.tlmanager={e:'▤',l:'TL Manager',g:managerAllowed};TABMETA.networkalbum={e:'◎',l:'네트워킹 사진',g:()=>!!actor()};TABMETA.activityalbum={e:'◎',l:'팀활동 사진',g:()=>!!actor()};TABMETA.codbasic={e:'↗',l:'COD 기초',g:()=>!!actor()};TABMETA.sitesbasic={e:'⌖',l:'사이트 찾기',g:()=>!!actor()};
  }
  function route() {
    const tab=typeof curTab==='string'?curTab:'';document.body.classList.toggle('rn-home-active',tab==='home');document.body.classList.toggle('rn-recap-active',tab==='recaplab');
    if(tab==='home')drawHome();
    if(tab==='peoplehub')markup($('workspacePeople'),peopleHTML());
    if(tab==='learnhub')drawProgress();
    if(tab==='networkalbum'||tab==='activityalbum')markup($('rn'+tab),albumHTML(tab==='networkalbum'?'net':'act'));
    if(tab==='codbasic'||tab==='sitesbasic')markup($('rn'+tab),basicHTML(tab==='sitesbasic'?'sites':'cod'));
    if(tab==='tlmanager')drawManager();
    decorateRail();
  }
  function decorateRail() {
    const rail=$('rail');if(!rail)return;
    if(!rail.querySelector('.rn-sidebar-tree'))rail.insertAdjacentHTML('beforeend',sprite('tree','rn-sidebar-tree'));
    const group=rail.querySelector('[data-group=tlmanager]');if(group&&!managerAllowed())group.remove();
  }
  function queue() { if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;const u=actor();if(!u){if(session){session='';homeDate='';analyticsDate='';managerDate='';$('rnDialog')?.close();document.body.classList.remove('rn-home-active');}return;}if(session!==u.uid){session=u.uid;homeDate='';analyticsDate='';managerDate='';moreOpen=false;$('rnDialog')?.close();}route();}); }
  function handleClick(e) {
    const b=e.target.closest('[data-rn]');if(!b)return;e.preventDefault();const action=b.dataset.rn,value=b.dataset.value;
    if(action==='close')$('rnDialog')?.close();
    else if(action==='task'){if(!['supplies','journal','plan','research'].includes(value))$('rnDialog')?.close();openTask(value);}
    else if(action==='home-shift'){const next=C.add(period('week',homeDate).start,Number(value)*7);if(next<=today()){homeDate=next;drawHome();}}
    else if(action==='analytics'){analyticsDate=homeDate||today();analyticsKind='week';drawAnalytics();}
    else if(action==='analytics-period'){analyticsKind=value;drawAnalytics();}
    else if(action==='analytics-shift'){const next=shift(analyticsKind,analyticsDate,Number(value));if(next<=today()){analyticsDate=next;drawAnalytics();}}
    else if(action==='manager-kind'){managerKind=value;managerDate='';drawManager();}
    else if(action==='manager-shift'){const next=shift({weekly:'week',monthly:'month',quarterly:'quarter',yearly:'year'}[managerKind],managerDates().start,Number(value));const nextRange=period({weekly:'week',monthly:'month',quarterly:'quarter',yearly:'year'}[managerKind],next);if(nextRange.end<today()){managerDate=next;drawManager();}}
    else if(action==='manager-more'){moreOpen=!moreOpen;drawManager();}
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
  function previewFixture() {
    // Explicit local-only visual fixture. It cannot run on the deployed origin
    // and replaces ALL database transport before a fixture identity is assigned.
    const query=new URLSearchParams(location.search),requested=query.get('renewalPreview');
    if(!['localhost','127.0.0.1','::1'].includes(location.hostname)||!['IC','LR','TL','admin'].includes(requested))return;
    const firstPreview=!localPreview;localPreview=true;document.body.dataset.rnLocal='true';
    const transport={on:DB.on,get:DB.get,set:DB.set,update:DB.update,push:DB.push,tx:DB.tx};
    const values={workspaceSettings:{season:'winter'},pr:312,waters:{},workspaceGarden:{},workspaceAccess:{},workspaceProfiles:{}};
    DB.on=(path,callback)=>{queueMicrotask(()=>callback(values[path]||{}));return ()=>{};};
    DB.get=async path=>values[path]||null;
    for(const key of ['set','update','push','tx','remove'])DB[key]=async()=>undefined;
    window.__firebaseReady=true;
    const uid=requested==='admin'?'admin':requested==='TL'?'umqn54ujf':'renewal-fixture-'+requested.toLowerCase();
    me={uid,name:requested==='admin'?'임재영':requested==='TL'?'검수 리더':'검수 팀원',role:requested==='admin'?'AOP':requested,status:'active',test:true};
    state.users={[uid]:me};state.sales={};state.waters={};state.pr=312;state.notices=[{title:'다음 주 팀 정기 미팅 안내',body:'다음 주 팀 일정과 준비 내용을 확인해 주세요.',t:Date.now()},{title:'팀의 성장을 함께 나눠요',body:'동료와 함께 쌓아 온 현장 경험을 나눠주세요.',t:Date.now()-86400000}];
    const start=C.monday(today());[1,2,0,1,0,0].forEach((count,i)=>{if(count)state.sales['fixture-'+i]={name:me.name,date:C.add(start,i),count,checked:true,t:Date.now()};});
    window.__presenceWorkspaceBaseReady={users:true,sales:true,dossier:true};
    $('authGate')?.classList.add('hidden');$('app')?.classList.remove('hidden');document.body.classList.add('app-on');
    ['presenceEntryLobby','presenceGameLoader','presenceChristmasIntro'].forEach(id=>{const el=$(id);if(el){el.classList.remove('show','on');el.style.display='none';}});
    if(firstPreview){const badge=document.createElement('div');badge.textContent='LOCAL DESIGN QA · '+requested;badge.style.cssText='position:fixed;bottom:0;right:0;z-index:99999;background:#173f34;color:white;padding:4px 8px;font:10px sans-serif;pointer-events:none';document.body.appendChild(badge);setTimeout(previewFixture,1800);}
    W.currentSeason=()=> 'winter';W.gardenSnapshot=()=>({ready:true,error:false,version:1,season:'winter',total:312,participated:0});
    W.data.settings={season:'winter'};curTab='home';curGroup='home';
    W.render('home');goTab('home');
    window.PresenceTreeSceneV2?.render();
  }
  function boot() {
    if(initialized)return;initialized=true;document.body.classList.add('presence-renewal');
    const style=document.createElement('style');style.id='presenceRenewalStyle';style.textContent=css.replaceAll('body.rn-home-active #treeSecHome','body.rn-home-active #app #workspaceHomeGarden #treeSecHome')+`
    body[data-rn-local=true] #authGate,body[data-rn-local=true] #presenceEntryLobby,body[data-rn-local=true] #presenceGameLoader{display:none!important}body[data-rn-local=true] #app{display:block!important;visibility:visible!important}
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
    `;document.head.appendChild(style);
    for(const name of ['tlmanager','networkalbum','activityalbum','codbasic','sitesbasic']){if($('m-'+name))continue;const panel=document.createElement('div');panel.id='m-'+name;panel.className='mpanel';panel.innerHTML='<div class="wrap"><div id="rn'+(name==='tlmanager'?'Manager':name)+'" class="pw-page pw-private-root"></div></div>';document.querySelector('#app main').appendChild(panel);}
    navigateConfig();
    const nativeRender=W.render;W.render=function(){const result=nativeRender.apply(this,arguments);queue();return result;};
    const nativeNav=W.nav;W.nav=function(){const result=nativeNav.apply(this,arguments);navigateConfig();return result;};
    const nativeGo=window.goTab;window.goTab=function(tab){const result=nativeGo.apply(this,arguments);queue();return result;};window.goTab.__presenceOriginal=nativeGo;
    const nativeSelect=window.selectGroup;window.selectGroup=function(key){if(key==='profit'){curGroup='profit';goTab('profithub');return;}return nativeSelect.apply(this,arguments);};
    const observer=new MutationObserver(records=>{if(records.some(r=>r.target.id==='workspaceHome'&&!$('workspaceHome')?.dataset.renewal||r.target.id==='workspaceHome'&&![...r.addedNodes].some(n=>n.id==='rnTasks')||r.target.id==='workspaceHomeGreeting'&&!r.target.querySelector('.rn-greeting-copy')||r.target.id==='workspacePeople'&&!r.target.querySelector('.rn-hub-grid')||r.target.id==='workspaceLearning'&&!r.target.querySelector('#rnGrowthTools')))queue();});
    ['workspaceHome','workspaceHomeGreeting','workspacePeople','workspaceLearning'].forEach(id=>{if($(id))observer.observe($(id),{childList:true});});
    const railObserver=new MutationObserver(decorateRail);if($('rail'))railObserver.observe($('rail'),{childList:true});
    document.addEventListener('click',handleClick);
    document.addEventListener('submit',e=>{const f=e.target.closest('[data-rn-form]');if(f){e.preventDefault();saveForm(f);}});
    document.addEventListener('change',e=>{const t=e.target;if(t.id==='rnHomeDate'&&C.validDate(t.value)&&t.value<=today()){homeDate=t.value;drawHome();}if(t.id==='rnAnalyticsDate'&&C.validDate(t.value)&&t.value<=today()){analyticsDate=t.value;drawAnalytics();}if(t.id==='rnManagerDate'&&C.validDate(t.value)&&t.value<today()){const kind={weekly:'week',monthly:'month',quarterly:'quarter',yearly:'year'}[managerKind];if(period(kind,t.value).end>=today()){toast('마감된 기간을 선택해 주세요.');t.value=managerDates().start;return;}managerDate=t.value;drawManager();}});
    document.addEventListener('input',e=>{if(e.target.id==='rnSiteQuery')markup($('rnSiteResults'),siteResults(e.target.value));});
    window.addEventListener('presence:seasonchange',queue);window.addEventListener('presence:firebase-ready',queue);window.addEventListener('popstate',queue);
    previewFixture();if(actor())buildRail();queue();
  }
  window.PresenceRenewal=Object.freeze({version,refresh:queue,period,managerAllowed});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();

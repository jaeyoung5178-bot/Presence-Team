(function(root){
  'use strict';
  const sessions=new WeakMap(),drafts=new Map();
  const noteFields=[['good','좋았던 점','이번 주에도 이어가고 싶은 좋은 흐름을 남겨 주세요.'],['regret','아쉬웠던 점','다음 주에는 다르게 해보고 싶은 부분을 적어 주세요.'],['people','특이사항 있는 인원','케어가 필요하거나 성장을 함께 나누고 싶은 팀원을 기록해 주세요.'],['request','오너에게 요청하고 싶은거','필요한 지원이나 함께 논의할 내용을 남겨 주세요.'],['action','액션플랜','누가, 무엇을, 언제까지 할지 구체적으로 적어 주세요.']];
  const esc=value=>String(value==null?'':value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const icon=(kind)=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+({calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 11h18m-13 5h2m4 0h2"/>',sales:'<path d="M4 20h16M7 16v-4m5 4V8m5 8V4"/>',fieldDays:'<circle cx="9" cy="7" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m3-15a3 3 0 0 1 0 6m1 3a5 5 0 0 1 3 4"/>',avg:'<path d="M4 17 10 11l4 3 6-9m-5 0h5v5"/>',copy:'<rect x="8" y="7" width="12" height="14" rx="2"/><path d="M16 7V3H4v14h4"/>',refresh:'<path d="M20 11a8 8 0 0 0-14-5L3 9m0-6v6h6m-5 4a8 8 0 0 0 14 5l3-3m0 6v-6h-6"/>',save:'<path d="M5 3h12l4 4v14H3V3h2Zm2 0v6h10V3M7 21v-8h10v8"/>',arrow:'<path d="m14 6-6 6 6 6"/>'}[kind]||'')+'</svg>';
  const fmt=value=>typeof value==='number'&&Number.isFinite(value)?Number(value.toFixed(2)).toLocaleString('ko-KR'):'—';
  const safeError=error=>error?.code==='catchup/conflict'?'다른 창에서 먼저 저장했어요. 작성 내용은 유지했습니다. 최신 저장본을 확인해 주세요.':error?.code==='PERMISSION_DENIED'||/permission/i.test(error?.message||'')?'저장 기록에 접근할 수 없어요. 로그인과 권한을 확인해 주세요.':error?.message||'기록을 불러오지 못했어요. 다시 확인해 주세요.';

  function authorized(env){return !!(env?.authorized&&env.actor?.uid&&env.actor.status==='active'&&env.config?.teamKey);}
  function mount(host,env){
    if(!host)return null;
    if(!authorized(env)){dispose(host,{forget:true});host.replaceChildren();return null;}
    const prior=sessions.get(host);
    if(prior&&prior.actor===env.actor.uid){prior.update(env);return prior;}
    if(prior)dispose(host,{forget:true});
    const M=root.PresenceWeeklyCatchupModel,C=root.PresenceWorkspaceCore;
    if(!M||!C)throw Error('캐치업 화면을 준비하지 못했어요. 다시 열어 주세요.');
    let currentEnv=env,period=M.weekForDate(env.weekStart||M.defaultWeek(env.now?.()??Date.now(),C).start,C),off=null,epoch=0,copyEpoch=0,stopped=false,sourceError='',copied=false;
    let shareGeneration=0,shareKey='',imageArtifact=null,imageBusy=false,imageMessage='';
    const owner=env.actor.uid;let teamKey=env.config.teamKey,recordOwner=env.recordOwnerUid||owner;
    const cacheKey=start=>owner+'|'+recordOwner+'|'+teamKey+'|'+start,readOnly=()=>currentEnv.readOnly===true||recordOwner!==owner;
    let state;
    function getState(){let item=readOnly()?null:drafts.get(cacheKey(period.start));if(!item){item={record:M.blankRecord(teamKey,period.start,C),exists:false,loaded:false,dirty:false,version:0,saving:false,baseRevision:0,error:'',conflict:false,remote:null,invalid:{}};if(!readOnly())drafts.set(cacheKey(period.start),item);}return item;}
    function source(){
      if(currentEnv.sourceStatus!=='ready')return {sales:null,fieldDays:null,avg:null,participants:null,days:[],missingDays:0,conflictDays:0,recordedDays:0};
      try{sourceError='';return currentEnv.metrics(period)||{sales:null,fieldDays:null,avg:null,participants:null,days:[]};}catch(error){sourceError=safeError(error);return {sales:null,fieldDays:null,avg:null,participants:null,days:[]};}
    }
    function metrics(){return M.effectiveMetrics(source(),state.record.manualOverride);}
    function isCurrent(){if(stopped||!host.isConnected||!authorized(currentEnv)||currentEnv.actor.uid!==owner||currentEnv.config.teamKey!==teamKey||(currentEnv.recordOwnerUid||owner)!==recordOwner)return false;try{return typeof currentEnv.assertCurrent!=='function'||currentEnv.assertCurrent()!==false;}catch(error){return false;}}
    function clearCopyPreview(){copyEpoch++;host.querySelector('[data-catchup-copy-preview]')?.remove();}
    function recruiting(){try{return typeof currentEnv.recruiting==='function'?currentEnv.recruiting(period):{enabled:false};}catch(error){return {enabled:owner==='admin'&&teamKey==='presence'&&recordOwner==='admin',mode:'camp',status:'error',fields:{}};}}
    function memberRows(auto){return Array.isArray(auto.rows)?auto.rows.map(row=>({uid:String(row.uid||''),name:String(row.name||''),sales:row.sales,fieldDays:row.fieldDays??row.days,avg:row.avg})):[];}
    function waitingForOwnRecord(){return !readOnly()&&!state.loaded&&!state.dirty;}
    function shareAllowed(){return isCurrent()&&!Object.values(state.invalid).some(Boolean)&&!waitingForOwnRecord()&&!(readOnly()&&(!state.loaded||state.error||!state.exists));}
    function snapshot(){const auto=source(),warnings=[host.querySelector('[data-catchup-source-warning]')?.textContent||''];if(!readOnly()&&!state.loaded&&state.dirty)warnings.push('저장본 미확인 · 아래 메모는 이 화면에서 작성한 미저장 초안입니다.');const value={teamName:currentEnv.config.teamName||currentEnv.teamName,period:{...period},metrics:M.effectiveMetrics(auto,state.record.manualOverride),auto:{sales:auto.sales,fieldDays:auto.fieldDays,avg:auto.avg},rows:memberRows(auto),recruiting:recruiting(),notes:{...state.record.notes},sourceStatus:sourceError?'error':currentEnv.sourceStatus,sourceWarning:warnings.filter(Boolean).join('\n'),unsaved:state.dirty,readOnly:readOnly()};return M.createShareSnapshot?M.createShareSnapshot(value):value;}
    function invalidateImages(message){shareGeneration++;imageBusy=false;if(imageArtifact){for(const page of imageArtifact.pages||[])if(page.url)URL.revokeObjectURL(page.url);imageArtifact=null;}imageMessage=message||'';const panel=host.querySelector('[data-catchup-image-results]');if(panel)panel.replaceChildren();paintShareState();}
    function snapshotKey(value){return owner+'|'+recordOwner+'|'+teamKey+'|'+[readOnly(),state.loaded,state.exists,state.error].join('|')+'|'+(M.fingerprint?M.fingerprint(value):JSON.stringify(value));}
    function refreshShareSnapshot(){const next=snapshotKey(snapshot());if(shareKey&&shareKey!==next)invalidateImages('내용이 바뀌었어요. 최신 내용으로 이미지를 다시 만들어 주세요.');shareKey=next;}
    function render(){
      clearCopyPreview();
      invalidateImages();shareKey='';
      state=getState();const title=esc(currentEnv.config.teamName||currentEnv.teamName||'우리 팀');
      host.innerHTML='<section class="pwc" aria-labelledby="pwc-title"><header class="pwc-heading"><div><p class="pwc-eyebrow">WEEKLY CATCH-UP</p><h1 id="pwc-title">한 주를 돌아보고,<br class="pwc-mobile-break"> 다음을 함께 준비해요.</h1><p class="pwc-intro"><b>'+title+'</b><span>팀장님의 주간 기록</span></p></div><span class="pwc-team-tag">'+title+'</span></header><section class="pwc-calendar" aria-label="캐치업 주간 선택"><div class="pwc-week-toolbar"><div><span class="pwc-label">돌아볼 주간</span><strong data-catchup-period></strong></div><div class="pwc-week-buttons"><button type="button" data-catchup-prev aria-label="이전 주">'+icon('arrow')+'</button><label class="pwc-week-picker">'+icon('calendar')+'<span class="pwc-sr">날짜를 선택하면 해당 주가 열려요</span><input type="date" data-catchup-week value="'+period.start+'" aria-label="캐치업 날짜 선택"></label><button type="button" data-catchup-next aria-label="다음 주">'+icon('arrow')+'</button><button type="button" data-catchup-last>지난주</button></div></div><ol class="pwc-days" aria-label="선택한 주간 달력" data-catchup-days></ol></section><section class="pwc-performance" aria-labelledby="pwc-performance-title"><div class="pwc-section-heading"><div><p class="pwc-eyebrow">THE WEEK IN NUMBERS</p><h2 id="pwc-performance-title">우리 팀의 한 주</h2></div><span class="pwc-source-tag" data-catchup-source></span></div><div class="pwc-metrics">'+[['sales','달성 세일즈','건'],['fieldDays','총 필드 인원','명'],['avg','AVG','']].map(([key,label,unit])=>'<article class="pwc-metric"><span class="pwc-metric-icon">'+icon(key)+'</span><div><span class="pwc-metric-label">'+label+'</span><strong data-catchup-stat="'+key+'">—</strong><span class="pwc-metric-unit">'+unit+'</span></div><span class="pwc-manual-tag" data-catchup-manual="'+key+'" hidden>수동 조정</span></article>').join('')+'</div><p class="pwc-stat-caption" data-catchup-caption></p><p class="pwc-source-warning" data-catchup-source-warning role="status" hidden></p><details class="pwc-adjust"><summary><span>공유할 수치 조정</span><small>원본 세일즈 기록은 바뀌지 않아요</small></summary><div class="pwc-adjust-grid">'+[['sales','세일즈','1'],['fieldDays','총 필드 인원','1'],['avg','AVG','0.01']].map(([key,label,step])=>'<label>'+label+'<input type="number" inputmode="'+(key==='avg'?'decimal':'numeric')+'" min="0" step="'+step+'" data-catchup-override="'+key+'" aria-describedby="pwc-error-'+key+'"><small data-catchup-auto="'+key+'">자동값 확인 중</small><span class="pwc-field-error" id="pwc-error-'+key+'" data-catchup-error="'+key+'" role="alert"></span></label>').join('')+'</div><div class="pwc-adjust-footer"><p>빈칸은 자동값을 사용해요. AVG를 비워 두면 세일즈 ÷ 누적 필드 인원으로 계산합니다.</p><button type="button" data-catchup-reset>'+icon('refresh')+'최신 자동값으로</button></div></details></section><section class="pwc-notes" aria-labelledby="pwc-notes-title"><div class="pwc-section-heading"><div><p class="pwc-eyebrow">REFLECT · LEARN · MOVE FORWARD</p><h2 id="pwc-notes-title">이번 주, 나누고 싶은 이야기</h2></div><span class="pwc-private-tag">본인 기록</span></div><div class="pwc-note-grid">'+noteFields.map(([key,label,placeholder],index)=>'<label class="pwc-note pwc-note-'+key+'"><span><i>'+(index+1).toString().padStart(2,'0')+'</i><b>'+label+'</b>'+(key==='request'?'<small>선택사항</small>':'')+'</span><textarea rows="'+(key==='action'?5:4)+'" maxlength="5000" data-catchup-note="'+key+'" placeholder="'+placeholder+'"></textarea></label>').join('')+'</div></section><footer class="pwc-footer"><div class="pwc-save-state"><span class="pwc-save-dot" data-catchup-save-dot></span><p data-catchup-status role="status" aria-live="polite"></p></div><div class="pwc-main-actions"><button type="button" class="pwc-button-secondary" data-catchup-copy>'+icon('copy')+'템플릿 복사</button><button type="button" class="pwc-button-primary" data-catchup-save>'+icon('save')+'캐치업 저장</button></div><button type="button" class="pwc-reload" data-catchup-reload hidden>최신 저장본 다시 확인</button><p class="pwc-copy-hint" data-catchup-copy-hint>복사하면 선택한 기간·팀명·수치와 다섯 가지 메모가 함께 담겨요.</p></footer></section>';
      for(const [key]of noteFields)host.querySelector('[data-catchup-note="'+key+'"]').value=state.record.notes[key]||'';
      for(const key of ['sales','fieldDays','avg'])host.querySelector('[data-catchup-override="'+key+'"]').value=state.record.manualOverride[key]??'';
      installShareSections();configureAccess();bind();paintMetrics();paintStatus();
    }
    function installShareSections(){
      const members=document.createElement('section');members.className='pwc-members';members.setAttribute('aria-labelledby','pwc-members-title');members.innerHTML='<div class="pwc-subheading"><h3 id="pwc-members-title">팀원별 필드 기록</h3><span>원본 자동 집계</span></div><div data-catchup-members></div><p class="pwc-source-caption" data-catchup-members-caption></p>';host.querySelector('[data-catchup-caption]').after(members);
      if(recruiting().enabled){const recruit=document.createElement('section');recruit.className='pwc-recruiting';recruit.setAttribute('aria-labelledby','pwc-recruiting-title');recruit.innerHTML='<div class="pwc-subheading"><div><p class="pwc-eyebrow">RECRUITING · CREW CAMP</p><h3 id="pwc-recruiting-title">선택 주간 리쿠르팅</h3></div><span data-catchup-recruiting-status>연결 확인 중</span></div><div class="pwc-funnel" data-catchup-funnel></div><p class="pwc-source-caption" data-catchup-recruiting-caption></p><div class="pwc-recruiting-daily" data-catchup-recruiting-daily hidden></div><button type="button" data-catchup-recruiting-retry hidden>리쿠르팅 다시 연결</button>';host.querySelector('.pwc-performance').after(recruit);}
      const copy=host.querySelector('[data-catchup-copy]');copy.innerHTML=icon('copy')+'카톡용 복사';const actions=host.querySelector('.pwc-main-actions');const share=document.createElement('button');share.type='button';share.dataset.catchupShareText='';share.textContent='공유';share.hidden=typeof navigator.share!=='function';actions.insertBefore(share,copy.nextSibling);
      const images=document.createElement('section');images.className='pwc-image-share';images.setAttribute('aria-labelledby','pwc-image-share-title');images.innerHTML='<div><h3 id="pwc-image-share-title">캐치업을 이미지로</h3><p>기간·팀 실적·팀원별 기록·메모를 한눈에 보는 공유 카드로 만들어요.</p></div><button type="button" data-catchup-image-prepare>공유 이미지 만들기</button><p data-catchup-image-status role="status" aria-live="polite"></p><div class="pwc-image-results" data-catchup-image-results></div>';host.querySelector('.pwc-footer').append(images);
    }
    function configureAccess(){
      const options=currentEnv.scopeOptions||[];
      if(options.length>1){const label=document.createElement('label');label.className='pwc-scope-picker';label.innerHTML='<span>조회할 팀</span><select data-catchup-team aria-label="캐치업 조회 팀">'+options.map(scope=>'<option value="'+esc(scope.teamKey)+'" '+(scope.teamKey===teamKey?'selected':'')+'>'+esc(scope.teamName)+'</option>').join('')+'</select>';host.querySelector('.pwc-team-tag').replaceWith(label);label.querySelector('select').onchange=event=>currentEnv.onSelectScope?.(event.target.value);}
      const readonly=readOnly();host.querySelector('.pwc-private-tag').textContent=readonly?'팀장 작성 · 읽기 전용':'본인 기록';host.querySelector('.pwc-intro>span').textContent=readonly?'팀장 캐치업 조회':'팀장님의 주간 기록';
      for(const input of host.querySelectorAll('[data-catchup-note],[data-catchup-override]')){input.readOnly=readonly;if(readonly)input.setAttribute('aria-readonly','true');}
      host.querySelector('.pwc-adjust').hidden=readonly;host.querySelector('[data-catchup-reset]').disabled=readonly;host.querySelector('[data-catchup-save]').hidden=readonly;
      const notice=document.createElement('p');notice.className='pwc-record-notice';notice.dataset.catchupRecordNotice='';notice.setAttribute('role','status');notice.hidden=!readonly;host.querySelector('.pwc-notes').before(notice);
    }
    function paintMetrics(){
      const auto=source(),effective=M.effectiveMetrics(auto,state.record.manualOverride),pending=currentEnv.sourceStatus!=='ready'||!!sourceError;
      host.querySelector('[data-catchup-period]').textContent=period.start.replaceAll('-','.')+' — '+period.end.replaceAll('-','.');
      const weekDay=['월','화','수','목','금','토','일'],today=C.dateKey(new Date(currentEnv.now?.()??Date.now()));
      host.querySelector('[data-catchup-days]').innerHTML=Array.from({length:7},(_,i)=>{const date=C.add(period.start,i),day=(auto.days||[]).find(x=>x.date===date),status=pending?'loading':date>today?'future':day?.status||'missing',label=status==='loading'?'실적 불러오는 중':status==='future'?'예정':status==='complete'?'입력 확인':status==='partial'?'일부 입력':status==='conflict'?'중복 기록 확인 필요':'입력 대기',short=status==='loading'?'로딩':status==='future'?'예정':status==='complete'?'확인':status==='partial'?'일부':status==='conflict'?'검토':'대기';return '<li aria-label="'+date+' '+label+'" class="is-'+esc(status)+(date===today?' is-today':'')+'"><span>'+weekDay[i]+'</span><b>'+Number(date.slice(8))+'</b><small>'+short+'</small></li>';}).join('');
      for(const key of ['sales','fieldDays','avg']){
        host.querySelector('[data-catchup-stat="'+key+'"]').textContent=fmt(effective[key]);
        host.querySelector('[data-catchup-manual="'+key+'"]').hidden=state.record.manualOverride[key]===null;
        host.querySelector('[data-catchup-auto="'+key+'"]').textContent='현재 자동값 '+fmt(auto[key]);
        host.querySelector('[data-catchup-override="'+key+'"]').placeholder='자동값 '+fmt(auto[key]);
      }
      const sourceTag=host.querySelector('[data-catchup-source]');sourceTag.textContent=pending?(currentEnv.sourceStatus==='error'||sourceError?'원본 연결 확인 필요':'실적 불러오는 중'):'프레젠스 실시간 기록';sourceTag.classList.toggle('is-warning',pending);
      host.querySelector('[data-catchup-caption]').textContent='총 필드 인원은 일별 실근무 인원의 합이에요. 3명이 5일 근무하면 15명입니다.'+(auto.participants!==null&&auto.participants!==undefined?' · 실제 참여 '+fmt(auto.participants)+'명':'');
      const warning=host.querySelector('[data-catchup-source-warning]');let text='';
      if(pending)text=sourceError||(currentEnv.sourceStatus==='error'?'실적을 불러오지 못했어요. 미입력을 0으로 계산하지 않습니다.':'실적 연결을 기다리고 있어요. 메모는 계속 작성할 수 있어요.');
      else if(auto.membershipUnknown)text='과거 소속이 확인되지 않은 '+auto.membershipUnknown+'명은 자동 합계에서 보류했어요. 확인된 기간의 기록만 반영합니다.';
      else if(auto.employmentUnknown)text='재직 기간 확인이 필요한 '+auto.employmentUnknown+'명은 실제 입력이 확인된 날짜만 반영했어요.';
      else if(auto.membershipPending)text='기간별 팀 소속을 추가 확인하고 있어요. 현재 확인된 소속과 실적만 반영했습니다.';
      else if(auto.conflictDays)text='중복 기록이 다른 '+auto.conflictDays+'일은 확인이 필요해요. 충돌한 날짜를 제외한 확인된 실적입니다.';
      else if(auto.missingDays)text='근무 여부를 확인할 항목이 '+auto.missingDays+'건 있어요. 확인된 실적만 반영합니다.';
      else if(auto.sales===null&&auto.fieldDays===null)text='이 주간의 실근무 기록을 기다리고 있어요. 입력이 없는 수치는 —로 표시합니다.';
      warning.textContent=text;warning.hidden=!text;
      paintMembers(auto,effective,pending);paintRecruiting();refreshShareSnapshot();paintShareState();
    }
    function paintMembers(auto,effective,pending){
      const rows=memberRows(auto),table=host.querySelector('[data-catchup-members]');
      if(pending)table.innerHTML='<p class="pwc-empty">'+(currentEnv.sourceStatus==='error'||sourceError?'팀원별 기록을 불러오지 못했어요. 연결을 확인해 주세요.':'팀원별 기록을 불러오고 있어요.')+'</p>';
      else if(!rows.length)table.innerHTML='<p class="pwc-empty">확인된 실근무 기록이 아직 없어요. 미입력을 0으로 채우지 않습니다.</p>';
      else table.innerHTML='<div class="pwc-member-table" role="table" aria-label="팀원별 실제 필드 실적"><div class="pwc-member-row pwc-member-head" role="row"><span role="columnheader">팀원</span><span role="columnheader">필드일수</span><span role="columnheader">세일즈</span><span role="columnheader">AVG</span></div>'+rows.map(row=>'<div class="pwc-member-row" role="row" data-catchup-member="'+esc(row.uid)+'"><b role="rowheader">'+esc(row.name)+'</b><span role="cell"><strong data-catchup-member-stat="fieldDays">'+fmt(row.fieldDays)+'</strong><small>일</small></span><span role="cell"><strong data-catchup-member-stat="sales">'+fmt(row.sales)+'</strong><small>건</small></span><span role="cell"><strong data-catchup-member-stat="avg">'+fmt(row.avg)+'</strong></span></div>').join('')+'</div>';
      host.querySelector('[data-catchup-members-caption]').textContent=effective.salesManual||effective.fieldDaysManual||effective.avgManual?'위 총계에는 수동 조정값이 있어요. 팀원별 표는 원본 기록이므로 합계가 다를 수 있습니다.':'실제 입력이 확인된 근무일만 합산해요. 0건을 입력한 근무일은 포함하고 NA는 제외합니다.';
    }
    function paintRecruiting(){
      const value=recruiting(),section=host.querySelector('.pwc-recruiting');if(!section)return;if(!value.enabled){section.remove();return;}const status=value.status||'loading';
      const rows=M.recruitingRows(value),item=(row)=>'<strong data-catchup-recruiting="'+row.key+'">'+(status==='ready'?fmt(row.total):'—')+'</strong><small>'+row.unit+'</small>';host.querySelector('[data-catchup-funnel]').innerHTML=rows.slice(0,4).map(row=>'<article class="pwc-funnel-card"><span>'+esc(row.label)+'</span><div>'+item(row)+'</div></article>').join('')+'<p class="pwc-funnel-outcomes">'+rows.slice(4).map(row=>'<span>'+row.label+' '+item(row)+'</span>').join('')+'</p>';
      host.querySelector('[data-catchup-recruiting-status]').textContent=status==='error'?'연결 확인 필요':status==='loading'?'불러오는 중':'성장 기록 연동';
      host.querySelector('[data-catchup-recruiting-caption]').textContent=M.recruitingCaption(value);
      const daily=host.querySelector('[data-catchup-recruiting-daily]'),records=Array.isArray(value.daily)?value.daily:[];daily.hidden=!records.length;daily.innerHTML=records.length?'<b>일별 입력 참고</b><p>위 성장 기록에 합산하지 않은 별도 입력입니다.</p>'+records.map(field=>'<span>'+({recruit:'리쿠르팅',showup:'쇼업',starter:'스타터'})[field.key]+' <strong>'+fmt(field.total)+'건</strong><small>기록 '+field.knownDays+'/7일 · 미입력 '+field.missingDays+'일</small></span>').join(''):'';
      host.querySelector('[data-catchup-recruiting-retry]').hidden=status!=='error';
    }
    function paintStatus(){
      const status=host.querySelector('[data-catchup-status]'),save=host.querySelector('[data-catchup-save]'),copy=host.querySelector('[data-catchup-copy]'),invalid=Object.values(state.invalid).some(Boolean);
      status.textContent=state.error||(readOnly()?(!state.loaded?'팀 기록을 불러오는 중…':state.exists?'저장된 팀 기록 · 읽기 전용':'이 팀은 선택한 주간의 캐치업을 아직 저장하지 않았어요.'):(state.saving?'저장하고 있어요…':!state.loaded?'저장된 캐치업을 불러오는 중…':state.dirty?'작성 중 · 아직 저장하지 않았어요.':state.baseRevision>0?'저장됨 · 작성 내용은 본인 계정에 보관돼요.':'아직 저장한 기록이 없어요. 한 주의 이야기를 남겨 주세요.'));
      status.classList.toggle('is-error',!!state.error);host.querySelector('[data-catchup-save-dot]').dataset.state=state.error?'error':state.saving||!state.loaded?'loading':state.dirty?'draft':'saved';
      save.disabled=readOnly()||state.saving||!state.loaded||!!state.error||invalid;copy.disabled=!shareAllowed();
      const notice=host.querySelector('[data-catchup-record-notice]');if(readOnly()){notice.textContent=state.error?'이 팀의 캐치업을 조회하지 못했어요. 권한과 연결을 확인해 주세요.':!state.loaded?'팀 기록을 불러오는 중이에요.':state.exists?'저장된 팀장 기록을 읽기 전용으로 보고 있어요.':'이 팀은 선택한 주간의 캐치업을 아직 저장하지 않았어요.';for(const [key]of noteFields)host.querySelector('[data-catchup-note="'+key+'"]').placeholder=state.loaded&&state.exists?'남긴 내용이 없어요.':state.error?'기록을 조회할 수 없어요.':state.loaded?'아직 저장한 기록이 없어요.':'불러오는 중이에요.';}
      host.querySelector('[data-catchup-reload]').hidden=!state.error;
      host.querySelector('[data-catchup-copy-hint]').textContent=copied?'카톡용 문구를 복사했어요. 원하는 대화방에 붙여넣어 주세요.':waitingForOwnRecord()?'저장된 캐치업을 확인한 뒤 복사하거나 공유할 수 있어요.':'기간·팀 실적·팀원별 기록'+(recruiting().enabled?'·리쿠르팅':'')+'과 다섯 가지 메모를 복사해요. 카톡으로 자동 전송되지는 않아요.';
      paintShareState();
    }
    function changed(refresh){if(readOnly())return;clearCopyPreview();state.dirty=true;state.version++;if(state.loaded&&!state.conflict)state.error='';copied=false;if(refresh!==false)paintMetrics();else refreshShareSnapshot();paintStatus();}
    function bind(){
      host.querySelector('[data-catchup-prev]').onclick=()=>selectWeek(C.add(period.start,-7));
      host.querySelector('[data-catchup-next]').onclick=()=>selectWeek(C.add(period.start,7));
      host.querySelector('[data-catchup-last]').onclick=()=>selectWeek(M.defaultWeek(currentEnv.now?.()??Date.now(),C).start);
      host.querySelector('[data-catchup-week]').onchange=event=>{if(C.validDate(event.target.value))selectWeek(event.target.value);};
      for(const [key]of noteFields)host.querySelector('[data-catchup-note="'+key+'"]').oninput=event=>{if(readOnly())return;state.record.notes[key]=event.target.value;changed(false);};
      for(const key of ['sales','fieldDays','avg'])host.querySelector('[data-catchup-override="'+key+'"]').oninput=event=>{if(readOnly())return;const parsed=M.parseMetric(key,event.target.value);state.invalid[key]=parsed.valid?'':parsed.error;host.querySelector('[data-catchup-error="'+key+'"]').textContent=parsed.valid?'':parsed.error;event.target.setAttribute('aria-invalid',String(!parsed.valid));if(parsed.valid)state.record.manualOverride[key]=parsed.value;changed();};
      host.querySelector('[data-catchup-reset]').onclick=()=>{if(readOnly())return;state.record.manualOverride={sales:null,fieldDays:null,avg:null};state.invalid={};for(const key of ['sales','fieldDays','avg']){const input=host.querySelector('[data-catchup-override="'+key+'"]');input.value='';input.removeAttribute('aria-invalid');host.querySelector('[data-catchup-error="'+key+'"]').textContent='';}changed();};
      host.querySelector('[data-catchup-save]').onclick=save;
      host.querySelector('[data-catchup-copy]').onclick=copy;
      host.querySelector('[data-catchup-share-text]').onclick=shareText;
      host.querySelector('[data-catchup-image-prepare]').onclick=prepareImages;
      const recruitingRetry=host.querySelector('[data-catchup-recruiting-retry]');if(recruitingRetry)recruitingRetry.onclick=()=>{if(isCurrent())currentEnv.retryRecruiting?.();};
      host.querySelector('[data-catchup-reload]').onclick=()=>subscribe(false);
    }
    function selectWeek(value){if(state.saving)return;try{period=M.weekForDate(value,C);copied=false;render();subscribe();}catch(error){state.error=safeError(error);paintStatus();}}
    function subscribe(discard){
      clearCopyPreview();
      if(off){try{off();}catch(error){}off=null;}const ticket=++epoch,start=period.start,item=state;
      if(discard){item.error='';item.conflict=false;item.dirty=false;item.loaded=false;item.invalid={};}
      paintStatus();
      try{off=currentEnv.subscribe(start,raw=>{
        if(!isCurrent()||ticket!==epoch||period.start!==start)return;
        clearCopyPreview();
        let remote;try{remote=M.normalizeRecord(raw,teamKey,start,C,currentEnv.recordOwnerUid);}catch(error){readFailure(item,error);return;}
        if(item.saving){item.remote=remote;return;}
        if(item.dirty&&remote.revision!==item.baseRevision){item.loaded=true;item.remote=remote;item.conflict=true;item.error='다른 창에서 저장한 기록이 있어요. 작성 내용은 유지했습니다. 최신 저장본과 비교해 주세요.';showRemote(remote);paintStatus();return;}
        item.loaded=true;item.exists=raw!==null&&raw!==undefined;item.error='';item.conflict=false;item.baseRevision=remote.revision;
        if(!item.dirty){item.record=remote;for(const [key]of noteFields)host.querySelector('[data-catchup-note="'+key+'"]').value=remote.notes[key]||'';for(const key of ['sales','fieldDays','avg'])host.querySelector('[data-catchup-override="'+key+'"]').value=remote.manualOverride[key]??'';}
        paintMetrics();paintStatus();
      },error=>{if(!isCurrent()||ticket!==epoch)return;readFailure(item,error);});}catch(error){readFailure(item,error);}
    }
    function readFailure(item,error){clearCopyPreview();invalidateImages('저장 기록 연결을 확인한 뒤 다시 만들어 주세요.');item.error=safeError(error);item.loaded=false;if(readOnly()){item.record=M.blankRecord(teamKey,period.start,C);item.exists=false;for(const [key]of noteFields)host.querySelector('[data-catchup-note="'+key+'"]').value='';for(const key of ['sales','fieldDays','avg'])host.querySelector('[data-catchup-override="'+key+'"]').value='';paintMetrics();}paintStatus();}
    async function save(){
      if(readOnly()||state.saving||!state.loaded||state.error||Object.values(state.invalid).some(Boolean))return;
      const item=state,start=period.start,version=item.version,expected=item.baseRevision,saveTeam=teamKey,saveOwner=currentEnv.recordOwnerUid;
      let value,succeeded=false;try{value=M.normalizeRecord(item.record,saveTeam,start,C,saveOwner);}catch(error){item.error=safeError(error);paintStatus();return;}
      item.saving=true;paintStatus();
      try{const result=await currentEnv.save(start,value,expected);if(stopped||currentEnv.actor.uid!==owner)return;const saved=M.normalizeRecord(result,saveTeam,start,C,saveOwner);succeeded=true;item.baseRevision=saved.revision;item.record.revision=saved.revision;item.exists=true;item.loaded=true;item.conflict=false;item.error='';if(item.version===version){item.record=saved;item.dirty=false;}else item.dirty=true;}
      catch(error){if(isCurrent()&&state===item){item.error=safeError(error);item.conflict=error?.code==='catchup/conflict';}}
      finally{item.saving=false;if(isCurrent()&&state===item){if(succeeded&&item.remote&&item.remote.revision>item.baseRevision){item.conflict=true;item.error='다른 창에서 더 최신 기록을 저장했어요. 작성 내용은 유지했습니다.';showRemote(item.remote);}item.remote=null;paintMetrics();paintStatus();}}
    }
    function showRemote(remote){
      let panel=host.querySelector('[data-catchup-remote]');if(!panel){panel=document.createElement('details');panel.dataset.catchupRemote='';panel.className='pwc-remote';panel.innerHTML='<summary>최신 저장본과 비교하기</summary><p>현재 작성 중인 내용은 위에 그대로 남아 있어요. 필요한 내용을 복사해 둔 후 저장본으로 전환할 수 있습니다.</p><textarea readonly aria-label="다른 창의 최신 캐치업"></textarea><button type="button">최신 저장본으로 전환</button>';host.querySelector('.pwc-footer').append(panel);}
      panel.querySelector('textarea').value=M.copyTemplate({period,teamName:currentEnv.config.teamName,metrics:M.effectiveMetrics(source(),remote.manualOverride),notes:remote.notes});
      panel.querySelector('button').onclick=()=>{if(root.confirm('작성 중인 내용 대신 최신 저장본을 열까요? 저장하지 않은 내용은 사라집니다.')){panel.remove();subscribe(true);}};
    }
    async function copy(){
      if(!shareAllowed())return;const value=snapshot(),text=M.copyTemplate(value),key=snapshotKey(value);
      clearCopyPreview();const ticket=copyEpoch;
      try{if(currentEnv.copy)await currentEnv.copy(text);else await navigator.clipboard.writeText(text);if(isCurrent()&&ticket===copyEpoch&&key===snapshotKey(snapshot())){copied=true;paintStatus();}}catch(error){if(isCurrent()&&ticket===copyEpoch&&key===snapshotKey(snapshot())){const hint=host.querySelector('[data-catchup-copy-hint]');hint.textContent='복사 권한을 확인해 주세요. 아래 문구를 직접 선택해서 복사할 수 있어요.';let preview=host.querySelector('[data-catchup-copy-preview]');if(!preview){preview=document.createElement('textarea');preview.dataset.catchupCopyPreview='';preview.readOnly=true;preview.setAttribute('aria-label','복사할 캐치업 문구');host.querySelector('.pwc-footer').append(preview);}preview.value=text;preview.focus();preview.select();}}
    }
    async function shareText(){
      if(!shareAllowed()||typeof navigator.share!=='function')return;
      const value=snapshot(),key=snapshotKey(value);try{if(!isCurrent()||key!==snapshotKey(snapshot()))return;await navigator.share({title:value.teamName+' 주간 캐치업',text:M.copyTemplate(value)});if(isCurrent()&&key===snapshotKey(snapshot())){imageMessage='공유 창을 열었어요. 선택한 앱에서 전송을 마무리해 주세요.';paintShareState();}}catch(error){if(isCurrent()&&key===snapshotKey(snapshot())){imageMessage=error?.name==='AbortError'?'공유를 취소했어요. 필요할 때 다시 공유할 수 있어요.':'공유 창을 열지 못했어요. 카톡용 복사를 이용해 주세요.';paintShareState();}}
    }
    function paintShareState(){
      const prepare=host.querySelector('[data-catchup-image-prepare]');if(!prepare)return;
      const allowed=state&&shareAllowed();prepare.disabled=!allowed||imageBusy;prepare.textContent=imageBusy?'이미지를 만들고 있어요…':imageArtifact?'최신 내용으로 다시 만들기':'공유 이미지 만들기';
      const native=host.querySelector('[data-catchup-share-text]');if(native)native.disabled=!allowed;
      host.querySelector('[data-catchup-image-status]').textContent=imageMessage||(waitingForOwnRecord()?'저장된 캐치업을 확인한 뒤 이미지를 만들 수 있어요.':imageBusy?'한글과 줄바꿈을 확인하며 이미지를 준비하고 있어요.':imageArtifact?(imageArtifact.pages.length===1?'이미지 1장이 준비됐어요. 아래 버튼으로 저장하거나 공유하세요.':'총 '+imageArtifact.pages.length+'장으로 나눴어요. 모든 페이지에 내용이 빠짐없이 담겨 있어요.'):'이미지를 만든 뒤 저장 또는 공유를 선택해 주세요.');
    }
    async function prepareImages(){
      if(!shareAllowed()||imageBusy)return;
      if(typeof root.PresenceWeeklyCatchupShare?.render!=='function'){imageMessage='이미지 도구를 불러오지 못했어요. 화면을 다시 연 뒤 시도해 주세요.';paintShareState();return;}
      const value=snapshot(),key=snapshotKey(value);invalidateImages();const ticket=shareGeneration;imageBusy=true;imageMessage='';paintShareState();
      try{const result=await root.PresenceWeeklyCatchupShare.render(value);if(!isCurrent()||!shareAllowed()||ticket!==shareGeneration||key!==snapshotKey(snapshot()))return;
        if(!result?.pages?.length)throw Error('empty_image');const pages=[];try{for(const page of result.pages){if(!(page.blob instanceof Blob)||page.blob.type!=='image/png'||!page.blob.size)throw Error('invalid_image');pages.push({...page,url:URL.createObjectURL(page.blob)});}}catch(error){for(const page of pages)URL.revokeObjectURL(page.url);throw error;}
        imageArtifact={key,pages};imageBusy=false;imageMessage='';renderImages();paintShareState();
      }catch(error){if(isCurrent()&&ticket===shareGeneration){imageBusy=false;imageMessage='이미지를 만들지 못했어요. 작성 내용은 그대로예요. 다시 시도해 주세요.';paintShareState();}}
      finally{if(isCurrent()&&ticket===shareGeneration&&imageBusy){imageBusy=false;paintShareState();}}
    }
    function freshArtifact(){if(!shareAllowed()||!imageArtifact||imageArtifact.key!==snapshotKey(snapshot())){invalidateImages('내용이 바뀌었어요. 최신 내용으로 이미지를 다시 만들어 주세요.');return null;}return imageArtifact;}
    function renderImages(){
      const panel=host.querySelector('[data-catchup-image-results]');panel.replaceChildren();imageArtifact.pages.forEach((page,index)=>{const card=document.createElement('article');card.className='pwc-image-page';const image=document.createElement('img');image.src=page.url;image.alt=(currentEnv.config.teamName||'팀')+' '+period.start+' 주간 캐치업 '+(index+1)+'/'+imageArtifact.pages.length+' 페이지';card.append(image);const line=document.createElement('div');line.className='pwc-image-page-actions';const label=document.createElement('strong');label.textContent=imageArtifact.pages.length>1?'페이지 '+(index+1)+' / '+imageArtifact.pages.length:'공유 카드';line.append(label);const save=document.createElement('button');save.type='button';save.dataset.catchupImageDownload=String(index);save.textContent=imageArtifact.pages.length>1?(index+1)+'장 저장':'이미지 저장';save.onclick=()=>{const artifact=freshArtifact();if(!artifact)return;const selected=artifact.pages[index],link=document.createElement('a');link.href=selected.url;link.download=selected.fileName;document.body.append(link);link.click();link.remove();};line.append(save);
        if(typeof navigator.share==='function'&&typeof navigator.canShare==='function'){try{const file=new File([page.blob],page.fileName,{type:'image/png'});if(navigator.canShare({files:[file]})){const share=document.createElement('button');share.type='button';share.dataset.catchupImageShare=String(index);share.textContent='이미지 공유';share.onclick=()=>shareImage(index);line.append(share);}}catch(error){}}
        card.append(line);panel.append(card);});
    }
    async function shareImage(index){
      const artifact=freshArtifact();if(!artifact)return;const page=artifact.pages[index],key=artifact.key;try{const file=new File([page.blob],page.fileName,{type:'image/png'});if(!navigator.canShare?.({files:[file]}))throw Error('unsupported');await navigator.share({title:(currentEnv.config.teamName||'팀')+' 주간 캐치업',files:[file]});if(isCurrent()&&imageArtifact?.key===key){imageMessage='공유 창을 열었어요. 선택한 앱에서 전송을 마무리해 주세요.';paintShareState();}}catch(error){if(isCurrent()&&imageArtifact?.key===key){imageMessage=error?.name==='AbortError'?'이미지 공유를 취소했어요. 준비된 이미지는 다시 저장·공유할 수 있어요.':'이미지 공유를 지원하지 않는 환경이에요. 이미지 저장을 이용해 주세요.';paintShareState();}}
    }
    const controller={actor:owner,update(next){clearCopyPreview();if(!authorized(next)||next.actor.uid!==owner){dispose(host,{forget:true});return;}const changedScope=next.config.teamKey!==teamKey||(next.recordOwnerUid||owner)!==recordOwner||!!next.readOnly!==!!currentEnv.readOnly;currentEnv=next;if(changedScope){if(off){try{off();}catch(error){}off=null;}epoch++;teamKey=next.config.teamKey;recordOwner=next.recordOwnerUid||owner;copied=false;render();subscribe();}else{paintMetrics();paintStatus();}},dispose(options){clearCopyPreview();invalidateImages();stopped=true;epoch++;if(off){try{off();}catch(error){}off=null;}if(options?.forget)for(const key of drafts.keys())if(key.startsWith(owner+'|'))drafts.delete(key);host.replaceChildren();}};
    sessions.set(host,controller);render();subscribe();return controller;
  }
  function update(host,env){return mount(host,env);}
  function dispose(host,options){const session=sessions.get(host);if(session){session.dispose(options);sessions.delete(host);}else if(host)host.replaceChildren();}
  function forgetActor(uid){for(const key of drafts.keys())if(key.startsWith(String(uid)+'|'))drafts.delete(key);}
  root.PresenceWeeklyCatchup={mount,update,dispose,forgetActor};
})(typeof window==='undefined'?globalThis:window);

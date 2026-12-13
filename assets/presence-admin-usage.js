(function (global) {
  'use strict';

  // Operational counts only: never inspect form values, free text, URLs or device identifiers.
  var FEATURES = Object.freeze({
    home:'홈',tlhome:'TL 홈',teamweeklyrecap:'우리팀 주간리캡',today:'오늘 실행',
    sale:'세일즈',recaplab:'리캡센터',recruitdaily:'리쿠르팅',comp:'컴페티션',perf:'이번달 목표',
    notice:'공지',kakao:'카톡방',net:'네트워킹',act:'액티비티',wins:'Wins',hall:'명예의 전당',
    manual:'매뉴얼',obj:'Objection',training:'트레이닝 가이드',cod:'COD',callback:'콜백싯 작성법',
    topics:'토픽자료',petshop:'아바타',recap:'리캡 자료',calling:'리쿠르팅 관리',
    leaderhit:'리더힛 계산기',cbjournal:'콜백싯',meeting:'미팅룸',field:'필드도구',
    sites:'사이트 관리',daily:'일일 결과',events:'기념일 관리',survey:'설문 관리',
    eventsurvey:'참여조사',gsheet:'개발 연동',salesmgr:'팀 세일즈관리',contacts:'팀원 연락처',
    teamtree:'팀트리',setupkit:'셋업 비서',rejectnote:'리젝노트',admin:'관리',
    peoplehub:'People',corevalues:'코어밸류',journey:'성장 여정',oneonone:'1:1',
    adminusage:'이용 통계',hubic:'외부 IC 매니저 열기',hubsetup:'외부 셋업 도구 열기',
    adminhome:'관리자 홈',profithub:'성과 요약',learnhub:'성장 홈',tlmanager:'TL Manager',
    dailyfeedback:'데일리 피드백',networkalbum:'네트워킹 사진',activityalbum:'팀활동 사진',
    codbasic:'COD 기초',sitesbasic:'사이트 기초',promotioncampaign:'프로모션',garden:'팀 정원'
  });
  var IDLE = 30 * 60 * 1000, DEBOUNCE = 30000, HEARTBEAT = 60000, CAP = 2000;
  var tracker = null, mounted = new Map();
  var timestamp = function () { return {'.sv':'timestamp'}; };
  var increment = function (n) { return {'.sv':{increment:n}}; };
  function dayOf(t) {
    return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(t));
  }
  function dayIndex(t) { return Math.floor((t+32400000)/86400000); }
  function dayKey(t) { return String(dayIndex(t)); }
  function datesFor(days,now) {
    var d=dayOf(now),end=Date.parse(d+'T00:00:00+09:00'),out=[];
    for(var i=days-1;i>=0;i--)out.push(dayOf(end-i*86400000));
    return out;
  }
  function validUid(uid) { return typeof uid==='string' && /^[A-Za-z0-9_-]{1,128}$/.test(uid); }
  function key() {
    try { return global.crypto.randomUUID().replace(/-/g,''); }
    catch (_) { return 's'+Date.now().toString(36)+Math.random().toString(36).slice(2,14); }
  }
  function createTracker(env) {
    env=env||{};
    var actor=env.actor,uid=actor&&actor.uid,clock=env.now||Date.now,store=env.storage;
    var timer=null,busy=false,stopped=false,lastWrite=0,current='',deferred='',memory=null,pending=new Map();
    function active() {
      var a;
      try { a=typeof env.getActor==='function'?env.getActor():null; }
      catch (_) { return false; }
      return !stopped&&validUid(uid)&&a&&a.uid===uid&&a.status==='active'&&
        !(a.test||a.obs||a.serviceAccount||a.excludeFromRoster)&&(!env.canTrack||env.canTrack(a)===true);
    }
    function loadLocal() {
      try { var raw=store&&store.getItem('presence_usage_v1_'+uid);return raw?JSON.parse(raw):memory; }
      catch (_) { return memory; }
    }
    function saveLocal(s) {
      memory=s;
      try { if(store)store.setItem('presence_usage_v1_'+uid,JSON.stringify(s)); } catch (_) {}
    }
    function session(now) {
      var s=loadLocal(),day=dayKey(now);
      if(!s||s.v!==1||!/^[A-Za-z0-9_-]{8,64}$/.test(s.sid||'')||s.day!==day||
        !Number.isFinite(s.lastActivity)||now-s.lastActivity>=IDLE||now<s.lastActivity-10000) {
        s={v:1,sid:key(),day:day,lastActivity:now,featureAt:{},newVisit:true};
      }
      s.featureAt=s.featureAt&&typeof s.featureAt==='object'?s.featureAt:{};
      s.lastActivity=now;saveLocal(s);return s;
    }
    function enqueue(s,feature) {
      var path='presenceUsageDays/'+s.day+'/'+uid+'/'+s.sid;
      var row=pending.get(path)||{path:path,sid:s.sid,day:s.day,pages:0,features:{}};
      if(s.newVisit){row.first=true;delete s.newVisit;saveLocal(s);}
      if(feature&&row.pages<CAP){row.pages++;row.features[feature]=Math.min(CAP,(row.features[feature]||0)+1);}
      pending.set(path,row);
    }
    function schedule() {
      if(timer||busy||!active()||!pending.size)return;
      var wait=Math.max(0,HEARTBEAT-(clock()-lastWrite));
      timer=(env.setTimeout||global.setTimeout)(function(){timer=null;flush();},wait);
    }
    async function flush() {
      if(!active()||busy||!pending.size||!env.db||typeof env.db.update!=='function')return;
      busy=true;lastWrite=clock();
      var batch=Array.from(pending.values());pending.clear();
      try {
        for(var row of batch) {
          if(!active())break;
          // Do not write a previous day's queued counts under a fresh server timestamp.
          if(row.day!==dayKey(clock()))continue;
          var patch={v:1,dayIndex:Number(row.day),lastSeen:timestamp(),pageViews:increment(row.pages)};
          if(row.first)patch.firstSeen=timestamp();
          Object.keys(row.features).forEach(function(f){if(Object.hasOwn(FEATURES,f))patch['features/'+f]=increment(row.features[f]);});
          // Firebase queues this atomic update when offline; do not add a timeout/retry that could double-count it.
          await env.db.update(row.path,patch);
          if(!active())break;
        }
      } catch (_) {
        // Analytics is optional. A denied or unavailable write must never block navigation or forms.
      } finally { busy=false;if(active())schedule(); }
    }
    function trackFeature(feature) {
      if(!active()||!Object.hasOwn(FEATURES,feature))return false;
      if(env.isVisible&&env.isVisible()===false){deferred=feature;return false;}
      deferred='';
      var now=clock(),s=session(now),last=Number(s.featureAt[feature])||0;current=feature;
      if(last&&now-last<DEBOUNCE)return false;
      s.featureAt[feature]=now;saveLocal(s);enqueue(s,feature);schedule();return true;
    }
    function activity() {
      if(!active()||(env.isVisible&&env.isVisible()===false))return;
      if(deferred){trackFeature(deferred);return;}
      var now=clock(),old=loadLocal();
      if(old&&now-old.lastActivity<1000)return;
      var s=session(now);
      if(!old||s.sid!==old.sid){if(current)trackFeature(current);else{enqueue(s);schedule();}}
      else if(now-lastWrite>=HEARTBEAT){enqueue(s);schedule();}
    }
    function stop() {
      stopped=true;pending.clear();
      if(timer)(env.clearTimeout||global.clearTimeout)(timer);timer=null;
    }
    return Object.freeze({trackFeature:trackFeature,activity:activity,flush:flush,stop:stop,isActive:active});
  }
  function start(env) {
    env=env||{};
    if(tracker&&tracker.uid===env.actor?.uid&&tracker.api.isActive())return tracker.api;
    stop();
    var storage=null;try{storage=global.localStorage;}catch(_){}
    var api=createTracker(Object.assign({storage:storage,isVisible:function(){return !global.document?.hidden;}},env));
    if(!api.isActive())return null;
    var handler=function(e){if(e.isTrusted)api.activity();},visibility=function(){if(global.document.hidden)api.flush();else api.activity();};
    global.document?.addEventListener('pointerdown',handler,{capture:true,passive:true});
    global.document?.addEventListener('keydown',handler,{capture:true,passive:true});
    global.document?.addEventListener('visibilitychange',visibility);
    tracker={uid:env.actor.uid,api:api,handler:handler,visibility:visibility};return api;
  }
  function stop() {
    if(tracker){tracker.api.stop();global.document?.removeEventListener('pointerdown',tracker.handler,true);
      global.document?.removeEventListener('keydown',tracker.handler,true);global.document?.removeEventListener('visibilitychange',tracker.visibility);tracker=null;}
    Array.from(mounted.keys()).forEach(unmount);
  }
  function trackFeature(feature) { return tracker?tracker.api.trackFeature(feature):false; }
  function esc(v) { return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
  function number(n) { return Number(n||0).toLocaleString('ko-KR'); }
  function authorized(env) {
    try { var a=env.getActor?.(),trusted=typeof global.PresenceAdminAccess?.isAdmin==='function'?global.PresenceAdminAccess.isAdmin(a)===true:!!a&&a.uid==='admin';return !!a&&trusted&&!global.__previewRole&&!global.__adminOff&&a.status==='active'&&a.uid===env.actor?.uid&&env.isAdmin?.(a)===true; }
    catch (_) { return false; }
  }
  function safeCount(v) { return Number.isSafeInteger(v)&&v>=0&&v<=CAP?v:0; }
  function usersOf(env) { try { return typeof env.getUsers==='function'?env.getUsers():(env.users||{}); } catch (_) { return {}; } }
  function eligible(user){
    return !!user&&user.status==='active'&&!user.test&&!user.isTest&&!user.isTestBot&&!user.obs&&!user.serviceAccount&&!user.excludeFromRoster&&
      ![user.id,user.name].some(v=>/^(testbot|테스트봇|테스터|tester|test[123]$)/i.test(String(v||'').replace(/\s/g,'')));
  }
  function aggregate(data,days,users,filter={}) {
    var people=Object.entries(users||{}).filter(([uid,u])=>validUid(uid)&&eligible(u)&&(!filter.person||uid===filter.person)&&(!filter.role||u.role===filter.role)&&(!filter.team||u.team===filter.team)).map(([uid,u])=>({...u,uid})),uids=new Set(people.map(u=>u.uid));
    var allowed=new Set(days),byUid=Object.create(null),daily=days.map(d=>({date:d,sessions:0,pages:0,active:0})),byDay={};
    var hours=Array(24).fill(0),fallback=0;
    daily.forEach(function(d){byDay[d.date]=d;});
    Object.keys(data||{}).filter(function(d){return allowed.has(d);}).forEach(function(day){
      Object.keys(data[day]||{}).forEach(function(uid){if(!validUid(uid)||!uids.has(uid))return;
        Object.values(data[day][uid]||{}).forEach(function(s){
          if(!s||s.v!==1||s.dayIndex!==dayIndex(Date.parse(day+'T00:00:00+09:00'))||!Number.isFinite(s.lastSeen)||dayIndex(s.lastSeen)!==s.dayIndex)return;
          var known=Number.isFinite(s.firstSeen)&&s.firstSeen<=s.lastSeen&&dayIndex(s.firstSeen)===s.dayIndex;
          var start=known?s.firstSeen:s.lastSeen,hour=new Date(start+32400000).getUTCHours();
          if(filter.hour!=null&&filter.hour!==''&&hour!==Number(filter.hour))return;
          if(filter.feature&&(!Object.hasOwn(FEATURES,filter.feature)||!safeCount(s.features?.[filter.feature])))return;
          var row=byUid[uid]||(byUid[uid]={uid:uid,sessions:0,pages:0,lastSeen:0,features:{},hours:Array(24).fill(0),visits:[]}),pages=safeCount(s.pageViews);
          if(!row.dayCounts?.[day])byDay[day].active++;
          hours[hour]++;row.hours[hour]++;if(!known)fallback++;
          row.visits.push({day,start,known,pages,features:Object.keys(s.features||{}).filter(f=>Object.hasOwn(FEATURES,f)&&safeCount(s.features[f]))});
          row.sessions++;row.pages+=pages;row.lastSeen=Math.max(row.lastSeen,s.lastSeen);row.dayCounts=row.dayCounts||{};row.dayCounts[day]=(row.dayCounts[day]||0)+1;byDay[day].sessions++;byDay[day].pages+=pages;
          Object.keys(s.features||{}).forEach(function(f){if(Object.hasOwn(FEATURES,f))row.features[f]=(row.features[f]||0)+safeCount(s.features[f]);});
        });
      });
    });
    var seen=new Set();people.forEach(function(u){seen.add(u.uid);var r=byUid[u.uid]||(byUid[u.uid]={uid:u.uid,sessions:0,pages:0,lastSeen:0,features:{}});r.name=u.name||'이름 확인 필요';r.role=u.role||'';r.daily=days.map(function(d){return {date:d,sessions:r.dayCounts?.[d]||0};});r.visitDays=r.daily.filter(function(d){return d.sessions>0;}).length;delete r.dayCounts;});
    var rows=Object.values(byUid).filter(function(r){return seen.has(r.uid);});
    rows.forEach(r=>{r.hours=r.hours||Array(24).fill(0);r.visits=(r.visits||[]).sort((a,b)=>b.start-a.start);r.team=users[r.uid].team||'';});
    rows.sort(function(a,b){return b.sessions-a.sessions||b.pages-a.pages||String(a.name).localeCompare(String(b.name),'ko');});
    var features={},sessions=0,pages=0;rows.forEach(function(r){sessions+=r.sessions;pages+=r.pages;Object.keys(r.features).forEach(function(f){features[f]=(features[f]||0)+r.features[f];});});
    return {rows,daily,features,sessions,pages,hours,fallback,active:rows.filter(r=>r.sessions>0).length};
  }
  function bars(features) {
    var rows=Object.entries(features||{}).filter(function(x){return x[1]>0&&Object.hasOwn(FEATURES,x[0]);}).sort(function(a,b){return b[1]-a[1]||a[0].localeCompare(b[0]);}),max=rows[0]?.[1]||1;
    function list(items){return '<ul class="pau-features">'+items.map(function(x){return '<li><div><span>'+esc(FEATURES[x[0]])+'</span><strong>'+number(x[1])+'회</strong></div><span class="pau-bar" aria-hidden="true"><i style="width:'+Math.round(x[1]/max*100)+'%"></i></span></li>';}).join('')+'</ul>';}
    return rows.length?list(rows.slice(0,6))+(rows.length>6?'<details class="pau-more"><summary>다른 기능 '+number(rows.length-6)+'개 보기</summary>'+list(rows.slice(6))+'</details>':''):'<p class="pau-empty">이 기간에 기록된 기능 진입이 없습니다.</p>';
  }
  function chart(daily) {
    var step=daily.length>14?7:1,groups=[];
    for(var i=0;i<daily.length;i+=step){var part=daily.slice(i,i+step);groups.push({label:part[0].date.slice(5).replace('-','/')+(part.length>1?'–'+part.at(-1).date.slice(5).replace('-','/') : ''),value:part.reduce(function(n,d){return n+d.sessions;},0)});}
    var max=Math.max(1,...groups.map(function(g){return g.value;}));
    var labelEvery=groups.length>7?Math.ceil(groups.length/5):1;
    return '<div class="pau-chart-scroll" role="region" aria-label="접속 흐름 그래프 · 좁은 화면에서 좌우로 이동해 전체 기간 확인" tabindex="0"><ol class="pau-chart'+(groups.length>7?' pau-chart-long':'')+'" aria-label="'+(step===1?'일별':'기간별')+' 접속 회차">'+groups.map(function(g,index){return '<li aria-label="'+esc(g.label)+' · '+number(g.value)+'회"><strong>'+number(g.value)+'</strong><span class="pau-chart-track" aria-hidden="true"><i style="height:'+Math.max(2,g.value/max*100)+'%"></i></span><span aria-hidden="true">'+(index%labelEvery===0?esc(g.label.split('–')[0]):'')+'</span></li>';}).join('')+'</ol></div>';
  }
  function lastSeen(t) { return t?new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(t)):'기록 없음'; }
  function personLabel(row,rows) {
    var same=rows.filter(function(r){return r.name===row.name;}).sort(function(a,b){return a.uid.localeCompare(b.uid);});
    return row.name+(row.role?' · '+row.role:'')+(same.length>1?' · '+(same.findIndex(function(r){return r.uid===row.uid;})+1):'');
  }
  function visitorsHTML(rows,selectedUid,loading,expanded) {
    var visitors=rows.filter(function(r){return r.sessions>0;}),max=visitors[0]?.sessions||1;
    if(!visitors.length)return '<p class="pau-empty">'+(loading?'방문 기록을 정리하고 있어요.':'선택한 기간에 기록된 방문자가 아직 없습니다.')+'</p>';
    function list(items,offset){return '<ol class="pau-visitors" start="'+(offset+1)+'">'+items.map(function(r,i){return '<li><button type="button" data-pau-person="'+esc(r.uid)+'" aria-pressed="'+(selectedUid===r.uid)+'"><span class="pau-visit-rank" aria-hidden="true">'+(offset+i+1)+'</span><span class="pau-visitor-info"><strong>'+esc(personLabel(r,rows))+'</strong><span>접속 '+number(r.sessions)+'회 <i aria-hidden="true">·</i> 방문 '+number(r.visitDays)+'일</span><span class="pau-bar" aria-hidden="true"><i style="width:'+Math.max(1,Math.round(r.sessions/max*100))+'%"></i></span></span><span class="pau-visit-arrow" aria-hidden="true">↗</span></button></li>';}).join('')+'</ol>';}
    return list(visitors.slice(0,5),0)+(visitors.length>5?'<details class="pau-more" '+(expanded?'open':'')+'><summary>방문자 '+number(visitors.length-5)+'명 더 보기</summary>'+list(visitors.slice(5),5)+'</details>':'');
  }
  function visitTrendHTML(row,dates,selectedDate,rows,loading) {
    if(loading)return '<div class="pau-visit-loading" aria-busy="true"><p class="pau-empty">날짜별 방문 기록을 불러오고 있어요.</p></div>';
    if(!row)return '<p class="pau-empty">팀원 정보가 연결되면 이름별 방문 추이를 확인할 수 있어요.</p>';
    var daily=row.daily||dates.map(function(d){return {date:d,sessions:0};}),picked=daily.find(function(d){return d.date===selectedDate;})||daily.at(-1),index=Math.max(0,daily.indexOf(picked)),rawMax=Math.max(0,...daily.map(function(d){return d.sessions;}));
    var power=Math.pow(10,Math.floor(Math.log10(rawMax||1))),fraction=(rawMax||1)/power,top=Math.max(1,(fraction<=1?1:fraction<=2?2:fraction<=5?5:10)*power),ticks=Array.from(new Set([top,Math.floor(top/2),0]));
    var points=daily.map(function(d,i){return {x:daily.length===1?300:i/(daily.length-1)*600,y:176-d.sessions/top*168};}),path=points.map(function(p,i){return (i?'L':'M')+p.x.toFixed(2)+' '+p.y.toFixed(2);}).join(' '),mark=points[index];
    var labelIndexes=Array.from(new Set([0,Math.floor((daily.length-1)/2),daily.length-1]));
    return '<div class="pau-visit-summary"><strong>'+esc(row.name)+'</strong><span>접속 '+number(row.sessions)+'회 · 방문 '+number(row.visitDays)+'일</span></div>'+
      (!row.sessions?'<p class="pau-zero-note">이 기간에 기록된 접속이 없습니다. 기록 수집 전 이용은 포함되지 않아요.</p>':'')+
      '<figure class="pau-line-figure" aria-label="'+esc(personLabel(row,rows))+' · 날짜별 접속 횟수"><figcaption>일별 접속 횟수 <span>단위: 회 · 한국시간</span></figcaption><div class="pau-line-layout"><div class="pau-line-y" aria-hidden="true" style="width:'+Math.max(16,number(top).length*7)+'px">'+ticks.map(function(n){return '<span style="top:'+(176-n/top*168)+'px">'+number(n)+'</span>';}).join('')+'</div><div class="pau-line-plot"><svg viewBox="0 0 600 184" preserveAspectRatio="none" role="img" aria-label="'+esc(row.name)+'님의 '+dates.length+'일간 접속 추이 · 아래 날짜 선택과 표에서 정확한 수치 확인"><title>'+esc(row.name)+' · 일별 접속 횟수</title>'+ticks.map(function(n){var y=176-n/top*168;return '<line class="pau-line-grid" x1="0" y1="'+y+'" x2="600" y2="'+y+'"/>';}).join('')+'<path class="pau-line-area" d="'+path+' L'+points.at(-1).x+' 176 L'+points[0].x+' 176 Z"/><path class="pau-line-path" d="'+path+'"/><line class="pau-line-marker" x1="'+mark.x+'" y1="0" x2="'+mark.x+'" y2="180"/></svg><span class="pau-line-point" aria-hidden="true" style="left:'+(mark.x/6)+'%;top:'+mark.y+'px"></span><div class="pau-line-x" aria-hidden="true">'+labelIndexes.map(function(i){return '<span style="left:'+(daily.length===1?50:i/(daily.length-1)*100)+'%"'+(i===0?' class="is-first"':i===daily.length-1?' class="is-last"':'')+'>'+esc(daily[i].date.slice(5).replace('-','/'))+'</span>';}).join('')+'</div></div></div></figure>'+
      '<div class="pau-day-inspector"><label>날짜별 확인<select data-pau-visit-day aria-label="방문 기록을 확인할 날짜">'+daily.map(function(d){return '<option value="'+d.date+'" '+(d.date===picked.date?'selected':'')+'>'+esc(d.date.replace(/-/g,'.'))+' · '+number(d.sessions)+'회</option>';}).join('')+'</select></label><output aria-live="polite"><time datetime="'+picked.date+'">'+esc(picked.date.slice(5).replace('-','/'))+'</time><strong>'+number(picked.sessions)+'<small>회</small></strong></output></div>'+
      '<details class="pau-more pau-visit-table"><summary>날짜별 정확한 수치 보기</summary><div class="pau-visit-table-scroll" role="region" aria-label="날짜별 접속 횟수 표" tabindex="0"><table><caption>'+esc(personLabel(row,rows))+' · '+esc(dates[0])+' ~ '+esc(dates.at(-1))+'</caption><thead><tr><th scope="col">날짜</th><th scope="col">접속 횟수</th></tr></thead><tbody>'+daily.map(function(d){return '<tr><th scope="row">'+d.date+'</th><td>'+number(d.sessions)+'회</td></tr>';}).join('')+'</tbody></table></div></details>';
  }
  function fmtDate(d){return d.slice(5).replace('-','.');}
  function clock(t){return new Date(t+32400000).toISOString().slice(11,16);}
  function hourText(h){return String(h).padStart(2,'0')+'시';}
  function peak(hours){
    const high=Math.max(...hours);
    if(!high)return '—';
    const indices=hours.flatMap((n,h)=>n===high?[h]:[]);
    return hourText(indices[0])+(indices.length>1?' 외 '+(indices.length-1)+'개':'');
  }
  function choices(options,selected){
    return options.map(([value,text])=>`<option value="${esc(value)}" ${String(value)===selected?'selected':''}>${esc(text)}</option>`).join('');
  }
  function filterBar(s,roster,dates){
    const f=s.filters, people=Object.values(roster);
    const options=(k,label,opts)=>`<label>${label}<select data-usage-filter="${k}">${choices([['','전체'],...opts],f[k])}</select></label>`;
    const values=key=>[...new Set(people.map(u=>u[key]).filter(Boolean))].sort().map(v=>[v,v]);
    const count=Object.values(f).filter(Boolean).length;
    const names=people.filter(u=>(!f.team||f.team===u.team)&&(!f.role||f.role===u.role)).sort((a,b)=>a.name.localeCompare(b.name,'ko'));
    return `<div class="pau-toolbar">
      <div class="pau-filters" role="group" aria-label="조회 기간">${[1,7,30,90].map(n=>`<button type="button" data-pau-days="${n}" aria-pressed="${n===s.days}">${n===1?'오늘':n+'일'}</button>`).join('')}</div>
      <div class="pau-actions"><button type="button" data-usage-expand aria-expanded="${s.advanced}" aria-controls="usage-options">${s.advanced?'기본 보기':'상세 필터'}${count?' · '+count:''}</button>
      <button type="button" data-pau-reload ${s.loading?'disabled':''}>새로고침</button></div></div>
      ${s.advanced?`<section class="pau-options" id="usage-options" aria-label="조회 조건">
      ${options('team','팀',values('team'))}${options('role','직급',values('role'))}
      ${options('person','팀원',names.map(u=>[u.uid,personLabel(u,people)]))}
      ${options('day','날짜',dates.slice().reverse().map(d=>[d,d.replaceAll('-','.')]))}
      ${options('hour','시간대',Array.from({length:24},(_,h)=>[h,hourText(h)+' ~ '+hourText(h+1)]))}
      ${options('feature','이용한 기능',Object.entries(FEATURES).sort((a,b)=>a[1].localeCompare(b[1],'ko')))}
      <footer><span>${f.feature?'선택한 기능을 열었던 방문과 그때 함께 사용한 기능을 표시합니다.':'선택한 조건을 모든 그래프와 표에 적용합니다.'}</span><button type="button" data-usage-clear>조건 초기화</button></footer></section>`:''}`;
  }
  function dailyGraph(view,s){
    const rows=view.daily,day=rows.find(d=>d.date===s.highlight)||rows.at(-1);
    const max=Math.max(1,...rows.map(d=>d.sessions)),mid=Math.ceil(max/2);
    const at=i=>rows.length===1?300:i/(rows.length-1)*600;
    const y=n=>148-134*n/max;
    const labels=[...new Set([0,Math.floor((rows.length-1)/2),rows.length-1])];
    const path=k=>rows.map((d,i)=>(i?'L':'M')+at(i).toFixed(2)+' '+y(d[k]).toFixed(2)).join(' ');
    const ix=rows.indexOf(day);
    const dailyTable=rows.map(d=>`<tr><th scope="row">${fmtDate(d.date)}</th><td>${number(d.active)}명</td><td>${number(d.sessions)}회</td><td>${number(d.pages)}회</td></tr>`).join('');
    return `<section class="pau-card pau-flow"><div class="pau-title"><h3>일별 방문</h3><div class="pau-key"><span>방문자</span><span>방문 횟수</span></div></div>
      <div class="pau-graph" data-usage-daily>
        ${[...new Set([max,mid,0])].map(n=>`<span class="pau-y" style="top:${y(n)}px">${number(n)}</span>`).join('')}
        <svg viewBox="0 0 600 156" preserveAspectRatio="none" role="img" aria-label="일별 순방문자와 방문 횟수. 자세한 값은 일별 수치 표에서 확인할 수 있습니다.">
        ${[max,mid,0].map(n=>`<path class="pau-hair" d="M0 ${y(n)}H600"/>`).join('')}
        ${rows.length>1?`<path fill="#e3efe7" d="${path('sessions')} L600 148H0Z"/><path d="${path('sessions')}" class="pau-total-line"/><path d="${path('active')}" class="pau-user-line"/>`:''}
        <path class="pau-hair" d="M${at(ix)} 5V148" stroke-dasharray="3 3"/></svg>
        ${['sessions','active'].map(k=>`<i class="pau-dot ${k}" style="left:${at(ix)/6}%;top:${y(day[k])}px"></i>`).join('')}
        <div class="pau-axis">${labels.map(i=>`<span>${fmtDate(rows[i].date)}</span>`).join('')}</div>
      </div>
      <div class="pau-readout"><select aria-label="일별 방문 확인" data-usage-date>${choices(rows.map(d=>[d.date,fmtDate(d.date)]),day.date)}</select><strong>${number(day.active)}명</strong><strong>${number(day.sessions)}회</strong></div>
      <details class="pau-more pau-numbers"><summary>일별 수치 보기</summary><table><thead><tr><th>날짜</th><th>방문자</th><th>방문</th><th>기능</th></tr></thead><tbody>${dailyTable}</tbody></table></details>
    </section>`;
  }
  function hoursHTML(view){
    const max=Math.max(1,...view.hours);
    const buckets=view.hours.map((n,h)=>`<li title="${hourText(h)} · ${n}회" aria-label="${hourText(h)} · ${n}회"><i class="${n===max?'peak':''}" style="height:${100*n/max}%"></i></li>`).join('');
    return `<section class="pau-card pau-hours"><div class="pau-title"><h3>주요 방문 시간대</h3><b>${peak(view.hours)}</b></div>
      <ol aria-label="한국시간 기준 시간별 방문 횟수">${buckets}</ol>
      <div class="pau-axis"><span>00시</span><span>06시</span><span>12시</span><span>18시</span><span>24시</span></div>
      <p class="pau-caption">${view.sessions?'시간당 최다 '+number(max)+'회':'기록된 방문이 없습니다.'}${view.fallback?' · '+number(view.fallback)+'회는 시작 기록이 없어 마지막 활동 시각 기준입니다.':' · 방문 시작 시각 기준'}</p>
      <details class="pau-more"><summary>시간별 수치 보기</summary><div class="pau-hour-detail">${view.hours.map((n,h)=>`<button data-usage-hour="${h}">${hourText(h)} <b>${n}회</b></button>`).join('')}</div></details></section>`;
  }
  function accountList(rows){
    return `<section class="pau-card pau-members"><div class="pau-title"><h3>팀원별 이용</h3><span>${rows.length}명</span></div>
      ${rows.map(r=>`<details class="pau-person"><summary>
        <span class="pau-person-identity"><span class="pau-avatar" aria-hidden="true">${esc(Array.from(r.name)[0]||'P')}</span><span class="pau-person-name"><strong>${esc(r.name)}</strong><small>${esc([r.team,r.role].filter(Boolean).join(' · '))}</small></span></span>
        <span class="pau-person-count"><small>방문</small><strong>${number(r.sessions)}<em>회</em></strong></span>
        <span class="pau-person-count"><small>기능 조회</small><strong>${number(r.pages)}<em>회</em></strong></span>
        <span class="pau-person-last"><small>최근 활동</small><span>${esc(lastSeen(r.lastSeen))}</span></span><span class="pau-caret" aria-hidden="true">⌄</span></summary>
        <div class="pau-person-detail"><p>${r.visitDays}일 방문 · 주요 시간대 ${peak(r.hours)}</p>${bars(r.features)}
        ${r.visits.length?`<details class="pau-more"><summary>방문 기록 ${number(r.sessions)}건</summary><ul class="pau-log">${r.visits.map(v=>`<li><strong>${fmtDate(v.day)} ${clock(v.start)} ${v.known?'방문':'마지막 활동'}</strong><span>${esc(v.features.map(f=>FEATURES[f]).join(' · '))||'기능 기록 없음'}</span></li>`).join('')}</ul></details>`:''}</div></details>`).join('')||'<p class="pau-empty">조건에 맞는 팀원이 없습니다.</p>'}</section>`;
  }
  function render(s) {
    if(!authorized(s.env)){unmount(s.host);return;}
    const roster=Object.create(null);
    for(const [uid,u] of Object.entries(usersOf(s.env)||{})){
      if(!eligible(u)||!validUid(uid))continue;
      roster[uid]={uid,status:u.status,name:u.name||'이름 확인 필요',role:u.role||'',team:s.env.getTeam?.({...u,uid})||u.teamName||'Presence'};
    }
    const dates=s.dates||datesFor(s.days,Date.now()), f=s.filters;
    const days=f.day&&dates.includes(f.day)?[f.day]:dates;
    const view=aggregate(s.data,days,roster,f),rows=view.rows;
    const selected=rows.find(r=>r.uid===s.selectedUid)||rows[0];
    if(selected&&!s.loading&&!s.error)s.selectedUid=selected.uid;
    if(!days.includes(s.selectedDate))s.selectedDate=days.at(-1);
    const status=s.loading?'이용 기록을 불러오는 중입니다.':s.error?'이용 기록을 불러오지 못했습니다. 새로고침해 주세요.':s.partial?'일부 날짜를 불러오지 못했습니다. 새로고침해 주세요.':!view.sessions?'조건에 맞는 방문 기록이 없습니다.':'';
    const dateLabel=days.length===1?days[0]:days[0]+' — '+days.at(-1);
    const metric=(title,n,unit)=>`<article class="${n>=1000000?'pau-wide-count':n>=10000?'pau-large-count':''}"><span>${title}</span><strong>${s.error||s.loading?'—':number(n)}<small>${unit}</small></strong></article>`;
    s.host.classList.add('presence-admin-usage');
    s.host.innerHTML=`<header class="pau-head"><div class="pau-head-copy"><span class="pau-kicker">PRESENCE · ADMIN</span><h2>이용 통계</h2>
      <p>${dateLabel.replaceAll('-','.')} · 한국시간</p></div><img class="pau-room-art" src="assets/usage-room-320.webp" width="320" height="320" alt="" decoding="async"></header>
      ${filterBar(s,roster,dates)}
      <p role="status" class="pau-status">${esc(status)}</p>
      <div class="pau-metrics">${metric('방문자',view.active,'명')}${metric('방문 횟수',view.sessions,'회')}${metric('기능 조회',view.pages,'회')}</div>
      ${s.loading||s.error?'':`<div class="pau-overview">${dailyGraph(view,s)}${hoursHTML(view)}</div>
      <div class="pau-overview"><section class="pau-card pau-feature-card"><h3>자주 연 기능</h3>${bars(view.features)}</section>
      <section class="pau-card pau-visitor-card"><h3>방문이 잦은 팀원</h3>${visitorsHTML(rows,selected?.uid,false,s.visitorsExpanded)}</section></div>
      <details class="pau-card pau-detail-panel" ${s.detail?'open':''}><summary>팀원별 방문 추이</summary>
        <label class="pau-person-picker">팀원 선택<select data-pau-visit-person ${!rows.length?'disabled':''}>${choices(rows.map(r=>[r.uid,personLabel(r,rows)+(r.sessions?'':' · 기록 없음')]),selected?.uid)}</select></label>
        ${visitTrendHTML(selected,days,s.selectedDate,rows,false)}
        ${selected?.sessions?`<p class="pau-caption">주요 시간대 ${peak(selected.hours)} · 최근 활동 ${esc(lastSeen(selected.lastSeen))}</p>${bars(selected.features)}`:''}
      </details>
      ${accountList(rows)}
      ${days.length>14?`<details class="pau-card pau-more"><summary>7일 단위 방문 합계</summary>${chart(view.daily)}</details>`:''}`}
      <footer class="pau-method"><details><summary>통계 집계 기준</summary>
      <p>현재 활동 중인 팀원의 로그인 후 워크북 이용만 집계합니다. 기간 내 같은 계정은 방문자 한 명으로 셉니다. 테스트봇과 미리보기는 제외합니다.</p>
      <p>30분 동안 활동이 없거나 한국시간으로 날짜가 바뀌면 다음 활동을 새 방문으로 셉니다. 같은 기능을 30초 안에 다시 열면 한 번만 셉니다. 입력 내용은 저장하지 않습니다.</p>
      <p>시작 기록이 없는 이전 방문은 마지막 활동 시각을 사용합니다. 기록 수집 전이거나 전송이 누락된 경우에도 0으로 표시될 수 있습니다.</p></details>
      ${s.env.back?'<button data-usage-back>관리자 홈으로</button>':''}</footer>`;
    const host=s.host;
    const focus=selector=>host.querySelector(selector)?.focus({preventScroll:true});
    const remember=()=>{s.detail=!!host.querySelector('.pau-detail-panel')?.open;s.visitorsExpanded=!!host.querySelector('.pau-visitor-card .pau-more')?.open;};
    host.onclick=function(e){
      if(!host.contains(e.target)||!authorized(s.env))return;
      const graph=e.target.closest('[data-usage-daily]');
      if(graph){
        const box=graph.getBoundingClientRect();
        const ratio=Math.max(0,Math.min(1,(e.clientX-box.left)/box.width));
        s.highlight=days[Math.round(ratio*(days.length-1))];
        remember();render(s);return;
      }
      const b=e.target.closest('button');if(!b)return;
      remember();
      if(b.dataset.pauDays){s.days=Number(b.dataset.pauDays);delete f.day;load(s);}
      else if(b.hasAttribute('data-pau-reload'))load(s);
      else if(b.hasAttribute('data-usage-expand')||b.hasAttribute('data-usage-clear')){
        s.advanced=b.hasAttribute('data-usage-expand')&&!s.advanced;
        if(!s.advanced){s.filters={};s.detail=false;s.selectedUid='';}
        render(s);focus('[data-usage-expand]');
      }else if(b.hasAttribute('data-usage-hour')){
        s.advanced=true;f.hour=b.dataset.usageHour;render(s);host.querySelector('.pau-toolbar').scrollIntoView({block:'center'});
      }else if(b.hasAttribute('data-usage-back'))s.env.back?.();
      else if(b.dataset.pauPerson){
        s.selectedUid=b.dataset.pauPerson;s.detail=true;render(s);
        focus('[data-pau-person="'+s.selectedUid+'"]');
        if(e.detail)host.querySelector('.pau-detail-panel').scrollIntoView({block:'center'});
      }
    };
    host.onchange=function(e){
      const t=e.target;if(!authorized(s.env))return;remember();
      if(t.dataset.usageFilter){
        const k=t.dataset.usageFilter;f[k]=t.value;
        if(k==='team'||k==='role')delete f.person;
        if(k==='person')s.selectedUid=t.value;
        render(s);focus('[data-usage-filter="'+k+'"]');
      }else if(t.hasAttribute('data-usage-date')){s.highlight=t.value;render(s);focus('[data-usage-date]');}
      else if(t.hasAttribute('data-pau-visit-person')){s.selectedUid=t.value;render(s);focus('[data-pau-visit-person]');}
      else if(t.hasAttribute('data-pau-visit-day')){s.selectedDate=t.value;render(s);focus('[data-pau-visit-day]');}
    };
  }
  async function load(s) {
    if(!authorized(s.env))return unmount(s.host);
    var ticket=++s.epoch,days=datesFor(s.days,Date.now()),data={},failed=0,index=0;
    s.dates=days;s.data={};s.loading=true;s.error=false;s.partial=false;render(s);
    function current(){return s.env&&authorized(s.env)&&s.epoch===ticket&&mounted.has(s.host);}
    async function worker(){while(index<days.length){if(!current())return;var day=days[index++];try{var value=await s.env.db.get('presenceUsageDays/'+dayKey(Date.parse(day+'T00:00:00+09:00')));if(!current())return;if(value&&typeof value==='object')data[day]=value;}catch(_){if(!current())return;failed++;}}}
    if(typeof s.env.db.getUsageDays==='function'){
      try{
        var values=await s.env.db.getUsageDays(dayKey(Date.parse(days[0]+'T00:00:00+09:00')),dayKey(Date.parse(days.at(-1)+'T00:00:00+09:00')));
        if(!current())return;
        days.forEach(function(day){var value=values?.[dayKey(Date.parse(day+'T00:00:00+09:00'))];if(value&&typeof value==='object')data[day]=value;});
      }catch(_){if(!current())return;failed=days.length;}
    }else await Promise.all(Array.from({length:Math.min(4,days.length)},worker));
    if(!authorized(s.env)||s.epoch!==ticket||!mounted.has(s.host))return;
    s.loading=false;s.error=failed===days.length;s.partial=failed>0&&!s.error;
    s.data=data;render(s);
  }
  function mount(host,env) {
    if(typeof host==='string')host=global.document?.getElementById(host);
    if(!host)return;
    unmount(host);
    if(!authorized(env||{})){host.replaceChildren();return;}
    var s={host:host,env:env,days:7,epoch:0,loading:false,data:{},filters:{},advanced:false,detail:false,selectedUid:'',selectedDate:''};mounted.set(host,s);load(s);
    return function(){unmount(host);};
  }
  function unmount(host) {var s=mounted.get(host);if(s){s.epoch++;s.data=null;s.env=null;mounted.delete(host);}if(host){host.onclick=null;host.onchange=null;host.replaceChildren();host.classList.remove('presence-admin-usage');}}
  var api=Object.freeze({refreshUsers:function(){for(const s of mounted.values())if(!s.loading)render(s);},start:start,stop:stop,trackFeature:trackFeature,mount:mount,unmount:unmount,features:FEATURES,
    createTracker:createTracker,aggregate:aggregate,datesFor:datesFor,dayOf:dayOf,dayIndex:dayIndex,dayKey:dayKey});
  global.PresenceAdminUsage=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);

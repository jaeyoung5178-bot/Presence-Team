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
    adminusage:'팀 이용 현황',hubic:'외부 IC 매니저 열기',hubsetup:'외부 셋업 도구 열기'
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
    var timer=null,busy=false,stopped=false,lastWrite=0,current='',memory=null,pending=new Map();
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
        s={v:1,sid:key(),day:day,lastActivity:now,featureAt:{}};
      }
      s.featureAt=s.featureAt&&typeof s.featureAt==='object'?s.featureAt:{};
      s.lastActivity=now;saveLocal(s);return s;
    }
    function enqueue(s,feature) {
      var path='presenceUsageDays/'+s.day+'/'+uid+'/'+s.sid;
      var row=pending.get(path)||{path:path,sid:s.sid,day:s.day,pages:0,features:{}};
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
      if(env.isVisible&&env.isVisible()===false)return false;
      var now=clock(),s=session(now),last=Number(s.featureAt[feature])||0;current=feature;
      if(last&&now-last<DEBOUNCE)return false;
      s.featureAt[feature]=now;saveLocal(s);enqueue(s,feature);schedule();return true;
    }
    function activity() {
      if(!active()||(env.isVisible&&env.isVisible()===false))return;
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
    var handler=function(e){if(e.isTrusted)api.activity();},visibility=function(){if(global.document.hidden)api.flush();};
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
  function aggregate(data,days,users) {
    var people=Object.entries(users||{}).filter(function(entry){return validUid(entry[0])&&entry[1]&&entry[1].status==='active'&&!entry[1].test&&!entry[1].obs&&!entry[1].serviceAccount&&!entry[1].excludeFromRoster;}).map(function(entry){return Object.assign({},entry[1],{uid:entry[0]});}),uids=new Set(people.map(function(u){return u.uid;}));
    var allowed=new Set(days),byUid={},daily=days.map(function(d){return {date:d,sessions:0,pages:0};}),byDay={};
    daily.forEach(function(d){byDay[d.date]=d;});
    Object.keys(data||{}).filter(function(d){return allowed.has(d);}).forEach(function(day){
      Object.keys(data[day]||{}).forEach(function(uid){if(!validUid(uid)||!uids.has(uid))return;
        Object.values(data[day][uid]||{}).forEach(function(s){
          if(!s||s.v!==1||s.dayIndex!==dayIndex(Date.parse(day+'T00:00:00+09:00'))||!Number.isFinite(s.lastSeen)||dayOf(s.lastSeen)!==day)return;
          var row=byUid[uid]||(byUid[uid]={uid:uid,sessions:0,pages:0,lastSeen:0,features:{}}),pages=safeCount(s.pageViews);
          row.sessions++;row.pages+=pages;row.lastSeen=Math.max(row.lastSeen,s.lastSeen);row.dayCounts=row.dayCounts||{};row.dayCounts[day]=(row.dayCounts[day]||0)+1;byDay[day].sessions++;byDay[day].pages+=pages;
          Object.keys(s.features||{}).forEach(function(f){if(Object.hasOwn(FEATURES,f))row.features[f]=(row.features[f]||0)+safeCount(s.features[f]);});
        });
      });
    });
    var seen=new Set();people.forEach(function(u){seen.add(u.uid);var r=byUid[u.uid]||(byUid[u.uid]={uid:u.uid,sessions:0,pages:0,lastSeen:0,features:{}});r.name=u.name||'이름 확인 필요';r.role=u.role||'';r.daily=days.map(function(d){return {date:d,sessions:r.dayCounts?.[d]||0};});r.visitDays=r.daily.filter(function(d){return d.sessions>0;}).length;delete r.dayCounts;});
    var rows=Object.values(byUid).filter(function(r){return seen.has(r.uid);});
    rows.sort(function(a,b){return b.sessions-a.sessions||b.pages-a.pages||String(a.name).localeCompare(String(b.name),'ko');});
    var features={},sessions=0,pages=0;rows.forEach(function(r){sessions+=r.sessions;pages+=r.pages;Object.keys(r.features).forEach(function(f){features[f]=(features[f]||0)+r.features[f];});});
    return {rows:rows,daily:daily,features:features,sessions:sessions,pages:pages,active:rows.filter(function(r){return r.sessions>0;}).length};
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
  function render(s) {
    if(!authorized(s.env)){unmount(s.host);return;}
    var dates=datesFor(s.days,Date.now()),view=s.view||aggregate({},dates,usersOf(s.env)),rows=view.rows,selected=rows.find(function(r){return r.uid===s.selectedUid;})||rows.find(function(r){return r.sessions>0;})||rows[0];
    if(selected&&!s.loading&&!s.error)s.selectedUid=selected.uid;
    if(!dates.includes(s.selectedDate))s.selectedDate=dates.at(-1);
    s.host.classList.add('presence-admin-usage');
    s.host.innerHTML='<header class="pau-head"><div class="pau-head-copy"><span class="pau-kicker">PRESENCE · DATA ROOM</span><span class="pau-private"><i aria-hidden="true"></i>대표 전용</span><h2>팀 이용 현황</h2><p>우리 팀의 발걸음이 모이는 곳.<br>누가, 언제, 무엇을 이용했는지 살펴보세요.</p></div><img class="pau-room-art" src="assets/usage-room-320.webp" srcset="assets/usage-room-320.webp 320w, assets/usage-room-640.webp 640w" sizes="(max-width:650px) 140px, 260px" width="320" height="320" alt="" decoding="async"></header>'+
      '<div class="pau-toolbar"><div class="pau-filters" aria-label="조회 기간">'+[7,30,90].map(function(n){return '<button type="button" data-pau-days="'+n+'" aria-pressed="'+(s.days===n)+'">최근 '+n+'일</button>';}).join('')+'<span>'+esc(dates[0].replace(/-/g,'.'))+' – '+esc(dates.at(-1).replace(/-/g,'.'))+'</span></div><button class="pau-reload" type="button" data-pau-reload '+(s.loading?'disabled':'')+'><span aria-hidden="true">↻</span> 새로고침</button></div>'+
      '<p class="pau-status" role="status">'+esc(s.loading?'이용 기록을 불러오는 중입니다.':s.error?'이용 기록을 불러오지 못했습니다. 새로고침해 주세요.':s.partial?'일부 날짜의 기록을 불러오지 못했습니다. 새로고침해 주세요.':'한국시간 기준 · 접속 회차는 30분 비활동 후 다시 시작합니다.')+'</p>'+
      '<div class="pau-metrics"><article><span class="pau-pod-mark" aria-hidden="true">◉</span><span>이용한 팀원</span><strong>'+number(view.active)+'<small>명</small></strong><p>선택한 기간에 방문</p></article><article><span class="pau-pod-mark" aria-hidden="true">⌁</span><span>접속 회차</span><strong>'+number(view.sessions)+'<small>회</small></strong><p>팀의 방문을 모았어요</p></article><article><span class="pau-pod-mark" aria-hidden="true">▦</span><span>기능 진입</span><strong>'+number(view.pages)+'<small>회</small></strong><p>화면을 연 횟수</p></article></div>'+
      '<div class="pau-visit-overview'+(rows.filter(function(r){return r.sessions>0;}).length<=2?' pau-visits-compact':'')+'"><section class="pau-card pau-visitor-card"><div class="pau-card-heading"><span class="pau-section-number" aria-hidden="true">01</span><div><h3>자주 찾는 팀원</h3><p>접속 횟수 순 · 이름을 누르면 추이를 보여드려요.</p></div></div>'+visitorsHTML(rows,selected?.uid,s.loading,s.visitorsExpanded)+'</section><section class="pau-card pau-trend-card"><div class="pau-card-heading"><span class="pau-section-number" aria-hidden="true">02</span><div><h3>팀원별 방문 추이</h3><p>누가 얼마나 자주 찾아오는지 확인해요.</p></div></div><label class="pau-person-picker">팀원 선택<select data-pau-visit-person '+(!rows.length||s.loading?'disabled':'')+'>'+rows.map(function(r){return '<option value="'+esc(r.uid)+'" '+(r.uid===selected?.uid?'selected':'')+'>'+esc(personLabel(r,rows))+(r.sessions?'':' · 기록 없음')+'</option>';}).join('')+'</select></label>'+visitTrendHTML(selected,dates,s.selectedDate,rows,s.loading)+'</section></div>'+
      '<div class="pau-overview"><section class="pau-card pau-flow"><div class="pau-card-heading"><span class="pau-section-number" aria-hidden="true">03</span><div><h3>전체 접속 흐름</h3><p>우리 팀은 언제 찾아왔을까요?</p></div><span class="pau-chart-legend"><i aria-hidden="true"></i>접속 회차</span></div>'+chart(view.daily)+'</section><section class="pau-card pau-feature-card"><div class="pau-card-heading"><span class="pau-section-number" aria-hidden="true">04</span><div><h3>자주 연 기능</h3><p>팀이 가장 자주 찾은 도구예요.</p></div></div>'+bars(view.features)+'</section></div>'+
      '<section class="pau-card pau-members"><div class="pau-section-head"><div class="pau-card-heading"><span class="pau-section-number" aria-hidden="true">05</span><div><h3>팀원별 이용</h3><p>이름을 눌러 기능별 기록을 펼쳐보세요.</p></div></div><span class="pau-member-total">등록 팀원 '+number(rows.length)+'명</span></div>'+
      (rows.length?rows.map(function(r){return '<details class="pau-person"><summary><span class="pau-person-identity"><span class="pau-avatar" aria-hidden="true">'+esc(Array.from(r.name)[0]||'P')+'</span><span class="pau-person-name"><strong>'+esc(r.name)+'</strong><small>'+esc(r.role)+'</small></span></span><span class="pau-person-count"><small>접속</small><strong>'+number(r.sessions)+'<em>회</em></strong></span><span class="pau-person-count"><small>기능 진입</small><strong>'+number(r.pages)+'<em>회</em></strong></span><span class="pau-person-last"><small>최근 접속</small><span>'+esc(lastSeen(r.lastSeen))+'</span></span><span class="pau-caret" aria-hidden="true">⌄</span></summary><div class="pau-person-detail"><p class="pau-detail-label">이 팀원이 이용한 기능</p>'+bars(r.features)+'</div></details>';}).join(''):'<p class="pau-empty">표시할 팀원 정보가 없습니다.</p>')+'</section>'+
      '<footer class="pau-footnote"><span class="pau-note-mark" aria-hidden="true">i</span><div><strong>안심하고 살펴보세요</strong><p>기록이 시작된 이후의 주앱 이용만 표시합니다. 입력한 금액·메모·개인 콘텐츠는 수집하지 않습니다. 외부 도구는 열기만 집계하며 도구 안의 활동은 포함하지 않습니다. 기록이 없다는 것은 미사용을 확정하는 뜻이 아닙니다.</p></div></footer>';
    s.host.querySelectorAll('.pau-metrics article>strong,.pau-person-count>strong').forEach(function(el){if(el.textContent.replace(/[명회\s]/g,'').length>6)el.parentElement.classList.add('pau-large-count');});
    s.host.onclick=function(e){var b=e.target.closest('button');if(!b||!s.host.contains(b))return;s.visitorsExpanded=!!s.host.querySelector('.pau-visitor-card .pau-more')?.open;if(b.dataset.pauDays){s.days=Number(b.dataset.pauDays);s.view=null;load(s);}else if(b.hasAttribute('data-pau-reload'))load(s);else if(b.dataset.pauPerson){s.selectedUid=b.dataset.pauPerson;render(s);s.host.querySelector('[data-pau-person="'+s.selectedUid+'"]')?.focus({preventScroll:true});}};
    s.host.onchange=function(e){var t=e.target;s.visitorsExpanded=!!s.host.querySelector('.pau-visitor-card .pau-more')?.open;if(t.hasAttribute('data-pau-visit-person')){s.selectedUid=t.value;render(s);s.host.querySelector('[data-pau-visit-person]')?.focus({preventScroll:true});}else if(t.hasAttribute('data-pau-visit-day')){s.selectedDate=t.value;render(s);s.host.querySelector('[data-pau-visit-day]')?.focus({preventScroll:true});}};
  }
  async function load(s) {
    if(!authorized(s.env))return unmount(s.host);
    var ticket=++s.epoch,days=datesFor(s.days,Date.now()),data={},failed=0,index=0;
    s.loading=true;s.error=false;s.partial=false;render(s);
    function current(){return authorized(s.env)&&s.epoch===ticket&&mounted.has(s.host);}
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
    s.view=aggregate(data,days,usersOf(s.env));render(s);
  }
  function mount(host,env) {
    if(typeof host==='string')host=global.document?.getElementById(host);
    if(!host)return;
    unmount(host);
    if(!authorized(env||{})){host.replaceChildren();return;}
    var s={host:host,env:env,days:7,epoch:0,loading:false,view:null,selectedUid:'',selectedDate:''};mounted.set(host,s);load(s);
    return function(){unmount(host);};
  }
  function unmount(host) {var s=mounted.get(host);if(s){s.epoch++;s.view=null;s.env=null;mounted.delete(host);}if(host){host.onclick=null;host.onchange=null;host.replaceChildren();host.classList.remove('presence-admin-usage');}}
  var api=Object.freeze({start:start,stop:stop,trackFeature:trackFeature,mount:mount,unmount:unmount,features:FEATURES,
    createTracker:createTracker,aggregate:aggregate,datesFor:datesFor,dayOf:dayOf,dayIndex:dayIndex,dayKey:dayKey});
  global.PresenceAdminUsage=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);

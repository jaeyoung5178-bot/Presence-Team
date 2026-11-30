(function (root, factory) {
  'use strict';
  var defaultCore = root.PresenceWorkspaceCore;
  if (typeof module === 'object' && module.exports && typeof require === 'function') defaultCore = require('./presence-workspace-core.js');
  var api = factory(root, defaultCore);
  root.PresenceWeeklyCatchupModel = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window === 'object' ? window : globalThis, function (root, defaultCore) {
  'use strict';
  var NOTE_FIELDS = ['good', 'regret', 'people', 'request', 'action'];
  var METRIC_FIELDS = ['sales', 'fieldDays', 'avg'];
  function workspace(core) {
    var value = core || root.PresenceWorkspaceCore || defaultCore;
    if (!value || ['dateKey', 'monday', 'add', 'validDate'].some(function (key) { return typeof value[key] !== 'function'; })) throw new Error('주간 날짜 도구를 불러오지 못했어요.');
    return value;
  }
  function dayFor(value, core) {
    if (typeof value === 'string' && core.validDate(value)) return value;
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('주간 날짜를 확인해 주세요.');
    var date = value === undefined || value === null ? new Date() : new Date(value);
    if (!Number.isFinite(date.getTime())) throw new Error('주간 날짜를 확인해 주세요.');
    return core.dateKey(date);
  }
  function weekForDate(value, core) {
    var dates = workspace(core), start = dates.monday(dayFor(value, dates));
    return {start: start, end: dates.add(start, 6)};
  }
  function defaultWeek(now, core) {
    var dates = workspace(core), current = weekForDate(now, dates), start = dates.add(current.start, -7);
    return {start: start, end: dates.add(start, 6)};
  }
  function identity(teamKey, weekStart, core) {
    var dates = workspace(core);
    if (typeof teamKey !== 'string' || !teamKey.trim() || teamKey.length > 200 || /[.#$\[\]\/\u0000-\u001f]/.test(teamKey)) throw new Error('팀 정보를 확인해 주세요.');
    if (!dates.validDate(weekStart) || dates.monday(weekStart) !== weekStart) throw new Error('선택 주간의 월요일을 확인해 주세요.');
    return dates;
  }
  function blankRecord(teamKey, weekStart, core) {
    var dates = identity(teamKey, weekStart, core);
    return {version: 1, teamKey: teamKey, weekStart: weekStart, weekEnd: dates.add(weekStart, 6), notes: {good: '', regret: '', people: '', request: '', action: ''}, manualOverride: {sales: null, fieldDays: null, avg: null}, revision: 0};
  }
  function parseMetric(field, raw) {
    if (METRIC_FIELDS.indexOf(field) < 0) return {valid: false, value: null, error: '입력 항목을 확인해 주세요.'};
    if (raw === undefined || raw === null || typeof raw === 'string' && raw.trim() === '') return {valid: true, value: null, error: ''};
    if (typeof raw !== 'number' && typeof raw !== 'string' || typeof raw === 'string' && !/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw.trim())) return {valid: false, value: null, error: '0 이상의 숫자를 입력해 주세요.'};
    var value = Number(raw);
    if (!Number.isFinite(value) || value < 0 || field !== 'avg' && !Number.isSafeInteger(value)) return {valid: false, value: null, error: field === 'avg' ? '0 이상의 유한한 숫자를 입력해 주세요.' : '0 이상의 정수를 입력해 주세요.'};
    return {valid: true, value: value === 0 ? 0 : value, error: ''};
  }
  function normalizeNotes(value) {
    var notes = {};
    if (value !== undefined && value !== null && (typeof value !== 'object' || Array.isArray(value))) throw new Error('주간 메모의 형식을 확인해 주세요.');
    NOTE_FIELDS.forEach(function (field) {
      var text = value && value[field];
      if (text === undefined || text === null) text = '';
      if (typeof text !== 'string' || text.length > 5000) throw new Error('각 항목은 5,000자 이내의 글로 입력해 주세요.');
      notes[field] = text;
    });
    return notes;
  }
  function normalizeRecord(raw, teamKey, weekStart, core, expectedOwnerUid) {
    var record = blankRecord(teamKey, weekStart, core);
    if (expectedOwnerUid !== undefined && (typeof expectedOwnerUid !== 'string' || !expectedOwnerUid || /[.#$\[\]\/\u0000-\u001f]/.test(expectedOwnerUid))) throw new Error('기록 작성자 정보를 확인해 주세요.');
    if (expectedOwnerUid) record.ownerUid = expectedOwnerUid;
    if (raw === null || raw === undefined) return record;
    if (typeof raw !== 'object' || Array.isArray(raw)) throw new Error('저장된 주간 기록의 형식을 확인해 주세요.');
    if (expectedOwnerUid && (raw.teamKey !== teamKey || raw.weekStart !== weekStart || raw.weekEnd !== record.weekEnd || raw.ownerUid !== undefined && raw.ownerUid !== expectedOwnerUid)) throw new Error('선택한 팀·작성자·주간과 저장 기록이 일치하지 않아요.');
    if (raw.teamKey !== undefined && raw.teamKey !== teamKey || raw.weekStart !== undefined && raw.weekStart !== weekStart || raw.weekEnd !== undefined && raw.weekEnd !== record.weekEnd) throw new Error('다른 팀이나 주간의 기록은 덮어쓸 수 없어요.');
    if (raw.version !== undefined && raw.version !== 1) throw new Error('새 버전의 기록이에요. 페이지를 새로고침해 주세요.');
    record.notes = normalizeNotes(raw.notes);
    if (raw.manualOverride !== undefined && raw.manualOverride !== null && (typeof raw.manualOverride !== 'object' || Array.isArray(raw.manualOverride))) throw new Error('직접 입력한 수치의 형식을 확인해 주세요.');
    METRIC_FIELDS.forEach(function (field) {
      var parsed = parseMetric(field, raw.manualOverride && raw.manualOverride[field]);
      if (!parsed.valid) throw new Error(parsed.error);
      record.manualOverride[field] = parsed.value;
    });
    if (raw.revision !== undefined && (!Number.isSafeInteger(raw.revision) || raw.revision < 0)) throw new Error('저장 버전을 확인할 수 없어요. 기록을 다시 불러와 주세요.');
    record.revision = raw.revision || 0;
    return record;
  }
  function metricValue(field, value) {
    var result = parseMetric(field, value);
    if (!result.valid) throw new Error(result.error);
    return result.value;
  }
  function effectiveMetrics(auto, manual) {
    auto = auto || {}; manual = manual || {};
    var salesOverride = metricValue('sales', manual.sales), daysOverride = metricValue('fieldDays', manual.fieldDays), avgOverride = metricValue('avg', manual.avg);
    var sales = salesOverride === null ? metricValue('sales', auto.sales) : salesOverride;
    var fieldDays = daysOverride === null ? metricValue('fieldDays', auto.fieldDays) : daysOverride;
    var avg = avgOverride === null ? sales !== null && fieldDays !== null && fieldDays > 0 ? sales / fieldDays : null : avgOverride;
    var participants = metricValue('fieldDays', auto.participants);
    return {sales: sales, fieldDays: fieldDays, avg: avg, participants: participants, salesManual: salesOverride !== null, fieldDaysManual: daysOverride !== null, avgManual: avgOverride !== null};
  }
  function displayMetric(field, value) {
    var parsed = parseMetric(field, value);
    if (!parsed.valid) throw new Error(parsed.error);
    return parsed.value === null ? '—' : parsed.value.toLocaleString('ko-KR', {maximumFractionDigits: field === 'avg' ? 2 : 0});
  }
  function displayMemberAvg(row) {
    var avg=row.sales!==null&&row.fieldDays!==null&&row.fieldDays>0?row.sales/row.fieldDays:row.avg;if(avg===null)return '—';
    return (avg<=Number.MAX_SAFE_INTEGER/10?Math.round((avg+Number.EPSILON)*10)/10:avg).toFixed(1);
  }
  function normalizePeriod(period) {
    var dates=workspace();period=period||{};
    if(![period.start,period.end].every(function(day){return dates.validDate(day);})||dates.monday(period.start)!==period.start||dates.add(period.start,6)!==period.end)throw new Error('복사할 주간을 확인해 주세요.');
    return {start:period.start,end:period.end};
  }
  function normalizeRows(value) {
    if(value===undefined||value===null)return [];
    if(!Array.isArray(value))throw new Error('팀원별 원본 실적을 확인해 주세요.');
    return value.map(function(row){
      if(!row||typeof row.name!=='string'||!row.name.trim()||row.name.length>200)throw new Error('팀원 이름을 확인해 주세요.');
      return {uid:typeof row.uid==='string'?row.uid:'',name:row.name,sales:metricValue('sales',row.sales),fieldDays:metricValue('fieldDays',row.fieldDays),avg:metricValue('avg',row.avg)};
    });
  }
  function normalizeRecruiting(value) {
    if(!value||value.enabled!==true)return {enabled:false,status:'disabled',total:null,knownDays:0,missingDays:0,ownerName:''};
    if(value.mode==='camp'){
      var status=value.status==='ready'?'ready':value.status==='error'?'error':'loading',fields={};
      ['opened','booked','showed','starter','absent','rejected'].forEach(function(key){var field=value.fields&&value.fields[key]||{},count=metricValue('sales',field.total);fields[key]={total:status==='ready'?count:null,status:status,unit:key==='opened'?'건':'명',source:'Crew Camp',invalidEvents:metricValue('sales',field.invalidEvents)||0};});
      var daily=Array.isArray(value.daily)?value.daily.filter(function(field){return field&&['recruit','showup','starter'].indexOf(field.key)>=0;}).map(function(field){var known=metricValue('fieldDays',field.knownDays);if(known===null||known<1||known>7)throw Error('일별 리쿠르팅 기록 일수를 확인해 주세요.');return {key:field.key,total:metricValue('sales',field.total),knownDays:known,missingDays:7-known,source:'일별 리쿠르팅'};}):[];
      return {enabled:true,status:status,mode:'camp',ownerName:'임재영',fields:fields,daily:daily,invalidEvents:metricValue('sales',value.invalidEvents)||0};
    }
    var status=value.status==='ready'?'ready':value.status==='error'?'error':'loading',known=metricValue('fieldDays',value.knownDays);
    if(known===null)known=0;if(known>7)throw new Error('리쿠르팅 기록 일수를 확인해 주세요.');
    return {enabled:true,status:status,total:status==='ready'&&known>0?metricValue('sales',value.total):null,knownDays:status==='ready'?known:0,missingDays:status==='ready'?7-known:7,ownerName:'임재영'};
  }
  function recruitingRows(value){
    var data=normalizeRecruiting(value);if(!data.enabled||data.mode!=='camp')return [];
    var labels={opened:'이력서 열람',booked:'부킹',showed:'쇼업',starter:'스타터',absent:'부재',rejected:'거절'};
    return ['opened','booked','showed','starter','absent','rejected'].map(function(key){var field=data.fields[key],display=field.status==='error'?'확인 불가':field.status==='loading'?'불러오는 중':displayMetric('sales',field.total)+(field.total===null?'':field.unit);return {key:key,label:labels[key],total:field.total,unit:field.unit,display:display,status:field.status};});
  }
  function recruitingCaption(value){var data=normalizeRecruiting(value);if(!data.enabled||data.mode!=='camp')return '';return data.status==='error'?'Crew Camp 성장 기록을 불러오지 못했어요. 연결 오류를 0으로 표시하지 않습니다.':data.status==='loading'?'Crew Camp 성장 기록을 불러오는 중이에요.':'Crew Camp 성장 기록과 같은 기간·기준입니다. 같은 인원의 같은 단계·날짜 중복은 1회 반영합니다.'+(data.invalidEvents?' 날짜를 확인할 이력 '+data.invalidEvents+'건은 집계에서 제외했습니다.':'');}
  function createShareSnapshot(value) {
    value=value||{};var metrics=value.metrics||{};
    if(typeof value.teamName!=='string'||!value.teamName.trim()||value.teamName.length>200)throw new Error('팀 이름을 확인해 주세요.');
    var snapshot={version:1,period:normalizePeriod(value.period),teamName:value.teamName,metrics:{sales:metricValue('sales',metrics.sales),fieldDays:metricValue('fieldDays',metrics.fieldDays),avg:metricValue('avg',metrics.avg),participants:metricValue('fieldDays',metrics.participants),salesManual:metrics.salesManual===true,fieldDaysManual:metrics.fieldDaysManual===true,avgManual:metrics.avgManual===true},rows:normalizeRows(value.rows),recruiting:normalizeRecruiting(value.recruiting),notes:normalizeNotes(value.notes),sourceStatus:value.sourceStatus==='ready'?'ready':value.sourceStatus==='error'?'error':'loading',sourceWarning:typeof value.sourceWarning==='string'?value.sourceWarning:'',unsaved:value.unsaved===true,readOnly:value.readOnly===true};
    function freeze(object){Object.keys(object).forEach(function(key){if(object[key]&&typeof object[key]==='object')freeze(object[key]);});return Object.freeze(object);}
    return freeze(snapshot);
  }
  function fingerprint(value) { return JSON.stringify(createShareSnapshot(value)); }
  function copyTemplate(value) {
    value = value || {};
    var period = normalizePeriod(value.period), metrics = value.metrics || {}, notes = normalizeNotes(value.notes);
    var start = period.start.slice(2).replace(/-/g, '.'), end = period.end.slice(2).replace(/-/g, '.');
    if (typeof value.teamName !== 'string' || !value.teamName.trim()) throw new Error('팀 이름을 확인해 주세요.');
    var detail='';
    if(value.rows!==undefined){var rows=normalizeRows(value.rows);detail+='\n'+(rows.length?rows.map(function(row){return row.name+' : '+displayMetric('sales',row.sales)+(row.sales===null?'':'개')+' / '+displayMetric('fieldDays',row.fieldDays)+(row.fieldDays===null?'':'일')+' / Avg '+displayMemberAvg(row);}).join('\n'):'확인된 필드 기록 없음');if(metrics.salesManual||metrics.fieldDaysManual||metrics.avgManual)detail+='\n※ 전체 수치는 직접 입력 반영 · 팀원별 실적은 원본 기록 기준';}
    var recruiting=normalizeRecruiting(value.recruiting);
    if(recruiting.enabled&&recruiting.mode==='camp'){
      detail+='\n\n📨 임재영 개인 리쿠르팅 · Crew Camp\n'+recruitingRows(recruiting).map(function(row){return row.label+': '+row.display;}).join('\n')+'\n'+recruitingCaption(recruiting);
      if(recruiting.daily.length)detail+='\n\n[일별 입력 참고 · 위 수치에 합산하지 않음]\n'+recruiting.daily.map(function(field){return ({recruit:'리쿠르팅',showup:'쇼업',starter:'스타터'})[field.key]+': '+displayMetric('sales',field.total)+'건 · 기록 '+field.knownDays+'/7일, 미입력 '+field.missingDays+'일';}).join('\n');
    }else if(recruiting.enabled)detail+='\n\n📨 임재영 개인 리쿠르팅: '+(recruiting.status==='error'?'확인 불가':recruiting.status==='loading'?'불러오는 중':displayMetric('sales',recruiting.total)+(recruiting.total===null?'':'건'))+'\n기록 확인 '+recruiting.knownDays+'/7일 · 미입력 '+recruiting.missingDays+'일';
    if(value.sourceWarning)detail+='\n\n※ '+value.sourceWarning;
    if(value.unsaved)detail+='\n※ 미저장 작성 내용 포함';
    return '💪 ' + start + ' ~ ' + end + ' 💪\n\n✔️ ' + value.teamName + ' ✔️\n\n🥊 지난주 달성 세일즈: ' + displayMetric('sales', metrics.sales) + '\n👍 지난주 총 필드 인원: ' + displayMetric('fieldDays', metrics.fieldDays) + '\n🫡 지난주 AVG : ' + displayMetric('avg', metrics.avg) + detail + '\n\n1. 좋았던 점\n' + notes.good + '\n\n2. 아쉬웠던 점\n' + notes.regret + '\n\n3. 특이사항 있는 인원\n' + notes.people + '\n\n4. 오너에게 요청하고 싶은거(선택사항)\n' + notes.request + '\n\n5. 액션플랜\n' + notes.action;
  }
  return {weekForDate: weekForDate, defaultWeek: defaultWeek, blankRecord: blankRecord, normalizeRecord: normalizeRecord, effectiveMetrics: effectiveMetrics, parseMetric: parseMetric, copyTemplate: copyTemplate,createShareSnapshot:createShareSnapshot,fingerprint:fingerprint,recruitingRows:recruitingRows,recruitingCaption:recruitingCaption};
});

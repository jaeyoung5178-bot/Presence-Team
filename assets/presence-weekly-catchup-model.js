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
  function copyTemplate(value) {
    value = value || {};
    var period = value.period || {}, metrics = value.metrics || {}, notes = normalizeNotes(value.notes);
    var dates = workspace();
    if (![period.start, period.end].every(function (day) { return dates.validDate(day); }) || dates.monday(period.start) !== period.start || dates.add(period.start, 6) !== period.end) throw new Error('복사할 주간을 확인해 주세요.');
    var start = period.start.slice(2).replace(/-/g, '.'), end = period.end.slice(2).replace(/-/g, '.');
    if (typeof value.teamName !== 'string' || !value.teamName.trim()) throw new Error('팀 이름을 확인해 주세요.');
    return '💪 ' + start + ' ~ ' + end + ' 💪\n\n✔️ ' + value.teamName + ' ✔️\n\n🥊 지난주 달성 세일즈: ' + displayMetric('sales', metrics.sales) + '\n👍 지난주 총 필드 인원: ' + displayMetric('fieldDays', metrics.fieldDays) + '\n🫡 지난주 AVG : ' + displayMetric('avg', metrics.avg) + '\n\n1. 좋았던 점\n' + notes.good + '\n\n2. 아쉬웠던 점\n' + notes.regret + '\n\n3. 특이사항 있는 인원\n' + notes.people + '\n\n4. 오너에게 요청하고 싶은거(선택사항)\n' + notes.request + '\n\n5. 액션플랜\n' + notes.action;
  }
  return {weekForDate: weekForDate, defaultWeek: defaultWeek, blankRecord: blankRecord, normalizeRecord: normalizeRecord, effectiveMetrics: effectiveMetrics, parseMetric: parseMetric, copyTemplate: copyTemplate};
});

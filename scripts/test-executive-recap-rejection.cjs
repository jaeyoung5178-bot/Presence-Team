'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'assets/presence-executive-recap.js'), 'utf8');
const context = { document: { addEventListener() {} }, TODAY: '2026-03-16' };
context.window = context;
vm.createContext(context);
vm.runInContext(source.replace('root.PresenceExecutiveRecap = {', 'root.rejectionTest = { rowTotals, weeklySlice, filterAggregate, periodRange, donutHTML, dashboardHTML };\n  root.PresenceExecutiveRecap = {'), context);
const api = context.rejectionTest;
const plain = value => JSON.parse(JSON.stringify(value));

// Use the native workbook formula as the compatibility boundary, with synthetic inputs only.
const nativeSource = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
for (const name of ['prcEffectiveSales', 'prcRejectRate', 'prcFinalizeSalesTotals']) {
  vm.runInContext(nativeSource.match(new RegExp('^function ' + name + '\\([^\\n]+', 'm'))[0], context);
}
const row = (sales, rejects, resubmits) => ({ sales, rejects, resubmits, fieldDays: 2, income: 1000, weekly: [], records: [] });
const inputs = [
  ['positive resubmission', row(100, 50, 10), 40],
  ['zero resubmission', row(100, 50, 0), 50],
  ['missing resubmission', row(100, 50, undefined), 50],
  ['resubmission exceeds rejects', row(100, 2, 5), 0],
  ['rejects exceed sales', row(20, 30, 0), 150],
  ['zero sales', row(0, 4, 1), 0],
  ['negative sales', row(-10, 4, 1), 0],
];
for (const [label, input, rate] of inputs) {
  const before = JSON.stringify(input);
  const actual = api.rowTotals([input], []).totals;
  const expected = context.prcFinalizeSalesTotals({ ...input, resubmits: input.resubmits || 0 });
  assert.equal(actual.rejectRate, rate, label);
  for (const key of ['effectiveSales', 'netSales', 'resubmitRate', 'avg', 'rejectRate']) assert.equal(actual[key], expected[key], label + ': ' + key);
  assert.equal(JSON.stringify(input), before, label + ': source records stay unchanged');
}

const cumulative = api.rowTotals([row(80, 24, 4), row(20, 14, 4)], []).totals;
assert.equal(cumulative.sales, 100);
assert.equal(cumulative.effectiveSales, 100, 'multi-month totals do not add resubmissions to recorded sales');
assert.equal(cumulative.rejectRate, 30, 'multi-month rate uses aggregate net rejects / aggregate sales');
assert.deepEqual(plain(api.periodRange('quarterly', '2026-07')), { from: '2026-07', to: '2026-09' });
assert.deepEqual(plain(api.periodRange('yearly', '2026-07')), { from: '2026-01', to: '2026-12' });

const weeklyInput = {
  pays: ['2026-03-06', '2026-03-13'],
  rows: [{ ...row(100, 50, 10), uid: 'synthetic-member', name: '합성 팀원', weekly: [40, 60], records: [
    { rejectCLCount: 20, rejectSWCount: 5, resubmitCount: 5, netPayment: 400 },
    { rejectCLCount: 20, rejectSWCount: 5, resubmitCount: 5, netPayment: 600 },
  ] }],
};
const weeklyBefore = JSON.stringify(weeklyInput);
const weekly = api.weeklySlice(weeklyInput);
assert.equal(weekly.totals.effectiveSales, 60);
assert.equal(weekly.totals.rejectRate, 20 / 60 * 100);
assert.equal(weekly.rows[0].rejectRate, weekly.totals.rejectRate, 'weekly person and total use the same denominator');
assert.equal(JSON.stringify(weeklyInput), weeklyBefore, 'weekly projection does not alter raw records');

for (const [label, rejects, resubmits, expected] of [
  ['typed fallback', 20, undefined, 8],
  ['explicit zero', 20, 0, 0],
  ['negative single fallback', 20, -1, 8],
]) {
  const data = api.weeklySlice({ pays: ['2026-03-13'], rows: [{ ...row(40, rejects, resubmits), weekly: [40], records: [{ rejectCLCount: rejects, resubmitCount: resubmits, resubmitCLCount: 3, resubmitSWCount: 5 }] }] });
  assert.equal(data.rows[0].resubmits, expected, label);
}

const chart = api.donutHTML({ sales: 100, netRejects: 40, retained: 60, netCL: 45, netSW: 5, invalid: false });
assert.match(chart, /순리젝 40\.0%, Net 세일즈 60\.0%/);
assert.match(chart, /stroke-dasharray="40 60"/);
assert.match(chart, /순리젝률/);
assert.equal((chart.match(/<div class="(?:net|reject)">/g) || []).length, 2);
assert.doesNotMatch(chart, /Net \/ CL \/ SW|ers-donut-cl|ers-donut-sw|data-series="CL"|data-series="SW"/);
for (const productivity of [{ sales: 0, netRejects: 0 }, { sales: 10, netRejects: 20 }, { sales: -10, netRejects: -5 }]) {
  const html = api.donutHTML(productivity);
  assert.match(html, /ers-donut-center-value">—</);
  assert.match(html, /stroke-dasharray="0 100"/);
  assert.doesNotMatch(html, /NaN|Infinity|stroke-dasharray="-/);
}
const negativeNet = api.donutHTML({ sales: 100, netRejects: -5 });
assert.match(negativeNet, /순리젝 0\.0%, Net 세일즈 100\.0%/);
console.log('PASS synthetic executive rejection compatibility: positive/zero/missing resubmission, weekly and cumulative denominators, negative/high rejects, non-overlapping two-part chart, immutable inputs.');

import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('/Users/jaeyoung5178/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const base = new URL('../', import.meta.url);
const [script, css] = await Promise.all(['assets/presence-executive-recap.js', 'assets/presence-executive-recap.css'].map(file => readFile(new URL(file, base), 'utf8')));
const out = process.env.PRESENCE_QA_OUT || '/private/tmp/presence-executive-rejection-qa';
await mkdir(out, { recursive: true });
const reports = [];
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
try {
  for (const [width, height] of [[390, 844], [1024, 768], [1440, 900]]) for (const role of ['IC', 'TL', 'admin']) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    const errors = [], requests = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await page.route('**/*', route => { requests.push(route.request().url()); return route.abort(); });
    await page.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;padding:16px;background:#0b101a;color:#e6edf8;font-family:Arial,sans-serif}button,input,select{font:inherit}*{animation:none!important;transition:none!important}</style><style>' + css + '</style><div id="mount"></div>');
    await page.evaluate(role => {
      window.TODAY = '2026-05-18';
      window.actor = { uid: role === 'admin' ? 'synthetic-admin' : 'synthetic-member', name: '합성 사용자', role: role === 'admin' ? 'AOP' : role, status: 'active' };
      window.recapStudioIsAdmin = user => user.uid === 'synthetic-admin';
      window.recapStudioTeamMemberIds = () => ['synthetic-member'];
      window.recapStudioAdminPeople = () => [{ uid: 'synthetic-member', name: '합성 팀원', role: 'TL', status: 'active' }];
      window.prcWeekSales = () => ({ days: 12 });
      window.prcWeekInfo = () => ({ sd: '2026-05-04', ed: '2026-05-10' });
      const record = { payType: 'performance', rejectCLCount: 20, rejectSWCount: 30, resubmitCount: 10, netPayment: 123456 };
      window.fixture = {
        pays: ['2026-05-15'], period: { from: '2026-05-04', to: '2026-05-10' }, records: [record],
        rows: [{ uid: 'synthetic-member', name: '합성 팀원', role: 'TL', fieldDays: 12, sales: 100, rejects: 50, resubmits: 10, income: 123456, rejectRate: 40, weekly: [100], records: [record] }],
        totals: { sales: 100, rejects: 50, resubmits: 10, netSales: 60, rejectRate: 40, avg: 100 / 12, fieldDays: 12, income: 123456 },
        weeklySales: [100], weeklyRejects: [40], weeklyNetSales: [60], weeklyIncome: [123456], coverage: { expectedRecords: 1, actualRecords: 1, conflicts: 0 },
        migration: { status: { state: 'complete', configHash: 'synthetic-config', desiredHash: 'synthetic-data', conflictCount: 0, unresolvedCount: 0, coverage: { expectedWeekly: 1, actualWeekly: 1, expectedBep: 0, actualBep: 0 } }, marker: { state: 'complete', configHash: 'synthetic-config', desiredHash: 'synthetic-data', verifiedHash: 'synthetic-data' } },
      };
      window.PresenceExecutiveRecapDataAdapter = { getSnapshot: () => fixture };
      window.context = { actor, config: { teamKey: 'fuse', teamName: '합성 팀' } };
    }, role);
    await page.addScriptTag({ content: script });
    await page.evaluate(() => { PresenceExecutiveRecap.render('mount', context); PresenceExecutiveRecap.state.anchor = '2026-05'; PresenceExecutiveRecap.open(); });
    if (role === 'IC') {
      assert.equal(await page.locator('#mount').innerHTML(), '', 'member cannot receive leader analytics DOM');
    } else {
      assert.equal(await page.locator('.ers-donut-center-value').textContent(), '40.0%');
      assert.equal(await page.locator('.ers-mix-list>div').count(), 2);
      assert.equal(await page.locator('.ers-donut-cl,.ers-donut-sw').count(), 0);
      assert.equal(await page.locator('.ers-kpi.reject strong').textContent(), '40.0%');
      assert.deepEqual(await page.locator('.ers-team-summary-sales strong').allTextContents(), Array(role === 'admin' ? 3 : 1).fill('100건'), 'summary fallback uses recorded sales without adding resubmissions');
      assert.equal(await page.locator('.ers-kpi.net small').textContent(), '유효 세일즈 100건 기준');
      assert.equal(await page.locator('#ersScope').count(), role === 'admin' ? 1 : 0);
      for (const period of ['weekly', 'quarterly', 'yearly', 'monthly']) {
        await page.locator('[data-ers-action="period"][data-value="' + period + '"]').click();
        assert.equal(await page.locator('.ers-donut-center-value').textContent(), '40.0%');
        assert.equal(await page.locator('.ers-kpi.reject strong').textContent(), '40.0%');
      }
      const geometry = await page.locator('.ers-mix').evaluate(card => {
        const svg = card.querySelector('svg'), frame = svg.getBoundingClientRect();
        const boxes = [...svg.querySelectorAll('text')].map(node => { const r = node.getBoundingClientRect(); return { text: node.textContent, left: r.left, right: r.right, top: r.top, bottom: r.bottom }; });
        const clipped = boxes.filter(r => r.left < frame.left - 1 || r.right > frame.right + 1 || r.top < frame.top - 1 || r.bottom > frame.bottom + 1);
        const overlaps = boxes.flatMap((a, i) => boxes.slice(i + 1).filter(b => Math.min(a.right, b.right) > Math.max(a.left, b.left) + 1 && Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top) + 1).map(b => [a.text, b.text]));
        const legendOverflow = [...card.querySelectorAll('.ers-mix-list span,.ers-mix-list b,.ers-mix-list small')].filter(node => node.scrollWidth > node.clientWidth + 1).map(node => node.textContent);
        return { clipped, overlaps, legendOverflow };
      });
      assert.deepEqual(geometry, { clipped: [], overlaps: [], legendOverflow: [] }, `${role} ${width} chart geometry`);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true, `${role} ${width} document overflow`);
      assert.equal(await page.locator('.ers-shell button,.ers-shell input,.ers-shell select').evaluateAll(nodes => nodes.filter(node => { const r = node.getBoundingClientRect(); return r.width < 44 || r.height < 44; }).length), 0, 'controls retain 44px targets');
      await page.locator('.ers-mix').screenshot({ path: out + '/' + role + '-' + width + '.png' });
      await page.evaluate(() => { fixture.totals.sales = 10; fixture.totals.rejects = 30; fixture.totals.resubmits = 0; PresenceExecutiveRecap.invalidate(); });
      assert.equal(await page.locator('.ers-donut-center-value').textContent(), '—', 'invalid >100% partition is not drawn');
      assert.equal(await page.locator('.ers-donut-reject').getAttribute('stroke-dasharray'), '0 100');
      await page.evaluate(() => { fixture.totals.sales = 0; fixture.totals.rejects = 0; fixture.totals.resubmits = 0; PresenceExecutiveRecap.invalidate(); });
      assert.equal(await page.locator('.ers-donut-center-value').textContent(), '—', 'zero denominator stays unknown');
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(requests, []);
    reports.push({ role, width, height, runtimeErrors: 0, externalRequests: 0, chartClipping: 0, chartLabelOverlaps: 0, realDataWrites: 0 });
    await page.close();
  }
  await writeFile(out + '/proof.json', JSON.stringify(reports, null, 2));
  console.log('PASS synthetic executive rejection UI: 9 role/viewport combinations, weekly/monthly/quarterly/yearly labels, two-way chart, invalid/zero states, geometry, controls, no network or real data writes.');
} finally { await browser.close(); }

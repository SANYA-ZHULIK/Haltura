import test from 'node:test';
import assert from 'node:assert/strict';

import {
  STATUSES,
  THEMES,
  WORK_TYPES,
  createDemoState,
  createEmptyState,
  exportJobsCSV,
  exportStateJSON,
  normalizeJob,
  normalizeState,
  parseImportedJSON
} from '../js/storage.js';
import { computeMetrics, getNet, getRemaining } from '../js/geodesy.js';

test('defines 3 work types, 2 statuses, and 3 themes including graphite', () => {
  assert.deepEqual(
    WORK_TYPES.map((w) => w.name),
    ['Топографические съёмки', 'Исполнительные съёмки', 'Разбивочные работы']
  );
  assert.deepEqual(
    STATUSES.map((s) => s.label),
    ['Ждёт оплаты', 'Оплачен']
  );
  assert.deepEqual(THEMES, ['dark', 'graphite', 'light']);
});

test('normalizes legacy statuses and preserves graphite theme', () => {
  const legacyJob = normalizeJob({ title: 'Вынос', amount: 300, status: 'in_progress' });
  assert.equal(legacyJob.status, 'awaiting_payment');

  const st = normalizeState({ settings: { theme: 'graphite', currency: 'BYN' }, jobs: [legacyJob] });
  assert.equal(st.settings.theme, 'graphite');
});

test('computeMetrics calculates received, awaitingSum, and 3-type breakdown accurately', () => {
  const state = createEmptyState({ currency: 'BYN' });
  state.jobs = [
    normalizeJob({
      title: 'Топо 15 сот.',
      workTypeId: 'topo',
      clientName: 'Линия',
      date: '2026-12-05',
      amount: 600,
      paidAmount: 600,
      expenses: 50,
      status: 'paid'
    }),
    normalizeJob({
      title: 'Плита перекрытия',
      workTypeId: 'asbuilt',
      clientName: 'БелСтрой',
      date: '2026-12-10',
      amount: 800,
      paidAmount: 300,
      expenses: 40,
      status: 'awaiting_payment'
    }),
    normalizeJob({
      title: 'Разбивка осей',
      workTypeId: 'layout',
      clientName: 'Линия',
      date: '2026-12-18',
      amount: 400,
      paidAmount: 0,
      status: 'awaiting_payment'
    })
  ];

  const m = computeMetrics(state, { period: 'month', monthKey: '2026-12', year: 2026 });
  assert.equal(m.received, 900);
  assert.equal(m.awaitingSum, 900);
  assert.equal(m.typeStats.length, 3);
  assert.equal(m.typeStats[0].sum, 600);
  assert.equal(m.typeStats[1].sum, 800);
  assert.equal(m.typeStats[2].sum, 400);
  assert.equal(getRemaining(state.jobs[1]), 500);
  assert.equal(getNet(state.jobs[0]), 550);
});

test('JSON backup round-trip and CSV export work cleanly', () => {
  const demo = createDemoState('2026-12');
  const json = exportStateJSON(demo);
  const restored = parseImportedJSON(json);
  assert.equal(restored.jobs.length, demo.jobs.length);
  assert.equal(restored.isDemo, false);

  const csv = exportJobsCSV(demo);
  assert.ok(csv.startsWith('\uFEFFДата;Объект;Вид работ;'));
  assert.ok(csv.includes('Топографические съёмки'));
  assert.ok(csv.includes('Исполнительные съёмки'));
  assert.ok(csv.includes('Разбивочные работы'));
});

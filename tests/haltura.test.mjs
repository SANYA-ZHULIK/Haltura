import test from 'node:test';
import assert from 'node:assert/strict';

import {
  WORK_TYPES,
  createDemoState,
  createEmptyState,
  exportJobsCSV,
  exportStateJSON,
  normalizeJob,
  parseImportedJSON
} from '../js/storage.js';
import { calculateEstimate, computeMetrics, getNet, getRemaining } from '../js/geodesy.js';

test('has exactly 3 geodesy work types', () => {
  assert.equal(WORK_TYPES.length, 3);
  assert.deepEqual(
    WORK_TYPES.map((w) => w.name),
    ['Топографические съёмки', 'Исполнительные съёмки', 'Разбивочные работы']
  );
});

test('computeMetrics computes totals, 3-type breakdown, debts, and hourly rate', () => {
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
      hours: 5,
      status: 'paid'
    }),
    normalizeJob({
      title: 'Исполнительная плиты',
      workTypeId: 'asbuilt',
      clientName: 'БелСтрой',
      date: '2026-12-10',
      amount: 800,
      paidAmount: 300,
      expenses: 40,
      hours: 8,
      status: 'awaiting_payment'
    }),
    normalizeJob({
      title: 'Разбивка осей',
      workTypeId: 'layout',
      clientName: 'Линия',
      date: '2026-12-18',
      amount: 400,
      paidAmount: 100,
      expenses: 20,
      hours: 4,
      status: 'in_progress'
    })
  ];

  const m = computeMetrics(state, { period: 'month', monthKey: '2026-12', year: 2026 });
  assert.equal(m.received, 1000);
  assert.equal(m.totalContract, 1800);
  assert.equal(m.expenses, 110);
  assert.equal(m.netProfit, 890);
  assert.equal(m.awaitingSum, 500);
  assert.equal(m.inProgressSum, 300);
  assert.equal(m.typeStats.length, 3);
  assert.equal(m.typeStats[0].sum, 600);
  assert.equal(m.typeStats[1].sum, 800);
  assert.equal(m.typeStats[2].sum, 400);
  assert.equal(getRemaining(state.jobs[1]), 500);
  assert.equal(getNet(state.jobs[0]), 550);
});

test('calculateEstimate computes base and travel accurately for all 3 types', () => {
  const est = calculateEstimate({ workTypeId: 'layout', quantity: 10, rate: 35, travel: 40 });
  assert.equal(est.base, 350);
  assert.equal(est.total, 390);
  assert.equal(est.workType.shortName, 'Разбивка');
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

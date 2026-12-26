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
import { computeMetrics } from '../js/geodesy.js';

test('defines 3 work types, 2 statuses (Не оплачено / Оплачен), and 3 themes', () => {
  assert.deepEqual(
    WORK_TYPES.map((w) => w.name),
    ['Топографические съёмки', 'Исполнительные съёмки', 'Разбивочные работы']
  );
  assert.deepEqual(
    STATUSES.map((s) => s.label),
    ['Не оплачено', 'Оплачен']
  );
  assert.deepEqual(THEMES, ['dark', 'graphite', 'light']);
});

test('supports optional null amount, phone number, handedOver with date, and multi-work objects', () => {
  const noAmount = normalizeJob({
    title: 'Вынос осей',
    amount: '',
    phone: '+375 29 111-22-33',
    status: 'awaiting_payment',
    handedOver: true,
    handedOverAt: '2026-12-26'
  });
  assert.equal(noAmount.amount, null);
  assert.equal(noAmount.works.length, 1);
  assert.equal(noAmount.works[0].amount, null);
  assert.equal(noAmount.phone, '+375 29 111-22-33');
  assert.equal(noAmount.handedOver, true);
  assert.equal(noAmount.handedOverAt, '2026-12-26');

  const multi = normalizeJob({
    title: 'Коттедж в Боровлянах',
    works: [
      { workTypeId: 'topo', amount: 300 },
      { workTypeId: 'topo', amount: 200 },
      { workTypeId: 'topo', amount: 150 },
      { workTypeId: 'layout', amount: 120 },
      { workTypeId: 'layout', amount: 130 }
    ]
  });
  assert.equal(multi.works.length, 5);
  assert.equal(multi.amount, 900);
  assert.equal(multi.workTypeId, 'topo');

  const notHanded = normalizeJob({ title: 'Тест', handedOver: false, handedOverAt: '2026-12-26' });
  assert.equal(notHanded.handedOverAt, '');

  const st = normalizeState({ settings: { theme: 'graphite', currency: 'USD' }, jobs: [noAmount, multi] });
  assert.equal(st.settings.theme, 'graphite');
  assert.equal(st.settings.currency, 'BYN');
});

test('computeMetrics aggregates repeated works of the same type accurately', () => {
  const state = createEmptyState();
  state.jobs = [
    normalizeJob({
      title: 'Участок',
      works: [
        { workTypeId: 'topo', amount: 250 },
        { workTypeId: 'topo', amount: 150 },
        { workTypeId: 'layout', amount: 100 },
        { workTypeId: 'layout', amount: 100 }
      ],
      date: '2026-12-05',
      status: 'paid',
      handedOver: true
    }),
    normalizeJob({ title: 'Плита', workTypeId: 'asbuilt', date: '2026-12-15', amount: 800, status: 'awaiting_payment', handedOver: false }),
    normalizeJob({ title: 'Старый проект', workTypeId: 'layout', date: '2025-08-10', amount: 500, status: 'paid', handedOver: true })
  ];

  // Month: 5 weekly buckets + exact work-type sums & counts
  const mMonth = computeMetrics(state, { period: 'month', monthKey: '2026-12', year: 2026 });
  assert.equal(mMonth.received, 600);
  assert.equal(mMonth.awaitingSum, 800);
  assert.equal(mMonth.totalContract, 1400);
  const byId = Object.fromEntries(mMonth.typeStats.map((t) => [t.id, t]));
  assert.equal(byId.topo.sum, 400);
  assert.equal(byId.topo.count, 2);
  assert.equal(byId.layout.sum, 200);
  assert.equal(byId.layout.count, 2);
  assert.equal(byId.asbuilt.sum, 800);
  assert.equal(byId.asbuilt.count, 1);
  assert.equal(mMonth.chart.buckets.length, 5);
  assert.equal(mMonth.chart.buckets[0].paid, 600);

  // Year: 12 monthly buckets
  const mYear = computeMetrics(state, { period: 'year', monthKey: '2026-12', year: 2026 });
  assert.equal(mYear.chart.buckets.length, 12);
  assert.equal(mYear.chart.buckets[11].paid, 600);

  // All: spans 2025 and 2026 -> 2 yearly buckets
  const mAll = computeMetrics(state, { period: 'all', monthKey: '2026-12', year: 2026 });
  assert.equal(mAll.received, 1100);
  assert.equal(mAll.chart.buckets.length, 2);
  assert.equal(mAll.chart.buckets[0].label, '2025');
  assert.equal(mAll.chart.buckets[1].label, '2026');
});

test('JSON backup round-trip and CSV export handle multi-work jobs, handedOverAt, and unset amounts', () => {
  const demo = createDemoState('2026-12');
  const json = exportStateJSON(demo);
  const restored = parseImportedJSON(json);
  assert.equal(restored.jobs.length, demo.jobs.length);
  assert.equal(restored.jobs[0].works.length, 2);
  assert.equal(restored.isDemo, false);

  const csv = exportJobsCSV(demo);
  assert.ok(csv.startsWith('\uFEFFДата;Объект;Виды работ;Оплата;Статус;Дата сдачи;'));
  assert.ok(csv.includes('Топосъёмка (450), Разбивка (200)'));
  assert.ok(csv.includes('Не оплачено'));
  assert.ok(csv.includes('Не указана'));
});

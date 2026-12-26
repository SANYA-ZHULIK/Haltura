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

test('supports optional null amount, phone number, and handedOver with date', () => {
  const noAmount = normalizeJob({
    title: 'Вынос осей',
    amount: '',
    phone: '+375 29 111-22-33',
    status: 'awaiting_payment',
    handedOver: true,
    handedOverAt: '2026-12-26'
  });
  assert.equal(noAmount.amount, null);
  assert.equal(noAmount.phone, '+375 29 111-22-33');
  assert.equal(noAmount.handedOver, true);
  assert.equal(noAmount.handedOverAt, '2026-12-26');

  const notHanded = normalizeJob({ title: 'Тест', handedOver: false, handedOverAt: '2026-12-26' });
  assert.equal(notHanded.handedOverAt, '');

  const st = normalizeState({ settings: { theme: 'graphite', currency: 'BYN' }, jobs: [noAmount] });
  assert.equal(st.settings.theme, 'graphite');
});

test('computeMetrics dynamically builds chart buckets for month, year, and all periods', () => {
  const state = createEmptyState({ currency: 'BYN' });
  state.jobs = [
    normalizeJob({ title: 'Топо', workTypeId: 'topo', date: '2026-12-05', amount: 600, status: 'paid', handedOver: true }),
    normalizeJob({ title: 'Плита', workTypeId: 'asbuilt', date: '2026-12-15', amount: 800, status: 'awaiting_payment', handedOver: false }),
    normalizeJob({ title: 'Старый проект', workTypeId: 'layout', date: '2025-08-10', amount: 500, status: 'paid', handedOver: true })
  ];

  // Month: 5 weekly buckets
  const mMonth = computeMetrics(state, { period: 'month', monthKey: '2026-12', year: 2026 });
  assert.equal(mMonth.received, 600);
  assert.equal(mMonth.awaitingSum, 800);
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

test('JSON backup round-trip and CSV export handle handedOverAt and unset amounts', () => {
  const demo = createDemoState('2026-12');
  const json = exportStateJSON(demo);
  const restored = parseImportedJSON(json);
  assert.equal(restored.jobs.length, demo.jobs.length);
  assert.equal(restored.isDemo, false);

  const csv = exportJobsCSV(demo);
  assert.ok(csv.startsWith('\uFEFFДата;Объект;Вид работ;Оплата;Статус;Дата сдачи;'));
  assert.ok(csv.includes('Не оплачено'));
  assert.ok(csv.includes('Не указана'));
});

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

test('defines 3 work types, 2 statuses, and 3 themes', () => {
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

test('supports optional null amount and optional phone number', () => {
  const noAmount = normalizeJob({ title: 'Вынос осей', amount: '', phone: '+375 29 111-22-33', status: 'awaiting_payment' });
  assert.equal(noAmount.amount, null);
  assert.equal(noAmount.phone, '+375 29 111-22-33');
  assert.equal(noAmount.status, 'awaiting_payment');

  const withAmount = normalizeJob({ title: 'Топосъёмка', amount: 550, status: 'paid' });
  assert.equal(withAmount.amount, 550);
  assert.equal(withAmount.phone, '');

  const st = normalizeState({ settings: { theme: 'graphite', currency: 'BYN' }, jobs: [noAmount, withAmount] });
  assert.equal(st.settings.theme, 'graphite');
});

test('computeMetrics handles nullable amounts and binary status totals cleanly', () => {
  const state = createEmptyState({ currency: 'BYN' });
  state.jobs = [
    normalizeJob({ title: 'Топо 15 сот.', workTypeId: 'topo', date: '2026-12-05', amount: 600, status: 'paid' }),
    normalizeJob({ title: 'Плита', workTypeId: 'asbuilt', date: '2026-12-10', amount: 800, status: 'awaiting_payment' }),
    normalizeJob({ title: 'Разбивка', workTypeId: 'layout', date: '2026-12-18', amount: null, status: 'awaiting_payment' })
  ];

  const m = computeMetrics(state, { period: 'month', monthKey: '2026-12', year: 2026 });
  assert.equal(m.received, 600);
  assert.equal(m.awaitingSum, 800);
  assert.equal(m.totalContract, 1400);
  assert.equal(m.typeStats[2].count, 1);
  assert.equal(m.typeStats[2].sum, 0);
});

test('JSON backup round-trip and CSV export handle unset amounts cleanly', () => {
  const demo = createDemoState('2026-12');
  const json = exportStateJSON(demo);
  const restored = parseImportedJSON(json);
  assert.equal(restored.jobs.length, demo.jobs.length);
  assert.equal(restored.isDemo, false);

  const csv = exportJobsCSV(demo);
  assert.ok(csv.startsWith('\uFEFFДата;Объект;Вид работ;Статус;'));
  assert.ok(csv.includes('Не указана'));
});

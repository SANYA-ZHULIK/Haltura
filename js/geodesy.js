import { WORK_TYPES, shiftMonthKey } from './storage.js';

const MONTHS_SHORT = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];
const MONTHS_GEN = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

export function formatNumber(val) {
  const n = Number(val) || 0;
  const rounded = Math.round(n * 100) / 100;
  const hasDecimals = Math.abs(rounded % 1) > 0.001;
  const formatted = Math.abs(rounded).toLocaleString('ru-RU', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2
  });
  return rounded < 0 ? `−${formatted}` : formatted;
}

export function formatMoney(val, currency = 'BYN') {
  return `${formatNumber(val)} ${currency}`;
}

export function formatMonthCompact(monthKey) {
  const [y, m] = monthKey.split('-').map(Number);
  return `${MONTHS_SHORT[(m || 1) - 1]} ${y}`;
}

export function formatShortDate(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  const [, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS_GEN[(m || 1) - 1]}`;
}

export function formatFullDate(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '—';
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS_GEN[(m || 1) - 1]} ${y}`;
}

function numericAmount(job) {
  return job.amount === null || job.amount === undefined ? 0 : (Number(job.amount) || 0);
}

export function computeMetrics(state, { period = 'month', monthKey, year }) {
  const currency = state.settings?.currency || 'BYN';
  const allJobs = [...(state.jobs || [])].sort((a, b) => b.date.localeCompare(a.date));

  const scopedJobs = allJobs.filter((j) => {
    if (period === 'month') return j.date.startsWith(monthKey);
    if (period === 'year') return j.date.startsWith(String(year));
    return true;
  });

  const received = round2(
    scopedJobs
      .filter((j) => j.status === 'paid')
      .reduce((s, j) => s + numericAmount(j), 0)
  );

  const awaitingSum = round2(
    scopedJobs
      .filter((j) => j.status === 'awaiting_payment')
      .reduce((s, j) => s + numericAmount(j), 0)
  );

  const totalContract = round2(scopedJobs.reduce((s, j) => s + numericAmount(j), 0));

  // 3 work types breakdown
  const typeStats = WORK_TYPES.map((wt) => {
    const items = scopedJobs.filter((j) => j.workTypeId === wt.id);
    const sum = round2(items.reduce((s, j) => s + numericAmount(j), 0));
    const share = totalContract > 0 ? Math.round((sum / totalContract) * 100) : 0;
    return {
      ...wt,
      count: items.length,
      sum,
      share
    };
  });

  // 6-month bars ending at selected monthKey (paid jobs)
  const sixMonths = [];
  for (let i = -5; i <= 0; i++) {
    const mk = shiftMonthKey(monthKey, i);
    const items = allJobs.filter((j) => j.date.startsWith(mk) && j.status === 'paid');
    const mReceived = round2(items.reduce((s, j) => s + numericAmount(j), 0));
    const [, mNum] = mk.split('-').map(Number);
    sixMonths.push({
      monthKey: mk,
      label: MONTHS_SHORT[(mNum || 1) - 1],
      received: mReceived,
      count: items.length
    });
  }

  return {
    currency,
    allJobs,
    scopedJobs,
    received,
    awaitingSum,
    totalContract,
    typeStats,
    sixMonths
  };
}

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

import { WORK_TYPES, getWorkType, shiftMonthKey } from './storage.js';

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

export function getRemaining(job) {
  return Math.max(0, Math.round(((Number(job.amount) || 0) - (Number(job.paidAmount) || 0)) * 100) / 100);
}

export function getNet(job) {
  return Math.round(((Number(job.paidAmount) || 0) - (Number(job.expenses) || 0)) * 100) / 100;
}

export function computeMetrics(state, { period = 'month', monthKey, year }) {
  const currency = state.settings?.currency || 'BYN';
  const allJobs = [...(state.jobs || [])].sort((a, b) => b.date.localeCompare(a.date));

  const scopedJobs = allJobs.filter((j) => {
    if (period === 'month') return j.date.startsWith(monthKey);
    if (period === 'year') return j.date.startsWith(String(year));
    return true;
  });

  const received = round2(scopedJobs.reduce((s, j) => s + (Number(j.paidAmount) || 0), 0));
  const totalContract = round2(scopedJobs.reduce((s, j) => s + (Number(j.amount) || 0), 0));
  const expenses = round2(scopedJobs.reduce((s, j) => s + (Number(j.expenses) || 0), 0));
  const netProfit = round2(received - expenses);

  // Unpaid debt & active work in current scope + global totals
  const awaitingSum = round2(
    scopedJobs
      .filter((j) => j.status === 'awaiting_payment')
      .reduce((s, j) => s + getRemaining(j), 0)
  );
  const inProgressSum = round2(
    scopedJobs
      .filter((j) => j.status === 'in_progress')
      .reduce((s, j) => s + getRemaining(j), 0)
  );

  // Hourly rate over jobs that recorded hours
  const timedJobs = scopedJobs.filter((j) => Number(j.hours) > 0);
  const timedHours = timedJobs.reduce((s, j) => s + Number(j.hours), 0);
  const timedNet = timedJobs.reduce((s, j) => s + Math.max(0, (Number(j.amount) || 0) - (Number(j.expenses) || 0)), 0);
  const hourlyRate = timedHours > 0 ? Math.round(timedNet / timedHours) : 0;

  // Exactly 3 work types breakdown
  const typeStats = WORK_TYPES.map((wt) => {
    const items = scopedJobs.filter((j) => j.workTypeId === wt.id);
    const sum = round2(items.reduce((s, j) => s + (Number(j.amount) || 0), 0));
    const paid = round2(items.reduce((s, j) => s + (Number(j.paidAmount) || 0), 0));
    const exp = round2(items.reduce((s, j) => s + (Number(j.expenses) || 0), 0));
    const avg = items.length > 0 ? round2(sum / items.length) : 0;
    const share = totalContract > 0 ? Math.round((sum / totalContract) * 100) : 0;
    return {
      ...wt,
      count: items.length,
      sum,
      paid,
      net: round2(paid - exp),
      avg,
      share
    };
  });

  // 6-month bars ending at selected monthKey
  const sixMonths = [];
  for (let i = -5; i <= 0; i++) {
    const mk = shiftMonthKey(monthKey, i);
    const items = allJobs.filter((j) => j.date.startsWith(mk));
    const mReceived = round2(items.reduce((s, j) => s + (Number(j.paidAmount) || 0), 0));
    const mExp = round2(items.reduce((s, j) => s + (Number(j.expenses) || 0), 0));
    const [, mNum] = mk.split('-').map(Number);
    sixMonths.push({
      monthKey: mk,
      label: MONTHS_SHORT[(mNum || 1) - 1],
      received: mReceived,
      net: round2(mReceived - mExp),
      count: items.length
    });
  }

  // Client aggregation over scoped jobs (or all jobs for full client summary)
  const clientMap = new Map();
  for (const j of allJobs) {
    const name = j.clientName || 'Частный заказчик';
    const key = name.toLowerCase();
    if (!clientMap.has(key)) {
      clientMap.set(key, { name, count: 0, total: 0, paid: 0, debt: 0, inWork: 0 });
    }
    const c = clientMap.get(key);
    c.count += 1;
    c.total = round2(c.total + j.amount);
    c.paid = round2(c.paid + j.paidAmount);
    if (j.status === 'awaiting_payment') c.debt = round2(c.debt + getRemaining(j));
    if (j.status === 'in_progress') c.inWork = round2(c.inWork + getRemaining(j));
  }
  const clients = Array.from(clientMap.values()).sort((a, b) => {
    if (b.debt !== a.debt) return b.debt - a.debt;
    return b.total - a.total;
  });

  return {
    currency,
    allJobs,
    scopedJobs,
    received,
    totalContract,
    expenses,
    netProfit,
    awaitingSum,
    inProgressSum,
    hourlyRate,
    typeStats,
    sixMonths,
    clients
  };
}

export function calculateEstimate({ workTypeId, quantity, rate, travel }) {
  const wt = getWorkType(workTypeId);
  const qty = Math.max(0, Number(quantity) || 0);
  const unitRate = Math.max(0, Number(rate) || 0);
  const travelFee = Math.max(0, Number(travel) || 0);
  const base = round2(qty * unitRate);
  const total = round2(base + travelFee);
  return { workType: wt, qty, unitRate, travelFee, base, total };
}

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

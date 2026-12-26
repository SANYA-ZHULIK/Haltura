import { DEFAULT_CURRENCY, WORK_TYPES, getJobWorks, shiftMonthKey } from './storage.js';

const MONTHS_NOM = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
const MONTHS_SHORT = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];
const MONTHS_LETTER = ['Я', 'Ф', 'М', 'А', 'М', 'И', 'И', 'А', 'С', 'О', 'Н', 'Д'];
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

export function formatMonthFull(monthKey) {
  const [y, m] = monthKey.split('-').map(Number);
  return `${MONTHS_NOM[(m || 1) - 1]} ${y}`;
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

function summarizeBucket(items, label, fullLabel) {
  const paid = round2(items.filter((j) => j.status === 'paid').reduce((s, j) => s + numericAmount(j), 0));
  const unpaid = round2(items.filter((j) => j.status !== 'paid').reduce((s, j) => s + numericAmount(j), 0));
  return {
    label,
    fullLabel,
    paid,
    unpaid,
    total: round2(paid + unpaid),
    count: items.length
  };
}

function buildDynamicChart(allJobs, scopedJobs, { period, monthKey, year }) {
  let title = '';
  let subtitle = '';
  let buckets = [];

  if (period === 'month') {
    const [y, m] = monthKey.split('-').map(Number);
    const daysInMonth = new Date(y, m, 0).getDate();
    const gen = MONTHS_GEN[(m || 1) - 1];
    title = formatMonthFull(monthKey);
    subtitle = 'По неделям';
    const ranges = [
      [1, 6],
      [7, 12],
      [13, 18],
      [19, 24],
      [25, daysInMonth]
    ];
    buckets = ranges.map(([start, end]) => {
      const items = scopedJobs.filter((j) => {
        const d = Number(j.date.slice(8, 10));
        return d >= start && d <= end;
      });
      return summarizeBucket(items, `${start}–${end}`, `${start}–${end} ${gen}`);
    });
  } else if (period === 'year') {
    title = `${year} год`;
    subtitle = 'По месяцам';
    for (let m = 1; m <= 12; m++) {
      const mk = `${year}-${String(m).padStart(2, '0')}`;
      const items = scopedJobs.filter((j) => j.date.startsWith(mk));
      buckets.push(summarizeBucket(items, MONTHS_LETTER[m - 1], `${MONTHS_NOM[m - 1]} ${year}`));
    }
  } else {
    title = 'За всё время';
    const years = Array.from(new Set(allJobs.map((j) => j.date.slice(0, 4)).filter(Boolean))).sort();
    if (years.length >= 2) {
      subtitle = 'По годам';
      buckets = years.map((yr) => {
        const items = allJobs.filter((j) => j.date.startsWith(yr));
        return summarizeBucket(items, yr, `${yr} год`);
      });
    } else {
      subtitle = 'По месяцам';
      const sortedMonths = Array.from(new Set(allJobs.map((j) => j.date.slice(0, 7)).filter(Boolean))).sort();
      let monthKeys = [];
      if (sortedMonths.length === 0) {
        for (let i = -5; i <= 0; i++) monthKeys.push(shiftMonthKey(monthKey, i));
      } else {
        const first = sortedMonths[0];
        const last = sortedMonths[sortedMonths.length - 1];
        let cur = first;
        while (cur <= last && monthKeys.length < 12) {
          monthKeys.push(cur);
          cur = shiftMonthKey(cur, 1);
        }
        if (monthKeys.length < 4) {
          monthKeys = [];
          for (let i = -5; i <= 0; i++) monthKeys.push(shiftMonthKey(last, i));
        }
      }
      buckets = monthKeys.map((mk) => {
        const items = allJobs.filter((j) => j.date.startsWith(mk));
        const [y, m] = mk.split('-').map(Number);
        const lbl = monthKeys.length > 8 ? MONTHS_LETTER[(m || 1) - 1] : MONTHS_SHORT[(m || 1) - 1];
        return summarizeBucket(items, lbl, `${MONTHS_NOM[(m || 1) - 1]} ${y}`);
      });
    }
  }

  let defaultIdx = Math.max(0, buckets.length - 1);
  let maxVal = -1;
  buckets.forEach((b, i) => {
    if (b.paid > maxVal) {
      maxVal = b.paid;
      defaultIdx = i;
    }
  });
  if (maxVal <= 0) {
    buckets.forEach((b, i) => {
      if (b.total > maxVal) {
        maxVal = b.total;
        defaultIdx = i;
      }
    });
  }

  return { title, subtitle, buckets, defaultIdx };
}

export function computeMetrics(state, { period = 'month', monthKey, year }) {
  const currency = DEFAULT_CURRENCY;
  const allJobs = [...(state.jobs || [])].sort((a, b) => b.date.localeCompare(a.date));

  const scopedJobs = allJobs.filter((j) => {
    if (period === 'month') return j.date.startsWith(monthKey);
    if (period === 'year') return j.date.startsWith(String(year));
    return true;
  });

  // Handed-over jobs stay included in all financial totals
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

  const typeStats = WORK_TYPES.map((wt) => {
    let count = 0;
    let sum = 0;
    for (const j of scopedJobs) {
      const match = getJobWorks(j).find((w) => w.workTypeId === wt.id);
      if (match) {
        count += 1;
        sum += match.amount === null || match.amount === undefined ? 0 : (Number(match.amount) || 0);
      }
    }
    sum = round2(sum);
    const share = totalContract > 0 ? Math.round((sum / totalContract) * 100) : 0;
    return {
      ...wt,
      count,
      sum,
      share
    };
  });

  const chart = buildDynamicChart(allJobs, scopedJobs, { period, monthKey, year });

  return {
    currency,
    allJobs,
    scopedJobs,
    received,
    awaitingSum,
    totalContract,
    typeStats,
    chart
  };
}

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

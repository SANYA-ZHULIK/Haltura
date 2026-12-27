import { uid } from './utils.js';

export const STORAGE_KEY = 'levak_geo_v1';
const LEGACY_STORAGE_KEY = 'haltura_geo_v1';
export const DEFAULT_CURRENCY = 'BYN';
export const THEMES = ['dark', 'graphite', 'light'];

export const WORK_TYPES = [
  {
    id: 'topo',
    name: 'Топографические съёмки',
    singular: 'Топографическая съёмка',
    shortName: 'Топосъёмка',
    colorVar: 'var(--violet)'
  },
  {
    id: 'asbuilt',
    name: 'Исполнительные съёмки',
    singular: 'Исполнительная съёмка',
    shortName: 'Исполнительная',
    colorVar: 'var(--amber)'
  },
  {
    id: 'layout',
    name: 'Разбивочные работы',
    singular: 'Разбивочные работы',
    shortName: 'Разбивка',
    colorVar: 'var(--sky)'
  }
];

export const STATUSES = [
  { id: 'awaiting_payment', label: 'Не оплачено', css: 'is-unpaid' },
  { id: 'partial', label: 'Частично', css: 'is-partial' },
  { id: 'paid', label: 'Оплачен', css: 'is-paid' }
];

export function getWorkType(id) {
  return WORK_TYPES.find((w) => w.id === id) || WORK_TYPES[0];
}

export function getStatus(id) {
  return STATUSES.find((s) => s.id === id) || STATUSES[0];
}

export function getJobWorks(job) {
  if (Array.isArray(job?.works) && job.works.length > 0) {
    return job.works;
  }
  return [{
    id: 'w0',
    workTypeId: WORK_TYPES.some((w) => w.id === job?.workTypeId) ? job.workTypeId : 'topo',
    amount: job?.amount ?? null,
    paid: job?.status === 'paid'
  }];
}

export function getPaymentStats(job) {
  const works = getJobWorks(job);
  const total = works.length;
  let paidCount = 0;
  let paidAmount = 0;
  let unpaidAmount = 0;

  for (const w of works) {
    const amt = w.amount === null || w.amount === undefined ? 0 : (Number(w.amount) || 0);
    if (w.paid) {
      paidCount += 1;
      paidAmount += amt;
    } else {
      unpaidAmount += amt;
    }
  }

  return {
    paidCount,
    total,
    paidAmount: Math.round(paidAmount * 100) / 100,
    unpaidAmount: Math.round(unpaidAmount * 100) / 100,
    all: total > 0 && paidCount === total,
    partial: paidCount > 0 && paidCount < total,
    none: paidCount === 0
  };
}

export function syncJobPayment(job) {
  const ps = getPaymentStats(job);
  job.status = ps.all ? 'paid' : (ps.partial ? 'partial' : 'awaiting_payment');
  return job;
}

export function getTodayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getCurrentMonthKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function shiftMonthKey(monthKey, delta) {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function makeDateInMonth(monthKey, day) {
  const [y, m] = monthKey.split('-').map(Number);
  const maxDay = new Date(y, m, 0).getDate();
  const clamped = Math.max(1, Math.min(maxDay, day));
  return `${y}-${String(m).padStart(2, '0')}-${String(clamped).padStart(2, '0')}`;
}

function normalizeOptionalAmount(val) {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  if (Number.isFinite(n) && n > 0) {
    return Math.round(n * 100) / 100;
  }
  return null;
}

function normalizeISODate(val) {
  const s = String(val || '');
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '';
}

export function createEmptyState(settings = {}) {
  return {
    version: 7,
    isDemo: false,
    settings: {
      theme: THEMES.includes(settings.theme) ? settings.theme : 'dark',
      currency: DEFAULT_CURRENCY
    },
    jobs: []
  };
}

export function createDemoState(anchorMonth = getCurrentMonthKey()) {
  const m0 = anchorMonth;
  const m1 = shiftMonthKey(m0, -1);
  const m2 = shiftMonthKey(m0, -2);
  const m3 = shiftMonthKey(m0, -3);
  const m4 = shiftMonthKey(m0, -4);
  const m5 = shiftMonthKey(m0, -5);

  const rawJobs = [
    {
      id: uid(),
      title: 'Участок 15 сот.',
      works: [
        { id: uid(), workTypeId: 'topo', amount: 450, paid: true },
        { id: uid(), workTypeId: 'layout', amount: 200, paid: true }
      ],
      date: makeDateInMonth(m0, 5),
      phone: '+375 29 614-22-10',
      handedOver: true,
      handedOverAt: makeDateInMonth(m0, 7),
      note: 'М 1:500, DWG + PDF, вынос углов'
    },
    {
      id: uid(),
      title: 'Плита перекрытия, дом 3',
      works: [
        { id: uid(), workTypeId: 'asbuilt', amount: 480, paid: true },
        { id: uid(), workTypeId: 'layout', amount: 300, paid: false }
      ],
      date: makeDateInMonth(m0, 12),
      phone: '+375 33 380-45-19',
      handedOver: false,
      handedOverAt: '',
      note: 'Передать PDF и DWG'
    },
    {
      id: uid(),
      title: 'Вынос 10 осей фундамента',
      works: [{ id: uid(), workTypeId: 'layout', amount: null, paid: false }],
      date: makeDateInMonth(m0, 18),
      phone: '+375 29 771-10-44',
      handedOver: false,
      handedOverAt: '',
      note: 'Сумму уточнить после выезда'
    },
    {
      id: uid(),
      title: 'Вынос 6 точек границ',
      works: [{ id: uid(), workTypeId: 'layout', amount: 260, paid: true }],
      date: makeDateInMonth(m0, 22),
      phone: '',
      handedOver: false,
      handedOverAt: '',
      note: ''
    },
    {
      id: uid(),
      title: 'Сети НВК',
      works: [{ id: uid(), workTypeId: 'asbuilt', amount: 840, paid: true }],
      date: makeDateInMonth(m1, 9),
      phone: '',
      handedOver: true,
      handedOverAt: makeDateInMonth(m1, 11),
      note: ''
    },
    {
      id: uid(),
      title: 'Участок 12 сот. под газ',
      works: [{ id: uid(), workTypeId: 'topo', amount: 540, paid: true }],
      date: makeDateInMonth(m1, 19),
      phone: '',
      handedOver: true,
      handedOverAt: makeDateInMonth(m1, 21),
      note: ''
    },
    {
      id: uid(),
      title: 'Участок 25 сот.',
      works: [{ id: uid(), workTypeId: 'topo', amount: 920, paid: true }],
      date: makeDateInMonth(m2, 16),
      phone: '',
      handedOver: true,
      handedOverAt: makeDateInMonth(m2, 19),
      note: ''
    },
    {
      id: uid(),
      title: 'Колонны ангара (16 точек)',
      works: [{ id: uid(), workTypeId: 'layout', amount: 580, paid: true }],
      date: makeDateInMonth(m2, 24),
      phone: '',
      handedOver: true,
      handedOverAt: makeDateInMonth(m2, 25),
      note: ''
    },
    {
      id: uid(),
      title: 'Свайное поле',
      works: [{ id: uid(), workTypeId: 'asbuilt', amount: 890, paid: true }],
      date: makeDateInMonth(m3, 14),
      phone: '',
      handedOver: true,
      handedOverAt: makeDateInMonth(m3, 16),
      note: ''
    },
    {
      id: uid(),
      title: 'Котлован + дно',
      works: [{ id: uid(), workTypeId: 'layout', amount: 460, paid: true }],
      date: makeDateInMonth(m4, 15),
      phone: '',
      handedOver: true,
      handedOverAt: makeDateInMonth(m4, 16),
      note: ''
    },
    {
      id: uid(),
      title: 'Участок 18 сот.',
      works: [{ id: uid(), workTypeId: 'topo', amount: 720, paid: true }],
      date: makeDateInMonth(m5, 19),
      phone: '',
      handedOver: true,
      handedOverAt: makeDateInMonth(m5, 22),
      note: ''
    }
  ];

  return {
    version: 7,
    isDemo: true,
    settings: {
      theme: 'dark',
      currency: DEFAULT_CURRENCY
    },
    jobs: rawJobs.map(normalizeJob)
  };
}

export function normalizeJob(raw) {
  const legacyPaid = raw.status === 'paid';
  let works = [];

  if (Array.isArray(raw.works) && raw.works.length > 0) {
    const hasPaidFlags = raw.works.some((item) => typeof item?.paid === 'boolean');
    for (const item of raw.works) {
      const wtId = WORK_TYPES.some((w) => w.id === item?.workTypeId) ? item.workTypeId : 'topo';
      works.push({
        id: String(item?.id || uid()),
        workTypeId: wtId,
        amount: normalizeOptionalAmount(item?.amount),
        paid: hasPaidFlags ? Boolean(item?.paid) : legacyPaid
      });
    }
  }

  if (works.length === 0) {
    const wtId = WORK_TYPES.some((w) => w.id === raw.workTypeId) ? raw.workTypeId : 'topo';
    works = [{
      id: uid(),
      workTypeId: wtId,
      amount: normalizeOptionalAmount(raw.amount),
      paid: legacyPaid
    }];
  }

  const priced = works.filter((w) => w.amount !== null);
  const totalAmount = priced.length > 0
    ? Math.round(priced.reduce((sum, w) => sum + w.amount, 0) * 100) / 100
    : null;

  const handedOver = Boolean(raw.handedOver);
  const handedOverAt = handedOver ? normalizeISODate(raw.handedOverAt) : '';

  const job = {
    id: String(raw.id || uid()),
    title: String(raw.title || 'Без названия').trim(),
    workTypeId: works[0].workTypeId,
    works,
    date: normalizeISODate(raw.date) || getTodayISO(),
    amount: totalAmount,
    phone: String(raw.phone || '').trim(),
    status: 'awaiting_payment',
    handedOver,
    handedOverAt,
    note: String(raw.note || '').trim()
  };

  return syncJobPayment(job);
}

export function normalizeState(raw) {
  if (!raw || typeof raw !== 'object') return createDemoState();
  const theme = THEMES.includes(raw.settings?.theme) ? raw.settings.theme : 'dark';
  const jobs = Array.isArray(raw.jobs) ? raw.jobs.map(normalizeJob) : [];
  return {
    version: 7,
    isDemo: Boolean(raw.isDemo),
    settings: { theme, currency: DEFAULT_CURRENCY },
    jobs
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return createDemoState();
    return normalizeState(JSON.parse(raw));
  } catch (_) {
    return createDemoState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (_) {
    // ignore storage limits
  }
}

export function exportStateJSON(state) {
  return JSON.stringify(
    {
      app: 'levak-geodesy',
      exportedAt: new Date().toISOString(),
      ...state
    },
    null,
    2
  );
}

export function parseImportedJSON(text) {
  const parsed = JSON.parse(text);
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.jobs)) {
    throw new Error('Неверный формат файла');
  }
  const normalized = normalizeState(parsed);
  normalized.isDemo = false;
  return normalized;
}

export function exportJobsCSV(state) {
  const cur = DEFAULT_CURRENCY;
  const sep = ';';
  const header = [
    'Дата',
    'Объект',
    'Виды работ',
    'Оплата',
    'Статус',
    'Дата сдачи',
    `Сумма (${cur})`,
    'Телефон',
    'Комментарий'
  ];

  const escapeCell = (val) => {
    const s = String(val ?? '').replace(/\r?\n/g, ' ');
    return (s.includes(sep) || s.includes('"')) ? `"${s.replace(/"/g, '""')}"` : s;
  };

  const rows = [...state.jobs]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((j) => {
      const works = getJobWorks(j);
      const ps = getPaymentStats(j);
      const worksLabel = works.length === 1
        ? getWorkType(works[0].workTypeId).name
        : works.map((w) => {
            const wt = getWorkType(w.workTypeId);
            const parts = [];
            if (w.amount !== null) parts.push(String(w.amount));
            if (ps.partial && w.paid) parts.push('оплачен');
            return parts.length > 0 ? `${wt.shortName} (${parts.join(', ')})` : wt.shortName;
          }).join(', ');
      const payLabel = ps.all
        ? 'Оплачен'
        : ps.partial
          ? `Оплачено ${ps.paidCount}/${ps.total}`
          : 'Не оплачено';
      return [
        j.date,
        j.title,
        worksLabel,
        payLabel,
        j.handedOver ? 'Отдан' : 'Не отдан',
        j.handedOverAt || '',
        j.amount === null ? 'Не указана' : j.amount,
        j.phone,
        j.note
      ].map(escapeCell).join(sep);
    });

  return '\uFEFF' + [header.join(sep), ...rows].join('\n');
}

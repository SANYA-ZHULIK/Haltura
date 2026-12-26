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
    colorVar: 'var(--lime)'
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
    workTypeId: WORK_TYPES.some((w) => w.id === job?.workTypeId) ? job.workTypeId : 'topo',
    amount: job?.amount ?? null
  }];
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

export function createEmptyState(settings = {}) {
  return {
    version: 5,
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
        { workTypeId: 'topo', amount: 450 },
        { workTypeId: 'layout', amount: 200 }
      ],
      date: makeDateInMonth(m0, 5),
      phone: '+375 29 614-22-10',
      status: 'paid',
      handedOver: true,
      handedOverAt: makeDateInMonth(m0, 7),
      note: 'М 1:500, DWG + PDF, вынос углов'
    },
    {
      id: uid(),
      title: 'Плита перекрытия, дом 3',
      works: [{ workTypeId: 'asbuilt', amount: 780 }],
      date: makeDateInMonth(m0, 12),
      phone: '+375 33 380-45-19',
      status: 'awaiting_payment',
      handedOver: false,
      handedOverAt: '',
      note: 'Передать PDF и DWG'
    },
    {
      id: uid(),
      title: 'Вынос 10 осей фундамента',
      works: [{ workTypeId: 'layout', amount: null }],
      date: makeDateInMonth(m0, 18),
      phone: '+375 29 771-10-44',
      status: 'awaiting_payment',
      handedOver: false,
      handedOverAt: '',
      note: 'Сумму уточнить после выезда'
    },
    {
      id: uid(),
      title: 'Вынос 6 точек границ',
      works: [{ workTypeId: 'layout', amount: 260 }],
      date: makeDateInMonth(m0, 22),
      phone: '',
      status: 'paid',
      handedOver: false,
      handedOverAt: '',
      note: ''
    },
    {
      id: uid(),
      title: 'Сети НВК',
      works: [{ workTypeId: 'asbuilt', amount: 840 }],
      date: makeDateInMonth(m1, 9),
      phone: '',
      status: 'paid',
      handedOver: true,
      handedOverAt: makeDateInMonth(m1, 11),
      note: ''
    },
    {
      id: uid(),
      title: 'Участок 12 сот. под газ',
      works: [{ workTypeId: 'topo', amount: 540 }],
      date: makeDateInMonth(m1, 19),
      phone: '',
      status: 'paid',
      handedOver: true,
      handedOverAt: makeDateInMonth(m1, 21),
      note: ''
    },
    {
      id: uid(),
      title: 'Участок 25 сот.',
      works: [{ workTypeId: 'topo', amount: 920 }],
      date: makeDateInMonth(m2, 16),
      phone: '',
      status: 'paid',
      handedOver: true,
      handedOverAt: makeDateInMonth(m2, 19),
      note: ''
    },
    {
      id: uid(),
      title: 'Колонны ангара (16 точек)',
      works: [{ workTypeId: 'layout', amount: 580 }],
      date: makeDateInMonth(m2, 24),
      phone: '',
      status: 'paid',
      handedOver: true,
      handedOverAt: makeDateInMonth(m2, 25),
      note: ''
    },
    {
      id: uid(),
      title: 'Свайное поле',
      works: [{ workTypeId: 'asbuilt', amount: 890 }],
      date: makeDateInMonth(m3, 14),
      phone: '',
      status: 'paid',
      handedOver: true,
      handedOverAt: makeDateInMonth(m3, 16),
      note: ''
    },
    {
      id: uid(),
      title: 'Котлован + дно',
      works: [{ workTypeId: 'layout', amount: 460 }],
      date: makeDateInMonth(m4, 15),
      phone: '',
      status: 'paid',
      handedOver: true,
      handedOverAt: makeDateInMonth(m4, 16),
      note: ''
    },
    {
      id: uid(),
      title: 'Участок 18 сот.',
      works: [{ workTypeId: 'topo', amount: 720 }],
      date: makeDateInMonth(m5, 19),
      phone: '',
      status: 'paid',
      handedOver: true,
      handedOverAt: makeDateInMonth(m5, 22),
      note: ''
    }
  ];

  return {
    version: 5,
    isDemo: true,
    settings: {
      theme: 'dark',
      currency: DEFAULT_CURRENCY
    },
    jobs: rawJobs.map(normalizeJob)
  };
}

export function normalizeJob(raw) {
  let works = [];

  if (Array.isArray(raw.works) && raw.works.length > 0) {
    const seen = new Set();
    for (const item of raw.works) {
      const wtId = WORK_TYPES.some((w) => w.id === item?.workTypeId) ? item.workTypeId : 'topo';
      if (seen.has(wtId)) continue;
      seen.add(wtId);
      works.push({
        workTypeId: wtId,
        amount: normalizeOptionalAmount(item?.amount)
      });
    }
  }

  if (works.length === 0) {
    const wtId = WORK_TYPES.some((w) => w.id === raw.workTypeId) ? raw.workTypeId : 'topo';
    works = [{
      workTypeId: wtId,
      amount: normalizeOptionalAmount(raw.amount)
    }];
  }

  const priced = works.filter((w) => w.amount !== null);
  const totalAmount = priced.length > 0
    ? Math.round(priced.reduce((sum, w) => sum + w.amount, 0) * 100) / 100
    : null;

  const status = raw.status === 'paid' ? 'paid' : 'awaiting_payment';
  const handedOver = Boolean(raw.handedOver);
  const rawHandedAt = /^\d{4}-\d{2}-\d{2}$/.test(String(raw.handedOverAt || '')) ? String(raw.handedOverAt) : '';
  const handedOverAt = handedOver ? rawHandedAt : '';

  return {
    id: String(raw.id || uid()),
    title: String(raw.title || 'Без названия').trim(),
    workTypeId: works[0].workTypeId,
    works,
    date: /^\d{4}-\d{2}-\d{2}$/.test(String(raw.date || '')) ? String(raw.date) : getTodayISO(),
    amount: totalAmount,
    phone: String(raw.phone || '').trim(),
    status,
    handedOver,
    handedOverAt,
    note: String(raw.note || '').trim()
  };
}

export function normalizeState(raw) {
  if (!raw || typeof raw !== 'object') return createDemoState();
  const theme = THEMES.includes(raw.settings?.theme) ? raw.settings.theme : 'dark';
  const jobs = Array.isArray(raw.jobs) ? raw.jobs.map(normalizeJob) : [];
  return {
    version: 5,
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
      const worksLabel = works.length === 1
        ? getWorkType(works[0].workTypeId).name
        : works.map((w) => {
            const wt = getWorkType(w.workTypeId);
            return w.amount !== null ? `${wt.shortName} (${w.amount})` : wt.shortName;
          }).join(', ');
      const st = getStatus(j.status);
      return [
        j.date,
        j.title,
        worksLabel,
        st.label,
        j.handedOver ? 'Отдан' : 'Не отдан',
        j.handedOverAt || '',
        j.amount === null ? 'Не указана' : j.amount,
        j.phone,
        j.note
      ].map(escapeCell).join(sep);
    });

  return '\uFEFF' + [header.join(sep), ...rows].join('\n');
}

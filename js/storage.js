import { uid } from './utils.js';

export const STORAGE_KEY = 'levak_geo_v1';
const LEGACY_STORAGE_KEY = 'haltura_geo_v1';
export const CURRENCIES = ['BYN', 'RUB', 'USD', 'EUR', 'KZT', 'UAH'];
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

export function createEmptyState(settings = {}) {
  return {
    version: 4,
    isDemo: false,
    settings: {
      theme: 'dark',
      currency: 'BYN',
      ...settings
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

  return {
    version: 4,
    isDemo: true,
    settings: {
      theme: 'dark',
      currency: 'BYN'
    },
    jobs: [
      {
        id: uid(),
        title: 'Участок 15 сот.',
        workTypeId: 'topo',
        date: makeDateInMonth(m0, 5),
        amount: 650,
        phone: '+375 29 614-22-10',
        status: 'paid',
        handedOver: true,
        handedOverAt: makeDateInMonth(m0, 7),
        note: 'М 1:500, DWG + PDF'
      },
      {
        id: uid(),
        title: 'Плита перекрытия, дом 3',
        workTypeId: 'asbuilt',
        date: makeDateInMonth(m0, 12),
        amount: 780,
        phone: '+375 33 380-45-19',
        status: 'awaiting_payment',
        handedOver: false,
        handedOverAt: '',
        note: 'Передать PDF и DWG'
      },
      {
        id: uid(),
        title: 'Вынос 10 осей фундамента',
        workTypeId: 'layout',
        date: makeDateInMonth(m0, 18),
        amount: null,
        phone: '+375 29 771-10-44',
        status: 'awaiting_payment',
        handedOver: false,
        handedOverAt: '',
        note: 'Сумму уточнить после выезда'
      },
      {
        id: uid(),
        title: 'Вынос 6 точек границ',
        workTypeId: 'layout',
        date: makeDateInMonth(m0, 22),
        amount: 260,
        phone: '',
        status: 'paid',
        handedOver: false,
        handedOverAt: '',
        note: ''
      },
      {
        id: uid(),
        title: 'Сети НВК',
        workTypeId: 'asbuilt',
        date: makeDateInMonth(m1, 9),
        amount: 840,
        phone: '',
        status: 'paid',
        handedOver: true,
        handedOverAt: makeDateInMonth(m1, 11),
        note: ''
      },
      {
        id: uid(),
        title: 'Участок 12 сот. под газ',
        workTypeId: 'topo',
        date: makeDateInMonth(m1, 19),
        amount: 540,
        phone: '',
        status: 'paid',
        handedOver: true,
        handedOverAt: makeDateInMonth(m1, 21),
        note: ''
      },
      {
        id: uid(),
        title: 'Участок 25 сот.',
        workTypeId: 'topo',
        date: makeDateInMonth(m2, 16),
        amount: 920,
        phone: '',
        status: 'paid',
        handedOver: true,
        handedOverAt: makeDateInMonth(m2, 19),
        note: ''
      },
      {
        id: uid(),
        title: 'Колонны ангара (16 точек)',
        workTypeId: 'layout',
        date: makeDateInMonth(m2, 24),
        amount: 580,
        phone: '',
        status: 'paid',
        handedOver: true,
        handedOverAt: makeDateInMonth(m2, 25),
        note: ''
      },
      {
        id: uid(),
        title: 'Свайное поле',
        workTypeId: 'asbuilt',
        date: makeDateInMonth(m3, 14),
        amount: 890,
        phone: '',
        status: 'paid',
        handedOver: true,
        handedOverAt: makeDateInMonth(m3, 16),
        note: ''
      },
      {
        id: uid(),
        title: 'Котлован + дно',
        workTypeId: 'layout',
        date: makeDateInMonth(m4, 15),
        amount: 460,
        phone: '',
        status: 'paid',
        handedOver: true,
        handedOverAt: makeDateInMonth(m4, 16),
        note: ''
      },
      {
        id: uid(),
        title: 'Участок 18 сот.',
        workTypeId: 'topo',
        date: makeDateInMonth(m5, 19),
        amount: 720,
        phone: '',
        status: 'paid',
        handedOver: true,
        handedOverAt: makeDateInMonth(m5, 22),
        note: ''
      }
    ]
  };
}

export function normalizeJob(raw) {
  let amount = null;
  if (raw.amount !== null && raw.amount !== undefined && raw.amount !== '') {
    const n = Number(raw.amount);
    if (Number.isFinite(n) && n > 0) {
      amount = Math.round(n * 100) / 100;
    }
  }

  const status = raw.status === 'paid' ? 'paid' : 'awaiting_payment';
  const handedOver = Boolean(raw.handedOver);
  const rawHandedAt = /^\d{4}-\d{2}-\d{2}$/.test(String(raw.handedOverAt || '')) ? String(raw.handedOverAt) : '';
  const handedOverAt = handedOver ? rawHandedAt : '';

  return {
    id: String(raw.id || uid()),
    title: String(raw.title || 'Без названия').trim(),
    workTypeId: WORK_TYPES.some((w) => w.id === raw.workTypeId) ? raw.workTypeId : 'topo',
    date: /^\d{4}-\d{2}-\d{2}$/.test(String(raw.date || '')) ? String(raw.date) : getTodayISO(),
    amount,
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
  const currency = CURRENCIES.includes(raw.settings?.currency) ? raw.settings.currency : 'BYN';
  const jobs = Array.isArray(raw.jobs) ? raw.jobs.map(normalizeJob) : [];
  return {
    version: 4,
    isDemo: Boolean(raw.isDemo),
    settings: { theme, currency },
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
  const cur = state.settings?.currency || 'BYN';
  const sep = ';';
  const header = [
    'Дата',
    'Объект',
    'Вид работ',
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
      const wt = getWorkType(j.workTypeId);
      const st = getStatus(j.status);
      return [
        j.date,
        j.title,
        wt.name,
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

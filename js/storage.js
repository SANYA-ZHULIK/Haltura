import { uid } from './utils.js';

export const STORAGE_KEY = 'haltura_geo_v1';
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
  { id: 'awaiting_payment', label: 'Ждёт оплаты', css: 'is-debt' },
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
    version: 2,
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
    version: 2,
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
        clientName: 'АрхБюро Линия',
        address: 'Боровляны',
        date: makeDateInMonth(m0, 5),
        amount: 650,
        paidAmount: 650,
        expenses: 45,
        status: 'paid',
        note: 'М 1:500, DWG + PDF'
      },
      {
        id: uid(),
        title: 'Плита перекрытия, дом 3',
        workTypeId: 'asbuilt',
        clientName: 'ООО БелСтройМонтаж',
        address: 'ЖК Северный Берег',
        date: makeDateInMonth(m0, 12),
        amount: 780,
        paidAmount: 300,
        expenses: 40,
        status: 'awaiting_payment',
        note: 'Аванс 300'
      },
      {
        id: uid(),
        title: 'Вынос 10 осей фундамента',
        workTypeId: 'layout',
        clientName: 'Дмитрий',
        address: 'Колодищи-2',
        date: makeDateInMonth(m0, 18),
        amount: 420,
        paidAmount: 0,
        expenses: 30,
        status: 'awaiting_payment',
        note: ''
      },
      {
        id: uid(),
        title: 'Вынос 6 точек границ',
        workTypeId: 'layout',
        clientName: 'ИП Ковалёв',
        address: 'Тарасово',
        date: makeDateInMonth(m0, 22),
        amount: 260,
        paidAmount: 260,
        expenses: 25,
        status: 'paid',
        note: ''
      },
      {
        id: uid(),
        title: 'Сети НВК',
        workTypeId: 'asbuilt',
        clientName: 'ООО БелСтройМонтаж',
        address: 'ул. Притыцкого',
        date: makeDateInMonth(m1, 9),
        amount: 840,
        paidAmount: 840,
        expenses: 55,
        status: 'paid',
        note: ''
      },
      {
        id: uid(),
        title: 'Участок 12 сот. под газ',
        workTypeId: 'topo',
        clientName: 'Дмитрий',
        address: 'Ратомка',
        date: makeDateInMonth(m1, 19),
        amount: 540,
        paidAmount: 540,
        expenses: 35,
        status: 'paid',
        note: ''
      },
      {
        id: uid(),
        title: 'Участок 25 сот.',
        workTypeId: 'topo',
        clientName: 'АрхБюро Линия',
        address: 'Заславль',
        date: makeDateInMonth(m2, 16),
        amount: 920,
        paidAmount: 920,
        expenses: 70,
        status: 'paid',
        note: ''
      },
      {
        id: uid(),
        title: 'Колонны ангара (16 точек)',
        workTypeId: 'layout',
        clientName: 'ИП Ковалёв',
        address: 'Фаниполь',
        date: makeDateInMonth(m2, 24),
        amount: 580,
        paidAmount: 580,
        expenses: 50,
        status: 'paid',
        note: ''
      },
      {
        id: uid(),
        title: 'Свайное поле',
        workTypeId: 'asbuilt',
        clientName: 'ООО БелСтройМонтаж',
        address: 'ул. Маяковского',
        date: makeDateInMonth(m3, 14),
        amount: 890,
        paidAmount: 890,
        expenses: 45,
        status: 'paid',
        note: ''
      },
      {
        id: uid(),
        title: 'Котлован + дно',
        workTypeId: 'layout',
        clientName: 'Дмитрий',
        address: 'Ждановичи',
        date: makeDateInMonth(m4, 15),
        amount: 460,
        paidAmount: 460,
        expenses: 30,
        status: 'paid',
        note: ''
      },
      {
        id: uid(),
        title: 'Участок 18 сот.',
        workTypeId: 'topo',
        clientName: 'ИП Ковалёв',
        address: 'Дроздово',
        date: makeDateInMonth(m5, 19),
        amount: 720,
        paidAmount: 720,
        expenses: 50,
        status: 'paid',
        note: ''
      }
    ]
  };
}

export function normalizeJob(raw) {
  const amount = Math.round(Math.max(0, Number(raw.amount) || 0) * 100) / 100;
  let status = raw.status === 'paid' ? 'paid' : 'awaiting_payment';
  let paidAmount = Math.round(Math.max(0, Number(raw.paidAmount) || 0) * 100) / 100;

  if (status === 'paid' && paidAmount < amount) paidAmount = amount;
  if (amount > 0 && paidAmount >= amount) {
    paidAmount = amount;
    status = 'paid';
  }

  return {
    id: String(raw.id || uid()),
    title: String(raw.title || 'Без названия').trim(),
    workTypeId: WORK_TYPES.some((w) => w.id === raw.workTypeId) ? raw.workTypeId : 'topo',
    clientName: String(raw.clientName || '').trim(),
    address: String(raw.address || '').trim(),
    date: /^\d{4}-\d{2}-\d{2}$/.test(String(raw.date || '')) ? String(raw.date) : getTodayISO(),
    amount,
    paidAmount,
    expenses: Math.round(Math.max(0, Number(raw.expenses) || 0) * 100) / 100,
    status,
    note: String(raw.note || '').trim()
  };
}

export function normalizeState(raw) {
  if (!raw || typeof raw !== 'object') return createDemoState();
  const theme = THEMES.includes(raw.settings?.theme) ? raw.settings.theme : 'dark';
  const currency = CURRENCIES.includes(raw.settings?.currency) ? raw.settings.currency : 'BYN';
  const jobs = Array.isArray(raw.jobs) ? raw.jobs.map(normalizeJob) : [];
  return {
    version: 2,
    isDemo: Boolean(raw.isDemo),
    settings: { theme, currency },
    jobs
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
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
    // ignore storage errors
  }
}

export function exportStateJSON(state) {
  return JSON.stringify(
    {
      app: 'haltura-geodesy',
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
    'Заказчик',
    'Адрес',
    'Статус',
    `Сумма (${cur})`,
    `Оплачено (${cur})`,
    `Остаток (${cur})`,
    `Расходы (${cur})`,
    'Заметка'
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
      const remain = Math.max(0, Math.round((j.amount - j.paidAmount) * 100) / 100);
      return [
        j.date, j.title, wt.name, j.clientName, j.address, st.label,
        j.amount, j.paidAmount, remain, j.expenses, j.note
      ].map(escapeCell).join(sep);
    });

  return '\uFEFF' + [header.join(sep), ...rows].join('\n');
}

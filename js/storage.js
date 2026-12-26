import { uid } from './utils.js';

export const STORAGE_KEY = 'haltura_geo_v1';
export const CURRENCIES = ['BYN', 'RUB', 'USD', 'EUR', 'KZT', 'UAH'];

/**
 * Exactly 3 geodesy side-job categories as requested:
 * 1. Топографические съёмки
 * 2. Исполнительные съёмки
 * 3. Разбивочные работы
 */
export const WORK_TYPES = [
  {
    id: 'topo',
    name: 'Топографические съёмки',
    singular: 'Топографическая съёмка',
    shortName: 'Топосъёмка',
    colorVar: 'var(--lime)',
    defaultRate: 65,
    unit: 'сот.',
    rateUnit: 'сотку',
    defaultQty: 10
  },
  {
    id: 'asbuilt',
    name: 'Исполнительные съёмки',
    singular: 'Исполнительная съёмка',
    shortName: 'Исполнительная',
    colorVar: 'var(--amber)',
    defaultRate: 450,
    unit: 'объект',
    rateUnit: 'объект',
    defaultQty: 1
  },
  {
    id: 'layout',
    name: 'Разбивочные работы',
    singular: 'Разбивочные работы',
    shortName: 'Разбивка',
    colorVar: 'var(--sky)',
    defaultRate: 35,
    unit: 'тчк.',
    rateUnit: 'точку',
    defaultQty: 8
  }
];

export const STATUSES = [
  { id: 'in_progress', label: 'В работе', css: 'is-progress' },
  { id: 'awaiting_payment', label: 'Ждёт оплаты', css: 'is-debt' },
  { id: 'paid', label: 'Оплачено', css: 'is-paid' }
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
    version: 1,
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
    version: 1,
    isDemo: true,
    settings: {
      theme: 'dark',
      currency: 'BYN'
    },
    jobs: [
      {
        id: uid(),
        title: 'Участок 15 сот. под проект дома',
        workTypeId: 'topo',
        clientName: 'АрхБюро Линия',
        address: 'Боровляны, ул. Лесная 14',
        date: makeDateInMonth(m0, 5),
        amount: 650,
        paidAmount: 650,
        expenses: 45,
        hours: 6,
        status: 'paid',
        stages: { field: true, office: true, delivered: true },
        note: 'М 1:500, сечение рельефа 0.5 м, выдано в DWG + PDF.'
      },
      {
        id: uid(),
        title: 'Исполнительная плиты перекрытия',
        workTypeId: 'asbuilt',
        clientName: 'ООО БелСтройМонтаж',
        address: 'ЖК Северный Берег, дом 3',
        date: makeDateInMonth(m0, 12),
        amount: 780,
        paidAmount: 300,
        expenses: 40,
        hours: 8,
        status: 'awaiting_payment',
        stages: { field: true, office: true, delivered: true },
        note: 'Аванс 300 получен, ждём закрытие акта.'
      },
      {
        id: uid(),
        title: 'Вынос 10 осей фундамента',
        workTypeId: 'layout',
        clientName: 'Дмитрий (прораб)',
        address: 'Колодищи-2, ул. Тихая',
        date: makeDateInMonth(m0, 18),
        amount: 420,
        paidAmount: 150,
        expenses: 30,
        hours: 3.5,
        status: 'in_progress',
        stages: { field: true, office: false, delivered: false },
        note: 'Арматура Ø12 + схема выноса в PDF.'
      },
      {
        id: uid(),
        title: 'Вынос 6 точек границ участка',
        workTypeId: 'layout',
        clientName: 'ИП Ковалёв',
        address: 'Тарасово, квартал Южный',
        date: makeDateInMonth(m0, 22),
        amount: 260,
        paidAmount: 260,
        expenses: 25,
        hours: 2,
        status: 'paid',
        stages: { field: true, office: true, delivered: true },
        note: ''
      },
      // Previous months for meaningful year/6-month summary
      {
        id: uid(),
        title: 'Исполнительная сетей НВК',
        workTypeId: 'asbuilt',
        clientName: 'ООО БелСтройМонтаж',
        address: 'ул. Притыцкого, об. 12',
        date: makeDateInMonth(m1, 9),
        amount: 840,
        paidAmount: 840,
        expenses: 55,
        hours: 9,
        status: 'paid',
        stages: { field: true, office: true, delivered: true },
        note: 'До засыпки траншеи + каталог колодцев.'
      },
      {
        id: uid(),
        title: 'Топосъёмка 12 сот. под газ',
        workTypeId: 'topo',
        clientName: 'Дмитрий (прораб)',
        address: 'Ратомка, ул. Садовая',
        date: makeDateInMonth(m1, 19),
        amount: 540,
        paidAmount: 540,
        expenses: 35,
        hours: 5.5,
        status: 'paid',
        stages: { field: true, office: true, delivered: true },
        note: ''
      },
      {
        id: uid(),
        title: 'Топосъёмка 25 сот. береговая линия',
        workTypeId: 'topo',
        clientName: 'АрхБюро Линия',
        address: 'Заславль',
        date: makeDateInMonth(m2, 16),
        amount: 920,
        paidAmount: 920,
        expenses: 70,
        hours: 10,
        status: 'paid',
        stages: { field: true, office: true, delivered: true },
        note: 'Сложный рельеф + подеревка.'
      },
      {
        id: uid(),
        title: 'Разбивка колонн ангара (16 точек)',
        workTypeId: 'layout',
        clientName: 'ИП Ковалёв',
        address: 'Фаниполь, промзона',
        date: makeDateInMonth(m2, 24),
        amount: 580,
        paidAmount: 580,
        expenses: 50,
        hours: 5,
        status: 'paid',
        stages: { field: true, office: true, delivered: true },
        note: ''
      },
      {
        id: uid(),
        title: 'Исполнительная свайного поля',
        workTypeId: 'asbuilt',
        clientName: 'ООО БелСтройМонтаж',
        address: 'ул. Маяковского',
        date: makeDateInMonth(m3, 14),
        amount: 890,
        paidAmount: 890,
        expenses: 45,
        hours: 9.5,
        status: 'paid',
        stages: { field: true, office: true, delivered: true },
        note: '86 свай, ведомость отклонений.'
      },
      {
        id: uid(),
        title: 'Разбивка котлована + контроль дна',
        workTypeId: 'layout',
        clientName: 'Дмитрий (прораб)',
        address: 'Ждановичи',
        date: makeDateInMonth(m4, 15),
        amount: 460,
        paidAmount: 460,
        expenses: 30,
        hours: 4,
        status: 'paid',
        stages: { field: true, office: true, delivered: true },
        note: ''
      },
      {
        id: uid(),
        title: 'Топосъёмка 18 сот.',
        workTypeId: 'topo',
        clientName: 'ИП Ковалёв',
        address: 'Дроздово',
        date: makeDateInMonth(m5, 19),
        amount: 720,
        paidAmount: 720,
        expenses: 50,
        hours: 7,
        status: 'paid',
        stages: { field: true, office: true, delivered: true },
        note: ''
      }
    ]
  };
}

export function normalizeJob(raw) {
  const amount = Math.round(Math.max(0, Number(raw.amount) || 0) * 100) / 100;
  let status = STATUSES.some((s) => s.id === raw.status) ? raw.status : 'in_progress';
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
    hours: Math.round(Math.max(0, Number(raw.hours) || 0) * 10) / 10,
    status,
    stages: {
      field: Boolean(raw.stages?.field),
      office: Boolean(raw.stages?.office),
      delivered: Boolean(raw.stages?.delivered)
    },
    note: String(raw.note || '').trim()
  };
}

export function normalizeState(raw) {
  if (!raw || typeof raw !== 'object') return createDemoState();
  const theme = raw.settings?.theme === 'light' ? 'light' : 'dark';
  const currency = CURRENCIES.includes(raw.settings?.currency) ? raw.settings.currency : 'BYN';
  const jobs = Array.isArray(raw.jobs) ? raw.jobs.map(normalizeJob) : [];
  return {
    version: 1,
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
    // ignore storage limits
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
    throw new Error('Неверный формат JSON-файла');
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
    `Чистыми (${cur})`,
    'Часы',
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
      const net = Math.round((j.paidAmount - j.expenses) * 100) / 100;
      return [
        j.date, j.title, wt.name, j.clientName, j.address, st.label,
        j.amount, j.paidAmount, remain, j.expenses, net, j.hours || '', j.note
      ].map(escapeCell).join(sep);
    });

  return '\uFEFF' + [header.join(sep), ...rows].join('\n');
}

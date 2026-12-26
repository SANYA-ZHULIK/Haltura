import {
  CURRENCIES,
  STATUSES,
  THEMES,
  WORK_TYPES,
  createDemoState,
  createEmptyState,
  exportJobsCSV,
  exportStateJSON,
  getCurrentMonthKey,
  getStatus,
  getTodayISO,
  getWorkType,
  loadState,
  normalizeJob,
  parseImportedJSON,
  saveState,
  shiftMonthKey
} from './storage.js';
import {
  computeMetrics,
  formatFullDate,
  formatMoney,
  formatMonthCompact,
  formatNumber,
  formatShortDate
} from './geodesy.js';
import {
  SVG_COPY,
  SVG_GRAPHITE,
  SVG_MOON,
  SVG_SEARCH,
  SVG_SUN,
  copyText,
  esc,
  parseAmount,
  pluralize,
  uid
} from './utils.js';

let state = loadState();
let activeView = 'journal'; // 'journal' | 'summary'
let period = 'month';       // 'month' | 'year' | 'all'
let selectedMonth = getCurrentMonthKey();
let selectedYear = Number(selectedMonth.slice(0, 4));

// Journal filters
let filterType = 'all';     // 'all' | 'topo' | 'asbuilt' | 'layout'
let filterStatus = 'all';   // 'all' | 'awaiting_payment' | 'paid'
let searchQuery = '';

// Summary bar selection
let activeBarIdx = 5;

const workspaceEl = document.getElementById('workspace');
const btnTheme = document.getElementById('btn-theme');
const btnSettings = document.getElementById('btn-settings');
const btnAddJob = document.getElementById('btn-add-job');
const dateStepper = document.getElementById('date-stepper');
const stepLabel = document.getElementById('btn-step-now');
const modalBackdrop = document.getElementById('modal-backdrop');
const modalTitle = document.getElementById('modal-title');
const modalBody = document.getElementById('modal-body');
const toastHost = document.getElementById('toast-host');
const importFileInput = document.getElementById('import-file-input');

const THEME_META = {
  dark: { label: 'Тёмная', color: '#0A0A0C', icon: SVG_MOON },
  graphite: { label: 'Графит', color: '#1C1E23', icon: SVG_GRAPHITE },
  light: { label: 'Светлая', color: '#F5F5F7', icon: SVG_SUN }
};

let isModalOpen = false;
let toastTimer = null;

function persist() {
  saveState(state);
}

function showToast(msg) {
  toastHost.innerHTML = `<div class="toast">${esc(msg)}</div>`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastHost.innerHTML = '';
  }, 2100);
}

function applyTheme(theme) {
  const safe = THEMES.includes(theme) ? theme : 'dark';
  const meta = THEME_META[safe];
  document.documentElement.setAttribute('data-theme', safe);
  const metaTag = document.getElementById('meta-theme-color');
  if (metaTag) metaTag.setAttribute('content', meta.color);
  btnTheme.innerHTML = meta.icon;
  btnTheme.setAttribute('title', `Тема: ${meta.label}`);
}

function openModal(title, html) {
  modalTitle.textContent = title;
  modalBody.innerHTML = html;
  modalBody.scrollTop = 0;
  isModalOpen = true;
  document.body.classList.add('modal-open');
  document.body.style.overflow = 'hidden';
  modalBackdrop.setAttribute('aria-hidden', 'false');
  requestAnimationFrame(() => modalBackdrop.classList.add('is-open'));
}

function closeModal() {
  if (!isModalOpen) return;
  isModalOpen = false;
  modalBackdrop.classList.remove('is-open');
  modalBackdrop.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('modal-open');
  document.body.style.overflow = '';
  setTimeout(() => {
    if (!isModalOpen) modalBody.innerHTML = '';
  }, 220);
}

function getMetrics() {
  return computeMetrics(state, { period, monthKey: selectedMonth, year: selectedYear });
}

function syncControls() {
  document.querySelectorAll('.seg-pill[data-period]').forEach((b) => {
    b.classList.toggle('active', b.dataset.period === period);
  });
  document.querySelectorAll('.dock-item[data-view]').forEach((b) => {
    b.classList.toggle('active', b.dataset.view === activeView);
  });

  if (period === 'all') {
    dateStepper.hidden = true;
  } else {
    dateStepper.hidden = false;
    stepLabel.textContent = period === 'month' ? formatMonthCompact(selectedMonth) : `${selectedYear}`;
  }
}

function getFilteredJobs(m) {
  const q = searchQuery.trim().toLowerCase();
  return m.scopedJobs.filter((j) => {
    if (filterType !== 'all' && j.workTypeId !== filterType) return false;
    if (filterStatus !== 'all' && j.status !== filterStatus) return false;
    if (q) {
      const wt = getWorkType(j.workTypeId);
      const hay = `${j.title} ${j.phone} ${j.note} ${wt.name}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderJobCard(job, cur) {
  const wt = getWorkType(job.workTypeId);
  const st = getStatus(job.status);
  const isPaid = job.status === 'paid';
  const hasAmount = job.amount !== null && job.amount !== undefined;

  const amountHtml = hasAmount
    ? `<div class="job-amount num ${isPaid ? 'is-paid' : 'is-debt'}">${isPaid ? '+' : ''}${formatMoney(job.amount, cur)}</div>`
    : `<div class="job-amount is-empty">Не указана</div>`;

  return `
    <article class="job-card" data-action="view-job" data-id="${esc(job.id)}" role="button" tabindex="0">
      <span class="job-accent" style="background:${wt.colorVar}"></span>
      <div class="job-top">
        <div class="job-meta-left">
          <span class="job-type-label">${esc(wt.shortName)}</span>
          <span>·</span>
          <span class="num">${esc(formatShortDate(job.date))}</span>
        </div>
        <span class="badge ${st.css}">${esc(st.label)}</span>
      </div>

      <div class="job-main">
        <div class="job-info">
          <div class="job-title">${esc(job.title)}</div>
          ${job.phone ? `<div class="job-sub num">${esc(job.phone)}</div>` : ''}
        </div>
        <div class="job-money">
          ${amountHtml}
        </div>
      </div>
    </article>
  `;
}

function renderJobsFeedHTML(m) {
  const cur = m.currency;
  const jobs = getFilteredJobs(m);
  const hasFilter = filterType !== 'all' || filterStatus !== 'all' || searchQuery.trim().length > 0;

  const filterInfo = hasFilter ? `
    <div class="active-filter-row">
      <span class="num">${jobs.length} из ${m.scopedJobs.length}</span>
      <button type="button" class="link-btn" data-action="reset-filters">Сбросить</button>
    </div>
  ` : '';

  if (jobs.length === 0) {
    return `
      ${filterInfo}
      <div class="empty-box">
        <div>${hasFilter ? 'Ничего не найдено' : 'Подработок пока нет'}</div>
        ${hasFilter ? `<button type="button" class="btn btn-secondary btn-sm" data-action="reset-filters">Показать все</button>` : ''}
      </div>
    `;
  }

  return `
    ${filterInfo}
    <div class="jobs-feed">
      ${jobs.map((j) => renderJobCard(j, cur)).join('')}
    </div>
  `;
}

function renderJournalView(m) {
  const cur = m.currency;
  const demoBanner = state.isDemo ? `
    <div class="demo-strip">
      <span>Демо</span>
      <button type="button" class="btn btn-primary btn-sm" data-action="clear-demo">Очистить</button>
    </div>
  ` : '';

  return `
    ${demoBanner}

    <section class="summary-panel">
      <div class="kpi-grid">
        <div class="kpi-cell">
          <div class="kpi-label">Получено</div>
          <div class="kpi-big num">${formatNumber(m.received)}<span class="unit">${esc(cur)}</span></div>
        </div>

        <button type="button" class="kpi-cell is-right" data-action="filter-status" data-val="${filterStatus === 'awaiting_payment' ? 'all' : 'awaiting_payment'}">
          <div class="kpi-label">Ждёт оплаты</div>
          <div class="kpi-val num ${m.awaitingSum > 0 ? 'is-amber' : ''}">${formatMoney(m.awaitingSum, cur)}</div>
        </button>
      </div>
    </section>

    <div class="toolbar">
      <div class="search-wrap">
        ${SVG_SEARCH}
        <input
          class="search-input"
          id="journal-search"
          type="search"
          placeholder="Поиск"
          value="${esc(searchQuery)}"
        />
      </div>

      <div class="type-filter-grid">
        ${m.typeStats.map((t) => `
          <button
            type="button"
            class="type-filter-btn ${filterType === t.id ? 'active' : ''}"
            data-action="toggle-type-filter"
            data-val="${esc(t.id)}"
          >
            <span class="type-filter-name">${esc(t.shortName)}</span>
            <div class="type-filter-foot">
              <span class="type-filter-sum num">${formatMoney(t.sum, cur)}</span>
              <span class="type-filter-count num">${t.count}</span>
            </div>
          </button>
        `).join('')}
      </div>

      <div class="filter-pills">
        <button type="button" class="filter-pill ${filterStatus === 'all' ? 'active' : ''}" data-action="filter-status" data-val="all">Все</button>
        <button type="button" class="filter-pill ${filterStatus === 'awaiting_payment' ? 'active' : ''}" data-action="filter-status" data-val="awaiting_payment">Ждёт оплаты</button>
        <button type="button" class="filter-pill ${filterStatus === 'paid' ? 'active' : ''}" data-action="filter-status" data-val="paid">Оплачен</button>
      </div>
    </div>

    <div id="jobs-feed-container">
      ${renderJobsFeedHTML(m)}
    </div>
  `;
}

function renderSummaryView(m) {
  const cur = m.currency;
  const maxBar = Math.max(...m.sixMonths.map((b) => b.received), 1);
  const clampedIdx = Math.min(m.sixMonths.length - 1, Math.max(0, activeBarIdx));
  const activeBar = m.sixMonths[clampedIdx];
  const sixTotal = m.sixMonths.reduce((s, b) => s + b.received, 0);

  return `
    <section class="panel">
      <div class="panel-head">
        <h2 class="panel-title">6 месяцев</h2>
        <span class="num" style="font-size:13px; font-weight:600; color:var(--lime);">${formatMoney(sixTotal, cur)}</span>
      </div>
      <div class="mbar-readout">
        <span style="color:var(--text-secondary);">${esc(formatMonthCompact(activeBar.monthKey))}</span>
        <strong class="num">${formatMoney(activeBar.received, cur)}</strong>
      </div>
      <div class="month-bars">
        ${m.sixMonths.map((b, i) => {
          const pct = b.received > 0 ? Math.max(10, Math.round((b.received / maxBar) * 100)) : 0;
          return `
            <button type="button" class="mbar-col ${i === clampedIdx ? 'active' : ''}" data-action="pick-bar" data-idx="${i}">
              <div class="mbar-track">
                <div class="mbar-fill" style="height:${pct}%"></div>
              </div>
              <span class="mbar-lbl">${esc(b.label)}</span>
            </button>
          `;
        }).join('')}
      </div>
    </section>

    <section class="panel">
      <div class="panel-head">
        <h2 class="panel-title">Виды работ</h2>
        <span class="num" style="font-size:13px; color:var(--text-secondary);">${formatMoney(m.totalContract, cur)}</span>
      </div>
      <div class="simple-list">
        ${m.typeStats.map((t) => `
          <div class="simple-row">
            <div class="simple-row-left">
              <div>
                <div class="simple-row-title">${esc(t.name)}</div>
                <div class="simple-row-sub num">${t.count} ${pluralize(t.count, 'объект', 'объекта', 'объектов')}</div>
              </div>
            </div>
            <div style="text-align:right;">
              <div class="num" style="font-size:14px; font-weight:600;">${formatMoney(t.sum, cur)}</div>
              <div class="simple-row-sub num">${t.share}%</div>
            </div>
          </div>
        `).join('')}
      </div>
    </section>
  `;
}

function render(animate = false) {
  syncControls();
  const m = getMetrics();

  if (animate) {
    workspaceEl.classList.remove('anim');
    void workspaceEl.offsetWidth;
    workspaceEl.classList.add('anim');
  } else {
    workspaceEl.classList.remove('anim');
  }

  if (activeView === 'journal') {
    workspaceEl.innerHTML = renderJournalView(m);
    const searchEl = document.getElementById('journal-search');
    searchEl?.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      const box = document.getElementById('jobs-feed-container');
      if (box) box.innerHTML = renderJobsFeedHTML(getMetrics());
    });
  } else {
    workspaceEl.innerHTML = renderSummaryView(m);
  }
}

// =========================================================================
// MODALS
// =========================================================================
function openJobForm(jobId = null, prefill = {}) {
  const job = jobId ? state.jobs.find((j) => j.id === jobId) : null;
  const cur = state.settings.currency;
  const data = job || {
    title: prefill.title || '',
    workTypeId: prefill.workTypeId || 'topo',
    date: prefill.date || getTodayISO(),
    amount: prefill.amount ?? null,
    phone: prefill.phone || '',
    status: prefill.status || 'awaiting_payment',
    note: prefill.note || ''
  };

  const amountVal = data.amount !== null && data.amount !== undefined
    ? String(data.amount).replace('.', ',')
    : '';

  openModal(job ? 'Изменить' : 'Новая подработка', `
    <form id="job-form" data-edit-id="${esc(job?.id || '')}" style="display:flex; flex-direction:column; gap:13px;">
      <div class="field">
        <span class="field-label">Вид работ</span>
        <input type="hidden" id="f-type" value="${esc(data.workTypeId)}" />
        <div class="type-picker-3">
          ${WORK_TYPES.map((w) => `
            <button type="button" class="type-pick-btn ${data.workTypeId === w.id ? 'active' : ''}" data-pick-type="${esc(w.id)}">
              ${esc(w.shortName)}
            </button>
          `).join('')}
        </div>
      </div>

      <div class="field">
        <label class="field-label" for="f-amount">Сумма</label>
        <div class="amount-box">
          <input class="input input-big num" id="f-amount" type="text" inputmode="decimal" placeholder="Не указана" value="${esc(amountVal)}" />
          <span class="amount-unit">${esc(cur)}</span>
        </div>
      </div>

      <div class="field">
        <label class="field-label" for="f-title">Объект</label>
        <input class="input" id="f-title" type="text" placeholder="Название объекта" value="${esc(data.title)}" required />
      </div>

      <div class="field">
        <span class="field-label">Статус</span>
        <input type="hidden" id="f-status" value="${esc(data.status)}" />
        <div class="status-seg">
          ${STATUSES.map((s) => `
            <button type="button" class="status-seg-btn ${data.status === s.id ? 'active' : ''}" data-pick-status="${esc(s.id)}">${esc(s.label)}</button>
          `).join('')}
        </div>
      </div>

      <div class="field">
        <label class="field-label" for="f-phone">Телефон</label>
        <input class="input num" id="f-phone" type="tel" inputmode="tel" placeholder="+375 ..." value="${esc(data.phone)}" />
      </div>

      <div class="field">
        <label class="field-label" for="f-date">Дата</label>
        <input class="input" id="f-date" type="date" value="${esc(data.date)}" required />
      </div>

      <div class="field">
        <label class="field-label" for="f-note">Комментарий</label>
        <textarea class="textarea" id="f-note" placeholder="Комментарий">${esc(data.note)}</textarea>
      </div>

      <button type="submit" class="btn btn-primary">${job ? 'Сохранить' : 'Добавить'}</button>
    </form>
  `);

  const form = modalBody.querySelector('#job-form');
  const typeInput = form.querySelector('#f-type');
  const statusInput = form.querySelector('#f-status');

  form.querySelectorAll('[data-pick-type]').forEach((b) => {
    b.addEventListener('click', () => {
      typeInput.value = b.dataset.pickType;
      form.querySelectorAll('[data-pick-type]').forEach((x) => x.classList.toggle('active', x === b));
    });
  });

  form.querySelectorAll('[data-pick-status]').forEach((b) => {
    b.addEventListener('click', () => {
      statusInput.value = b.dataset.pickStatus;
      form.querySelectorAll('[data-pick-status]').forEach((x) => x.classList.toggle('active', x === b));
    });
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const editId = form.dataset.editId;
    const existing = editId ? state.jobs.find((j) => j.id === editId) : null;
    const title = form.querySelector('#f-title').value.trim();

    if (!title) return showToast('Укажите объект');

    const rawAmountStr = form.querySelector('#f-amount').value.trim();
    const parsedAmount = rawAmountStr ? parseAmount(rawAmountStr) : 0;
    const amount = parsedAmount > 0 ? parsedAmount : null;

    const normalized = normalizeJob({
      id: existing?.id || uid(),
      title,
      workTypeId: typeInput.value,
      date: form.querySelector('#f-date').value || getTodayISO(),
      amount,
      phone: form.querySelector('#f-phone').value.trim(),
      status: statusInput.value,
      note: form.querySelector('#f-note').value.trim()
    });

    if (existing) {
      const idx = state.jobs.findIndex((j) => j.id === existing.id);
      state.jobs[idx] = normalized;
      showToast('Сохранено');
    } else {
      state.jobs.unshift(normalized);
      state.isDemo = false;
      if (period === 'month') selectedMonth = normalized.date.slice(0, 7);
      if (period === 'year') selectedYear = Number(normalized.date.slice(0, 4));
      showToast('Добавлено');
    }

    persist();
    closeModal();
    render();
  });
}

function openJobDetails(jobId) {
  const job = state.jobs.find((j) => j.id === jobId);
  if (!job) return;
  const cur = state.settings.currency;
  const wt = getWorkType(job.workTypeId);
  const st = getStatus(job.status);
  const hasAmount = job.amount !== null && job.amount !== undefined;
  const telHref = job.phone ? `tel:${job.phone.replace(/[^+\d]/g, '')}` : '';

  openModal('Подработка', `
    <div class="detail-top">
      <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
        <span style="font-size:12px; color:var(--text-secondary);">
          ${esc(wt.name)}
        </span>
        <span class="badge ${st.css}">${esc(st.label)}</span>
      </div>
      ${hasAmount
        ? `<div class="detail-sum num" style="color:${job.status === 'paid' ? 'var(--lime)' : 'var(--amber)'}">${formatNumber(job.amount)}<span class="unit">${esc(cur)}</span></div>`
        : `<div class="detail-sum is-empty">Сумма не указана</div>`
      }
      <div style="font-size:14.5px; font-weight:600;">${esc(job.title)}</div>
    </div>

    <div>
      <div class="detail-kv"><span class="detail-k">Дата</span><span class="detail-v num">${esc(formatFullDate(job.date))}</span></div>
      ${job.phone ? `<div class="detail-kv"><span class="detail-k">Телефон</span><a class="detail-v detail-link num" href="${esc(telHref)}">${esc(job.phone)}</a></div>` : ''}
    </div>

    ${job.note ? `<div class="detail-note">${esc(job.note)}</div>` : ''}

    <div class="btn-row">
      <button type="button" class="btn btn-primary" data-action="edit-job" data-id="${esc(job.id)}">Изменить</button>
      <button type="button" class="btn btn-secondary" data-action="copy-job" data-id="${esc(job.id)}">${SVG_COPY} Сводка</button>
    </div>

    <div class="btn-row">
      <button type="button" class="btn btn-secondary" data-action="duplicate-job" data-id="${esc(job.id)}">Повторить</button>
      <button type="button" class="btn btn-danger" data-action="delete-job" data-id="${esc(job.id)}">Удалить</button>
    </div>
  `);
}

function openSettingsModal() {
  const theme = state.settings.theme;
  const cur = state.settings.currency;

  openModal('Настройки', `
    <div class="field">
      <span class="field-label">Тема</span>
      <div class="status-seg status-seg-3">
        ${THEMES.map((t) => `
          <button type="button" class="status-seg-btn ${theme === t ? 'active' : ''}" data-action="set-theme" data-val="${esc(t)}">${esc(THEME_META[t].label)}</button>
        `).join('')}
      </div>
    </div>

    <div class="field">
      <span class="field-label">Валюта</span>
      <div class="filter-pills">
        ${CURRENCIES.map((c) => `
          <button type="button" class="filter-pill ${cur === c ? 'active' : ''}" data-action="set-currency" data-val="${esc(c)}">${esc(c)}</button>
        `).join('')}
      </div>
    </div>

    <div class="field" style="padding-top:8px; border-top:1px solid var(--divider);">
      <span class="field-label">Резервная копия</span>
      <div class="btn-row">
        <button type="button" class="btn btn-secondary" data-action="export-json">Экспорт JSON</button>
        <button type="button" class="btn btn-secondary" data-action="import-json">Импорт JSON</button>
      </div>
      <button type="button" class="btn btn-secondary" data-action="export-csv" style="margin-top:4px;">CSV (Excel)</button>
    </div>

    <div class="btn-row" style="padding-top:8px; border-top:1px solid var(--divider);">
      <button type="button" class="btn btn-secondary" data-action="load-demo">Демо</button>
      <button type="button" class="btn btn-danger" data-action="clear-demo">Очистить</button>
    </div>
  `);
}

function downloadFile(content, filename, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// =========================================================================
// ACTIONS ROUTER
// =========================================================================
async function handleAction(el) {
  const action = el.dataset.action;
  if (!action) return;

  switch (action) {
    case 'view-job':
      openJobDetails(el.dataset.id);
      break;

    case 'edit-job':
      openJobForm(el.dataset.id);
      break;

    case 'copy-job': {
      const job = state.jobs.find((j) => j.id === el.dataset.id);
      if (!job) return;
      const cur = state.settings.currency;
      const wt = getWorkType(job.workTypeId);
      const st = getStatus(job.status);
      const sumStr = job.amount !== null && job.amount !== undefined
        ? formatMoney(job.amount, cur)
        : 'Не указана';
      const text = [
        `${wt.singular} — ${job.title}`,
        `Дата: ${formatFullDate(job.date)}`,
        `Сумма: ${sumStr}`,
        `Статус: ${st.label}`,
        job.phone ? `Телефон: ${job.phone}` : null,
        job.note ? `Комментарий: ${job.note}` : null
      ].filter(Boolean).join('\n');
      const ok = await copyText(text);
      showToast(ok ? 'Скопировано' : 'Ошибка');
      break;
    }

    case 'duplicate-job': {
      const job = state.jobs.find((j) => j.id === el.dataset.id);
      if (!job) return;
      openJobForm(null, {
        title: job.title,
        workTypeId: job.workTypeId,
        date: getTodayISO(),
        amount: job.amount,
        phone: job.phone,
        status: 'awaiting_payment',
        note: job.note
      });
      break;
    }

    case 'delete-job': {
      const idx = state.jobs.findIndex((j) => j.id === el.dataset.id);
      if (idx === -1) return;
      state.jobs.splice(idx, 1);
      persist();
      closeModal();
      render();
      showToast('Удалено');
      break;
    }

    case 'toggle-type-filter':
      filterType = filterType === el.dataset.val ? 'all' : el.dataset.val;
      render();
      break;

    case 'filter-status':
      filterStatus = el.dataset.val || 'all';
      render();
      break;

    case 'reset-filters':
      filterType = 'all';
      filterStatus = 'all';
      searchQuery = '';
      render();
      break;

    case 'pick-bar':
      activeBarIdx = Number(el.dataset.idx) || 0;
      render();
      break;

    case 'set-theme':
      state.settings.theme = THEMES.includes(el.dataset.val) ? el.dataset.val : 'dark';
      applyTheme(state.settings.theme);
      persist();
      openSettingsModal();
      break;

    case 'set-currency':
      state.settings.currency = el.dataset.val || 'BYN';
      persist();
      openSettingsModal();
      render();
      showToast(state.settings.currency);
      break;

    case 'export-json':
      downloadFile(exportStateJSON(state), `levak-${getTodayISO()}.json`, 'application/json');
      showToast('JSON сохранён');
      break;

    case 'import-json':
      importFileInput.value = '';
      importFileInput.click();
      break;

    case 'export-csv':
      downloadFile(exportJobsCSV(state), `levak-${getTodayISO()}.csv`, 'text/csv;charset=utf-8');
      showToast('CSV сохранён');
      break;

    case 'clear-demo':
      state = createEmptyState({ ...state.settings });
      persist();
      closeModal();
      render(true);
      showToast('Очищено');
      break;

    case 'load-demo':
      state = createDemoState(selectedMonth);
      state.settings.theme = document.documentElement.getAttribute('data-theme') || 'dark';
      persist();
      closeModal();
      render(true);
      showToast('Демо загружено');
      break;
  }
}

function init() {
  applyTheme(state.settings.theme);

  btnTheme.addEventListener('click', () => {
    const idx = THEMES.indexOf(state.settings.theme);
    const next = THEMES[(idx + 1) % THEMES.length];
    state.settings.theme = next;
    applyTheme(next);
    persist();
    showToast(`Тема: ${THEME_META[next].label}`);
  });

  btnSettings.addEventListener('click', openSettingsModal);
  btnAddJob.addEventListener('click', () => openJobForm(null));

  document.querySelectorAll('.seg-pill[data-period]').forEach((b) => {
    b.addEventListener('click', () => {
      period = b.dataset.period;
      render(true);
    });
  });

  document.querySelectorAll('.dock-item[data-view]').forEach((b) => {
    b.addEventListener('click', () => {
      if (activeView === b.dataset.view) return;
      activeView = b.dataset.view;
      window.scrollTo({ top: 0, behavior: 'instant' });
      render(true);
    });
  });

  document.getElementById('btn-step-prev').addEventListener('click', () => {
    if (period === 'month') selectedMonth = shiftMonthKey(selectedMonth, -1);
    if (period === 'year') selectedYear -= 1;
    render(true);
  });

  document.getElementById('btn-step-next').addEventListener('click', () => {
    if (period === 'month') selectedMonth = shiftMonthKey(selectedMonth, 1);
    if (period === 'year') selectedYear += 1;
    render(true);
  });

  stepLabel.addEventListener('click', () => {
    selectedMonth = getCurrentMonthKey();
    selectedYear = Number(selectedMonth.slice(0, 4));
    render(true);
  });

  document.getElementById('btn-modal-close').addEventListener('click', closeModal);
  modalBackdrop.addEventListener('click', (e) => {
    if (e.target === modalBackdrop) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isModalOpen) closeModal();
  });

  const onClick = (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    e.stopPropagation();
    handleAction(el);
  };
  workspaceEl.addEventListener('click', onClick);
  modalBody.addEventListener('click', onClick);

  workspaceEl.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const el = e.target.closest('[data-action][role="button"]');
    if (!el) return;
    e.preventDefault();
    handleAction(el);
  });

  importFileInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const imported = parseImportedJSON(await file.text());
      state = imported;
      applyTheme(state.settings.theme);
      persist();
      closeModal();
      render(true);
      showToast(`Загружено: ${state.jobs.length}`);
    } catch (err) {
      showToast(err?.message || 'Ошибка JSON');
    }
  });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  render(true);
}

init();

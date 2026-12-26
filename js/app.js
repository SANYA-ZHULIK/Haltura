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
  formatShortDate,
  getNet,
  getRemaining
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
      const hay = `${j.title} ${j.clientName} ${j.address} ${j.note} ${wt.name}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderJobCard(job, cur) {
  const wt = getWorkType(job.workTypeId);
  const st = getStatus(job.status);
  const remain = getRemaining(job);
  const isPaid = job.status === 'paid';

  const subParts = [];
  if (job.clientName) subParts.push(job.clientName);
  if (job.address) subParts.push(job.address);

  const moneySub = !isPaid && job.paidAmount > 0 && remain > 0
    ? `<div class="job-money-sub num">ост. ${formatMoney(remain, cur)}</div>`
    : '';

  const footerHtml = !isPaid ? `
    <div class="job-footer">
      <button type="button" class="mini-btn" data-action="open-payment" data-id="${esc(job.id)}">+ Аванс</button>
      <button type="button" class="mini-btn mini-btn-lime" data-action="mark-paid" data-id="${esc(job.id)}">Оплачен ✓</button>
    </div>
  ` : '';

  return `
    <article class="job-card" data-action="view-job" data-id="${esc(job.id)}" role="button" tabindex="0">
      <span class="job-accent" style="background:${wt.colorVar}"></span>
      <div class="job-top">
        <div class="job-meta-left">
          <span class="type-dot" style="background:${wt.colorVar}"></span>
          <span class="job-type-label">${esc(wt.shortName)}</span>
          <span>·</span>
          <span class="num">${esc(formatShortDate(job.date))}</span>
        </div>
        <span class="badge ${st.css}">${esc(st.label)}</span>
      </div>

      <div class="job-main">
        <div class="job-info">
          <div class="job-title">${esc(job.title)}</div>
          ${subParts.length ? `<div class="job-sub">${esc(subParts.join(' · '))}</div>` : ''}
        </div>
        <div class="job-money">
          <div class="job-amount num ${isPaid ? 'is-paid' : 'is-debt'}">${isPaid ? '+' : ''}${formatMoney(job.amount, cur)}</div>
          ${moneySub}
        </div>
      </div>

      ${footerHtml}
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

  const ratioSegments = m.typeStats
    .filter((t) => t.share > 0)
    .map((t) => `<span class="ratio-seg" style="width:${t.share}%; background:${t.colorVar}"></span>`)
    .join('');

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

      <div class="types-section">
        <div class="ratio-track">${ratioSegments}</div>
        <div class="types-grid">
          ${m.typeStats.map((t) => `
            <button
              type="button"
              class="type-pill-card ${filterType === t.id ? 'active' : ''}"
              data-action="toggle-type-filter"
              data-val="${esc(t.id)}"
            >
              <div class="type-pill-head">
                <span class="type-dot" style="background:${t.colorVar}"></span>
                <span class="type-pill-name">${esc(t.shortName)}</span>
              </div>
              <div class="type-pill-foot">
                <span class="type-pill-sum num">${formatMoney(t.sum, cur)}</span>
                <span class="type-pill-badge num">${t.count}</span>
              </div>
            </button>
          `).join('')}
        </div>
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
              <span class="type-dot" style="background:${t.colorVar}"></span>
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

    <section class="panel">
      <div class="panel-head">
        <h2 class="panel-title">Заказчики</h2>
        <span class="num" style="font-size:12.5px; color:var(--text-muted);">${m.clients.length}</span>
      </div>
      ${m.clients.length === 0 ? `
        <div style="font-size:12.5px; color:var(--text-muted); text-align:center; padding:10px 0;">Пусто</div>
      ` : `
        <div class="simple-list">
          ${m.clients.map((c) => `
            <div class="simple-row">
              <div class="simple-row-left">
                <span class="type-dot" style="background:${c.debt > 0 ? 'var(--amber)' : 'var(--lime)'}"></span>
                <div>
                  <div class="simple-row-title">${esc(c.name)}</div>
                  <div class="simple-row-sub num">
                    ${c.count} ${pluralize(c.count, 'объект', 'объекта', 'объектов')}${c.debt > 0 ? ` · долг ${formatMoney(c.debt, cur)}` : ''}
                  </div>
                </div>
              </div>
              <div class="simple-row-right">
                <span class="num" style="font-size:13.5px; font-weight:600;">${formatMoney(c.total, cur)}</span>
                <button type="button" class="mini-btn" data-action="add-for-client" data-name="${esc(c.name)}">+</button>
              </div>
            </div>
          `).join('')}
        </div>
      `}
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
    clientName: prefill.clientName || '',
    address: prefill.address || '',
    date: prefill.date || getTodayISO(),
    amount: prefill.amount ?? '',
    paidAmount: prefill.paidAmount ?? '',
    expenses: prefill.expenses ?? '',
    status: prefill.status || 'awaiting_payment',
    note: prefill.note || ''
  };

  const hasExtras = Boolean(data.paidAmount || data.expenses || data.address || data.note);
  const clients = Array.from(new Set(state.jobs.map((j) => j.clientName).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'ru'));

  openModal(job ? 'Изменить' : 'Новая подработка', `
    <form id="job-form" data-edit-id="${esc(job?.id || '')}" style="display:flex; flex-direction:column; gap:13px;">
      <div class="field">
        <span class="field-label">Вид работ</span>
        <input type="hidden" id="f-type" value="${esc(data.workTypeId)}" />
        <div class="type-picker-3">
          ${WORK_TYPES.map((w) => `
            <button type="button" class="type-pick-btn ${data.workTypeId === w.id ? 'active' : ''}" data-pick-type="${esc(w.id)}">
              <span class="type-dot" style="background:${w.colorVar}"></span>
              <span>${esc(w.shortName)}</span>
            </button>
          `).join('')}
        </div>
      </div>

      <div class="field">
        <label class="field-label" for="f-amount">Сумма</label>
        <div class="amount-box">
          <input class="input input-big num" id="f-amount" type="text" inputmode="decimal" placeholder="0" value="${data.amount ? esc(String(data.amount).replace('.', ',')) : ''}" required />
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

      <div class="field-row-2">
        <div class="field">
          <label class="field-label" for="f-client">Заказчик</label>
          <input class="input" id="f-client" type="text" list="dl-clients" placeholder="Имя" value="${esc(data.clientName)}" />
          <datalist id="dl-clients">
            ${clients.map((c) => `<option value="${esc(c)}"></option>`).join('')}
          </datalist>
        </div>
        <div class="field">
          <label class="field-label" for="f-date">Дата</label>
          <input class="input" id="f-date" type="date" value="${esc(data.date)}" required />
        </div>
      </div>

      <details class="extra-details" ${hasExtras ? 'open' : ''}>
        <summary>Дополнительно</summary>
        <div class="extra-body">
          <div class="field-row-2">
            <div class="field">
              <label class="field-label" for="f-paid">Аванс (${esc(cur)})</label>
              <input class="input num" id="f-paid" type="text" inputmode="decimal" placeholder="0" value="${data.paidAmount ? esc(String(data.paidAmount).replace('.', ',')) : ''}" />
            </div>
            <div class="field">
              <label class="field-label" for="f-expenses">Расходы (${esc(cur)})</label>
              <input class="input num" id="f-expenses" type="text" inputmode="decimal" placeholder="0" value="${data.expenses ? esc(String(data.expenses).replace('.', ',')) : ''}" />
            </div>
          </div>
          <div class="field">
            <label class="field-label" for="f-address">Адрес</label>
            <input class="input" id="f-address" type="text" placeholder="Локация" value="${esc(data.address)}" />
          </div>
          <div class="field">
            <label class="field-label" for="f-note">Заметка</label>
            <textarea class="textarea" id="f-note" placeholder="Комментарий">${esc(data.note)}</textarea>
          </div>
        </div>
      </details>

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
    const amount = parseAmount(form.querySelector('#f-amount').value);
    const title = form.querySelector('#f-title').value.trim();

    if (!title) return showToast('Укажите объект');
    if (amount <= 0) return showToast('Укажите сумму');

    const status = statusInput.value;
    let paidAmount = parseAmount(form.querySelector('#f-paid').value);
    if (status === 'paid') paidAmount = amount;

    const normalized = normalizeJob({
      id: existing?.id || uid(),
      title,
      workTypeId: typeInput.value,
      clientName: form.querySelector('#f-client').value.trim(),
      address: form.querySelector('#f-address').value.trim(),
      date: form.querySelector('#f-date').value || getTodayISO(),
      amount,
      paidAmount,
      expenses: parseAmount(form.querySelector('#f-expenses').value),
      status,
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
  const remain = getRemaining(job);

  openModal('Подработка', `
    <div class="detail-top">
      <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
        <span style="display:inline-flex; align-items:center; gap:6px; font-size:12px; color:var(--text-secondary);">
          <span class="type-dot" style="background:${wt.colorVar}"></span>
          ${esc(wt.name)}
        </span>
        <span class="badge ${st.css}">${esc(st.label)}</span>
      </div>
      <div class="detail-sum num" style="color:${job.status === 'paid' ? 'var(--lime)' : 'var(--amber)'}">
        ${formatNumber(job.amount)}<span class="unit">${esc(cur)}</span>
      </div>
      <div style="font-size:14.5px; font-weight:600;">${esc(job.title)}</div>
    </div>

    <div>
      <div class="detail-kv"><span class="detail-k">Дата</span><span class="detail-v num">${esc(formatFullDate(job.date))}</span></div>
      ${job.clientName ? `<div class="detail-kv"><span class="detail-k">Заказчик</span><span class="detail-v">${esc(job.clientName)}</span></div>` : ''}
      ${job.address ? `<div class="detail-kv"><span class="detail-k">Адрес</span><span class="detail-v">${esc(job.address)}</span></div>` : ''}
      <div class="detail-kv"><span class="detail-k">Оплачено</span><span class="detail-v num" style="color:var(--lime);">${formatMoney(job.paidAmount, cur)}</span></div>
      ${remain > 0 ? `<div class="detail-kv"><span class="detail-k">Остаток</span><span class="detail-v num" style="color:var(--amber);">${formatMoney(remain, cur)}</span></div>` : ''}
      ${job.expenses > 0 ? `<div class="detail-kv"><span class="detail-k">Расходы</span><span class="detail-v num" style="color:var(--coral);">−${formatMoney(job.expenses, cur)}</span></div>` : ''}
      ${job.expenses > 0 ? `<div class="detail-kv"><span class="detail-k">Чистыми</span><span class="detail-v num">${formatMoney(getNet(job), cur)}</span></div>` : ''}
    </div>

    ${job.note ? `<div class="detail-note">${esc(job.note)}</div>` : ''}

    ${job.status !== 'paid' ? `
      <div class="btn-row">
        <button type="button" class="btn btn-secondary" data-action="open-payment" data-id="${esc(job.id)}">+ Аванс</button>
        <button type="button" class="btn btn-lime" data-action="mark-paid-modal" data-id="${esc(job.id)}">Оплачен</button>
      </div>
    ` : ''}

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

function openPaymentModal(jobId) {
  const job = state.jobs.find((j) => j.id === jobId);
  if (!job) return;
  const cur = state.settings.currency;
  const remain = getRemaining(job);

  openModal('Оплата', `
    <form id="pay-form" style="display:flex; flex-direction:column; gap:13px;">
      <div class="detail-note" style="display:flex; justify-content:space-between; align-items:center;">
        <span style="color:var(--text-secondary);">Остаток</span>
        <strong class="num" style="font-size:15.5px; color:var(--amber);">${formatMoney(remain, cur)}</strong>
      </div>
      <div class="field">
        <label class="field-label" for="p-delta">Сумма</label>
        <div class="amount-box">
          <input class="input input-big num" id="p-delta" type="text" inputmode="decimal" value="${esc(String(remain).replace('.', ','))}" required />
          <span class="amount-unit">${esc(cur)}</span>
        </div>
      </div>
      <button type="submit" class="btn btn-primary">Записать</button>
    </form>
  `);

  modalBody.querySelector('#pay-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const delta = parseAmount(modalBody.querySelector('#p-delta').value);
    if (delta <= 0) return showToast('Введите сумму');
    job.paidAmount = Math.round((job.paidAmount + delta) * 100) / 100;
    if (job.paidAmount >= job.amount) {
      job.paidAmount = job.amount;
      job.status = 'paid';
      showToast('Оплачен');
    } else {
      showToast(`+${formatMoney(delta, cur)}`);
    }
    persist();
    closeModal();
    render();
  });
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
    case 'add-for-client':
      openJobForm(null, { clientName: el.dataset.name });
      break;

    case 'view-job':
      openJobDetails(el.dataset.id);
      break;

    case 'edit-job':
      openJobForm(el.dataset.id);
      break;

    case 'open-payment':
      openPaymentModal(el.dataset.id);
      break;

    case 'mark-paid':
    case 'mark-paid-modal': {
      const job = state.jobs.find((j) => j.id === el.dataset.id);
      if (!job) return;
      job.paidAmount = job.amount;
      job.status = 'paid';
      persist();
      if (action === 'mark-paid-modal') openJobDetails(job.id);
      render();
      showToast('Оплачен');
      break;
    }

    case 'copy-job': {
      const job = state.jobs.find((j) => j.id === el.dataset.id);
      if (!job) return;
      const cur = state.settings.currency;
      const wt = getWorkType(job.workTypeId);
      const remain = getRemaining(job);
      const text = [
        `${wt.singular} — ${job.title}`,
        job.address ? `Адрес: ${job.address}` : null,
        job.clientName ? `Заказчик: ${job.clientName}` : null,
        `Дата: ${formatFullDate(job.date)}`,
        `Сумма: ${formatMoney(job.amount, cur)}`,
        remain > 0 ? `Остаток: ${formatMoney(remain, cur)}` : 'Оплачен'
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
        clientName: job.clientName,
        address: job.address,
        date: getTodayISO(),
        amount: job.amount,
        expenses: job.expenses,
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
      downloadFile(exportStateJSON(state), `haltura-${getTodayISO()}.json`, 'application/json');
      showToast('JSON сохранён');
      break;

    case 'import-json':
      importFileInput.value = '';
      importFileInput.click();
      break;

    case 'export-csv':
      downloadFile(exportJobsCSV(state), `haltura-${getTodayISO()}.csv`, 'text/csv;charset=utf-8');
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

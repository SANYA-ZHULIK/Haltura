import {
  DEFAULT_CURRENCY,
  THEMES,
  WORK_TYPES,
  createDemoState,
  createEmptyState,
  exportJobsCSV,
  exportStateJSON,
  getCurrentMonthKey,
  getJobWorks,
  getPaymentStats,
  getStatus,
  getTodayISO,
  getWorkType,
  loadState,
  normalizeJob,
  parseImportedJSON,
  saveState,
  shiftMonthKey,
  syncJobPayment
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
  SVG_GRAPHITE,
  SVG_HANDOVER,
  SVG_MOON,
  SVG_PAY,
  SVG_SEARCH,
  SVG_SUN,
  esc,
  parseAmount,
  pluralize,
  uid
} from './utils.js';

let state = loadState();
let activeView = 'journal';     // 'journal' | 'summary'
let period = 'month';           // 'month' | 'year' | 'all'
let selectedMonth = getCurrentMonthKey();
let selectedYear = Number(selectedMonth.slice(0, 4));

// Journal filters
let filterType = 'all';         // 'all' | 'topo' | 'asbuilt' | 'layout'
let filterStatus = 'all';       // 'all' | 'awaiting_payment' | 'paid'
let searchQuery = '';

// Summary selected bar index (reset automatically on period change)
let selectedBarIdx = null;

const workspaceEl = document.getElementById('workspace');
const btnTheme = document.getElementById('btn-theme');
const btnSettings = document.getElementById('btn-settings');
const btnAddJob = document.getElementById('btn-add-job');
const dateStepper = document.getElementById('date-stepper');
const stepLabel = document.getElementById('btn-step-now');
const modalBackdrop = document.getElementById('modal-backdrop');
const modalDialog = document.getElementById('modal-dialog');
const modalDragZone = document.getElementById('modal-drag-zone');
const modalTitle = document.getElementById('modal-title');
const modalBody = document.getElementById('modal-body');
const importFileInput = document.getElementById('import-file-input');

const THEME_META = {
  dark: { label: 'Тёмная', color: '#0A0A0C', icon: SVG_MOON },
  graphite: { label: 'Графит', color: '#1C1E23', icon: SVG_GRAPHITE },
  light: { label: 'Светлая', color: '#F5F5F7', icon: SVG_SUN }
};

let isModalOpen = false;
let modalCloseTimer = null;
let suppressClickUntil = 0;

function persist() {
  saveState(state);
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

function openModal(title, html, { preserveScroll = false } = {}) {
  clearTimeout(modalCloseTimer);
  const prevScroll = preserveScroll ? modalBody.scrollTop : 0;
  modalTitle.textContent = title;
  modalBody.innerHTML = html;
  modalBody.scrollTop = prevScroll;

  modalDialog.classList.remove('is-dragging');
  modalBackdrop.classList.remove('is-dragging');
  modalDialog.style.transform = '';
  modalBackdrop.style.opacity = '';

  if (!isModalOpen) {
    isModalOpen = true;
    document.body.classList.add('modal-open');
    document.body.style.overflow = 'hidden';
    modalBackdrop.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => modalBackdrop.classList.add('is-open'));
  }
}

function closeModal() {
  if (!isModalOpen) return;
  isModalOpen = false;

  if (document.activeElement && modalDialog.contains(document.activeElement)) {
    document.activeElement.blur();
  }

  modalDialog.classList.remove('is-dragging');
  modalBackdrop.classList.remove('is-dragging');
  modalDialog.style.transform = '';
  modalBackdrop.style.opacity = '';

  modalBackdrop.classList.remove('is-open');
  modalBackdrop.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('modal-open');
  document.body.style.overflow = '';

  clearTimeout(modalCloseTimer);
  modalCloseTimer = setTimeout(() => {
    if (!isModalOpen) modalBody.innerHTML = '';
  }, 330);
}

// Onyx-style swipe-down dismiss gesture for all modal sheets
function initModalSwipeDown() {
  let startY = 0;
  let currentY = 0;
  let startTime = 0;
  let dragging = false;
  let canDragFromBody = false;

  function onStart(clientY, fromHeader) {
    if (!isModalOpen) return;
    startY = clientY;
    currentY = clientY;
    startTime = performance.now();
    dragging = fromHeader;
    canDragFromBody = !fromHeader && modalBody.scrollTop <= 0;
    if (dragging) {
      modalDialog.classList.add('is-dragging');
      modalBackdrop.classList.add('is-dragging');
    }
  }

  function onMove(clientY, event) {
    if (!isModalOpen) return;
    const dy = clientY - startY;

    if (!dragging && canDragFromBody) {
      if (dy > 8 && modalBody.scrollTop <= 0) {
        dragging = true;
        startY = clientY;
        startTime = performance.now();
        modalDialog.classList.add('is-dragging');
        modalBackdrop.classList.add('is-dragging');
      } else if (dy < -4) {
        canDragFromBody = false;
        return;
      } else {
        return;
      }
    }

    if (!dragging) return;
    currentY = clientY;
    const clampedDy = Math.max(0, currentY - startY);
    if (clampedDy > 0 && event.cancelable) event.preventDefault();
    modalDialog.style.transform = `translateY(${clampedDy}px)`;
    modalBackdrop.style.opacity = String(Math.max(0.15, 1 - clampedDy / 380));
  }

  function onEnd() {
    if (!dragging) {
      canDragFromBody = false;
      return;
    }
    const dy = Math.max(0, currentY - startY);
    const elapsed = Math.max(1, performance.now() - startTime);
    const velocity = dy / elapsed;

    dragging = false;
    canDragFromBody = false;

    if (dy > 95 || (dy > 32 && velocity > 0.45)) {
      closeModal();
    } else {
      modalDialog.classList.remove('is-dragging');
      modalBackdrop.classList.remove('is-dragging');
      modalDialog.style.transform = '';
      modalBackdrop.style.opacity = '';
    }
  }

  modalDragZone.addEventListener('touchstart', (e) => {
    if (e.target.closest('button')) return;
    onStart(e.touches[0].clientY, true);
  }, { passive: true });

  modalBody.addEventListener('touchstart', (e) => {
    if (e.target.closest('input, select, textarea')) return;
    onStart(e.touches[0].clientY, false);
  }, { passive: true });

  modalDialog.addEventListener('touchmove', (e) => {
    if (e.touches.length === 1) onMove(e.touches[0].clientY, e);
  }, { passive: false });

  modalDialog.addEventListener('touchend', onEnd, { passive: true });
  modalDialog.addEventListener('touchcancel', onEnd, { passive: true });

  modalDragZone.addEventListener('mousedown', (e) => {
    if (e.target.closest('button')) return;
    onStart(e.clientY, true);
    const onMouseMove = (ev) => onMove(ev.clientY, ev);
    const onMouseUp = () => {
      onEnd();
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  });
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
    const works = getJobWorks(j);
    const ps = getPaymentStats(j);
    if (filterType !== 'all' && !works.some((w) => w.workTypeId === filterType)) return false;
    if (filterStatus === 'paid' && !ps.all) return false;
    if (filterStatus === 'awaiting_payment' && ps.all) return false;
    if (q) {
      const workNames = works
        .map((w) => {
          const wt = getWorkType(w.workTypeId);
          return `${wt.name} ${wt.shortName}`;
        })
        .join(' ');
      const hay = `${j.title} ${j.phone} ${j.note} ${workNames}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function formatWorksSummary(works, sep = ', ') {
  const counts = new Map();
  for (const w of works) {
    counts.set(w.workTypeId, (counts.get(w.workTypeId) || 0) + 1);
  }
  return [...counts.entries()]
    .map(([id, count]) => {
      const name = getWorkType(id).shortName;
      return count > 1 ? `${name} ×${count}` : name;
    })
    .join(sep);
}

function buildAccentStyle(works) {
  const uniqueIds = [];
  for (const w of works) {
    if (!uniqueIds.includes(w.workTypeId)) uniqueIds.push(w.workTypeId);
  }
  const colors = uniqueIds.map((id) => getWorkType(id).colorVar);
  if (colors.length === 1) return `background:${colors[0]}`;
  const step = 100 / colors.length;
  const stops = colors.map((c, i) => `${c} ${Math.round(i * step)}% ${Math.round((i + 1) * step)}%`).join(', ');
  return `background:linear-gradient(180deg, ${stops})`;
}

function renderJobCard(job, cur) {
  const works = getJobWorks(job);
  const ps = getPaymentStats(job);
  const typeSummary = formatWorksSummary(works, ', ');
  const hasAmount = job.amount !== null && job.amount !== undefined;

  const statusLabel = ps.all
    ? 'Оплачен'
    : ps.partial
      ? `Оплачено ${ps.paidCount}/${ps.total}`
      : 'Не оплачено';
  const statusCss = ps.all ? 'is-paid' : (ps.partial ? 'is-partial' : 'is-unpaid');

  let amountHtml = `<div class="job-amount is-empty">Не указана</div>`;
  if (hasAmount) {
    if (ps.all) {
      amountHtml = `<div class="job-amount num is-paid">+${formatMoney(job.amount, cur)}</div>`;
    } else if (ps.partial) {
      amountHtml = `
        <div class="job-amount num">${formatMoney(job.amount, cur)}</div>
        ${ps.unpaidAmount > 0 ? `<div class="job-amount-rem num">ост. ${formatMoney(ps.unpaidAmount, cur)}</div>` : ''}
      `;
    } else {
      amountHtml = `<div class="job-amount num is-unpaid">${formatMoney(job.amount, cur)}</div>`;
    }
  }

  return `
    <div class="swipe-row" data-swipe-id="${esc(job.id)}">
      <div class="swipe-actions">
        <button
          type="button"
          class="swipe-act-btn is-handover"
          data-action="swipe-handover"
          data-id="${esc(job.id)}"
        >
          <span class="swipe-act-icon">${SVG_HANDOVER}</span>
          <span class="swipe-act-lbl">${job.handedOver ? 'Не отдан' : 'Отдан'}</span>
        </button>
        <button
          type="button"
          class="swipe-act-btn ${ps.all ? 'is-unpay' : 'is-pay'}"
          data-action="swipe-payment"
          data-id="${esc(job.id)}"
        >
          <span class="swipe-act-icon">${SVG_PAY}</span>
          <span class="swipe-act-lbl">${ps.all ? 'Не опл.' : 'Оплачен'}</span>
        </button>
      </div>
      <article class="job-card ${job.handedOver ? 'is-handed' : ''}" data-action="view-job" data-id="${esc(job.id)}" role="button" tabindex="0">
        <span class="job-accent" style="${buildAccentStyle(works)}"></span>
        <div class="job-top">
          <div class="job-meta-left">
            <span class="job-type-label">${esc(typeSummary)}</span>
            <span>·</span>
            <span class="num">${esc(formatShortDate(job.date))}</span>
            ${job.handedOver ? `<span>· Отдан</span>` : ''}
          </div>
          <span class="status-text ${statusCss} num">${esc(statusLabel)}</span>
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
    </div>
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
          <div class="kpi-label">Не оплачено</div>
          <div class="kpi-val num ${m.awaitingSum > 0 ? 'is-unpaid' : ''}">${formatMoney(m.awaitingSum, cur)}</div>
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
        <button
          type="button"
          class="type-filter-btn ${filterType === 'all' ? 'active' : ''}"
          data-action="toggle-type-filter"
          data-val="all"
        >
          <span class="type-filter-name">Все виды</span>
          <div class="type-filter-foot">
            <span class="type-filter-sum num">${formatMoney(m.totalContract, cur)}</span>
            <span class="type-filter-count num">${m.scopedJobs.length}</span>
          </div>
        </button>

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
        <button type="button" class="filter-pill ${filterStatus === 'awaiting_payment' ? 'active' : ''}" data-action="filter-status" data-val="awaiting_payment">Не оплачено</button>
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
  const chart = m.chart;
  const buckets = chart.buckets;
  const rawIdx = selectedBarIdx === null ? chart.defaultIdx : selectedBarIdx;
  const activeIdx = Math.min(Math.max(0, buckets.length - 1), Math.max(0, rawIdx));
  const activeBucket = buckets[activeIdx] || { fullLabel: '', paid: 0, unpaid: 0, total: 0, count: 0 };

  const maxVal = Math.max(...buckets.map((b) => Math.max(b.paid, b.total)), 1);
  const cols = Math.max(1, buckets.length);

  return `
    <section class="panel">
      <div class="panel-head">
        <h2 class="panel-title">${esc(chart.title)}</h2>
        <span style="font-size:var(--fs-sm); color:var(--text-muted);">${esc(chart.subtitle)}</span>
      </div>

      <div class="kpi-big num" style="margin-bottom:4px;">
        ${formatNumber(m.received)}<span class="unit">${esc(cur)}</span>
      </div>

      <div class="summary-hero-stats">
        <div>
          <div class="kpi-label">Не оплачено</div>
          <div class="kpi-val num ${m.awaitingSum > 0 ? 'is-unpaid' : ''}">${formatMoney(m.awaitingSum, cur)}</div>
        </div>
        <div style="text-align:right;">
          <div class="kpi-label">Объектов</div>
          <div class="kpi-val num">${m.scopedJobs.length}</div>
        </div>
      </div>

      <div style="margin-top:16px; padding-top:14px; border-top:1px solid var(--divider);">
        <div class="chart-readout">
          <span style="color:var(--text-secondary);">${esc(activeBucket.fullLabel)} · ${activeBucket.count}</span>
          <strong class="num">${formatMoney(activeBucket.paid, cur)}</strong>
        </div>

        <div class="chart-bars" style="grid-template-columns: repeat(${cols}, minmax(0, 1fr));">
          ${buckets.map((b, i) => {
            const val = b.paid > 0 ? b.paid : b.total;
            const pct = val > 0 ? Math.max(10, Math.round((val / maxVal) * 100)) : 0;
            const barBg = b.paid > 0 ? 'var(--lime)' : 'var(--unpaid)';
            return `
              <button type="button" class="mbar-col ${i === activeIdx ? 'active' : ''}" data-action="pick-bar" data-idx="${i}">
                <div class="mbar-track">
                  <div class="mbar-fill" style="height:${pct}%; background:${barBg};"></div>
                </div>
                <span class="mbar-lbl">${esc(b.label)}</span>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    </section>

    <section class="panel">
      <div class="panel-head">
        <h2 class="panel-title">Виды работ</h2>
        <span class="num" style="font-size:var(--fs-base); color:var(--text-secondary);">${formatMoney(m.totalContract, cur)}</span>
      </div>
      <div class="simple-list">
        ${m.typeStats.map((t) => `
          <div class="simple-row">
            <div class="simple-row-left">
              <div>
                <div class="simple-row-title">${esc(t.name)}</div>
                <div class="simple-row-sub num">${t.count} ${pluralize(t.count, 'работа', 'работы', 'работ')}</div>
              </div>
            </div>
            <div style="text-align:right;">
              <div class="num" style="font-size:var(--fs-lg); font-weight:600;">${formatMoney(t.sum, cur)}</div>
              <div class="simple-row-sub num">${t.share}%</div>
            </div>
          </div>
        `).join('')}
      </div>
    </section>
  `;
}

// =========================================================================
// TELEGRAM-STYLE SWIPE-LEFT (REVEALS 2 BUTTONS: ОТДАН + ОПЛАЧЕН)
// =========================================================================
const SWIPE_TRAY_WIDTH = 176;

function closeAllSwipes(exceptRow = null) {
  document.querySelectorAll('.swipe-row.is-open').forEach((r) => {
    if (r === exceptRow) return;
    r.classList.remove('is-open');
    const c = r.querySelector('.job-card');
    if (c) c.style.transform = '';
  });
}

function toggleHandedOver(jobId) {
  const job = state.jobs.find((j) => j.id === jobId);
  if (!job) return;
  job.handedOver = !Boolean(job.handedOver);
  job.handedOverAt = job.handedOver ? getTodayISO() : '';
  persist();
  render();
}

function togglePaymentStatus(jobId) {
  const job = state.jobs.find((j) => j.id === jobId);
  if (!job) return;
  const works = getJobWorks(job);
  const ps = getPaymentStats(job);
  const nextPaid = !ps.all;

  works.forEach((w) => {
    w.paid = nextPaid;
  });

  job.works = works;
  syncJobPayment(job);
  persist();
  render();
}

function toggleWorkPaid(jobId, workId) {
  const job = state.jobs.find((j) => j.id === jobId);
  if (!job) return;
  const works = getJobWorks(job);
  const work = works.find((w) => w.id === workId);
  if (!work) return;

  work.paid = !Boolean(work.paid);
  job.works = works;
  syncJobPayment(job);
  persist();
  render();
  openJobDetails(jobId, { preserveScroll: true });
}

function bindSwipeCards(root) {
  root.querySelectorAll('.swipe-row').forEach((row) => {
    const card = row.querySelector('.job-card');
    if (!card) return;

    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let baseOffset = 0;
    let currentOffset = 0;
    let locked = null;
    let active = false;

    const begin = (x, y) => {
      startX = x;
      startY = y;
      startTime = performance.now();
      baseOffset = row.classList.contains('is-open') ? -SWIPE_TRAY_WIDTH : 0;
      currentOffset = baseOffset;
      locked = null;
      active = true;
    };

    const move = (x, y, ev) => {
      if (!active) return;
      const diffX = x - startX;
      const diffY = y - startY;

      if (locked === null) {
        if (Math.abs(diffX) < 8 && Math.abs(diffY) < 8) return;
        const canSwipe = (baseOffset === 0 && diffX < 0) || (baseOffset < 0 && Math.abs(diffX) > 0);
        if (canSwipe && Math.abs(diffX) > Math.abs(diffY) * 1.15) {
          locked = 'horizontal';
          closeAllSwipes(row);
          row.classList.add('is-swiping');
        } else {
          locked = 'vertical';
          active = false;
          return;
        }
      }

      if (locked !== 'horizontal') return;
      if (ev && ev.cancelable) ev.preventDefault();

      let next = baseOffset + diffX;
      if (next > 0) next = 0;
      if (next < -SWIPE_TRAY_WIDTH) {
        // Gentle rubber-band resistance beyond full tray width
        next = -SWIPE_TRAY_WIDTH + (next + SWIPE_TRAY_WIDTH) * 0.22;
      }
      currentOffset = next;
      card.style.transform = `translateX(${next}px)`;
    };

    const finish = () => {
      if (!active) return;
      active = false;

      if (locked !== 'horizontal') {
        locked = null;
        return;
      }

      const elapsed = Math.max(1, performance.now() - startTime);
      const delta = currentOffset - baseOffset;
      const velocity = delta / elapsed; // negative when flicking left

      row.classList.remove('is-swiping');
      card.style.transform = '';
      suppressClickUntil = performance.now() + 320;

      const shouldOpen = baseOffset === 0
        ? (currentOffset <= -60 || (delta <= -28 && velocity < -0.35))
        : !(currentOffset >= -SWIPE_TRAY_WIDTH + 54 || (delta >= 28 && velocity > 0.35));

      if (shouldOpen) {
        row.classList.add('is-open');
      } else {
        row.classList.remove('is-open');
      }

      locked = null;
    };

    row.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1 || e.target.closest('.swipe-actions')) return;
      begin(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });

    row.addEventListener('touchmove', (e) => {
      if (e.touches.length !== 1) return;
      move(e.touches[0].clientX, e.touches[0].clientY, e);
    }, { passive: false });

    row.addEventListener('touchend', finish, { passive: true });
    row.addEventListener('touchcancel', finish, { passive: true });

    row.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || e.target.closest('.swipe-actions')) return;
      begin(e.clientX, e.clientY);
      const onMouseMove = (ev) => move(ev.clientX, ev.clientY, ev);
      const onMouseUp = () => {
        finish();
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onMouseUp);
      };
      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
    });
  });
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
    bindSwipeCards(workspaceEl);

    const searchEl = document.getElementById('journal-search');
    searchEl?.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      const box = document.getElementById('jobs-feed-container');
      if (box) {
        box.innerHTML = renderJobsFeedHTML(getMetrics());
        bindSwipeCards(box);
      }
    });
  } else {
    workspaceEl.innerHTML = renderSummaryView(m);
  }
}

// =========================================================================
// MODALS
// =========================================================================
function renderWorkEntryHTML(entry, cur, canRemove) {
  const wt = getWorkType(entry.workTypeId);
  const amtVal = entry.amount !== null && entry.amount !== undefined
    ? String(entry.amount).replace('.', ',')
    : '';
  return `
    <div class="work-entry" data-work-id="${esc(entry.id || uid())}">
      <div class="work-type-wrap">
        <select class="work-type-select" aria-label="Вид работы">
          ${WORK_TYPES.map((w) => `
            <option value="${esc(w.id)}" ${w.id === wt.id ? 'selected' : ''}>${esc(w.shortName)}</option>
          `).join('')}
        </select>
        <svg class="work-type-chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
      </div>
      <div class="work-entry-amount">
        <input
          class="work-amount-input num"
          type="text"
          inputmode="decimal"
          placeholder="Сумма"
          value="${esc(amtVal)}"
        />
        <span class="work-amount-unit">${esc(cur)}</span>
      </div>
      <button type="button" class="work-remove-btn" aria-label="Удалить работу" ${canRemove ? '' : 'hidden'}>
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
    </div>
  `;
}

function openJobForm(jobId = null) {
  const job = jobId ? state.jobs.find((j) => j.id === jobId) : null;
  const cur = DEFAULT_CURRENCY;
  const data = job || {
    title: '',
    works: [{ id: uid(), workTypeId: 'topo', amount: null, paid: false }],
    date: getTodayISO(),
    phone: '',
    status: 'awaiting_payment',
    handedOver: false,
    handedOverAt: '',
    note: ''
  };

  const initialWorks = getJobWorks(data);
  const existingWorkMap = new Map(initialWorks.map((w) => [w.id, w]));

  openModal(job ? 'Изменить' : 'Новый объект', `
    <form id="job-form" data-edit-id="${esc(job?.id || '')}" style="display:flex; flex-direction:column; gap:14px;">
      <div class="field">
        <label class="field-label" for="f-title">Объект</label>
        <input class="input" id="f-title" type="text" placeholder="Название объекта" value="${esc(data.title)}" required />
      </div>

      <div class="field">
        <div class="field-label-row">
          <span class="field-label">Работы</span>
          <span class="field-hint num" id="f-works-hint"></span>
        </div>
        <div class="works-card">
          <div class="works-list" id="works-list">
            ${initialWorks.map((w) => renderWorkEntryHTML(w, cur, initialWorks.length > 1)).join('')}
          </div>
          <button type="button" class="works-add-row" id="btn-add-work-row">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            <span>Добавить работу</span>
          </button>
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
        <textarea class="textarea" id="f-note" placeholder="Описание работы">${esc(data.note)}</textarea>
      </div>

      <button type="submit" class="btn btn-primary">${job ? 'Сохранить' : 'Добавить'}</button>
    </form>
  `);

  const form = modalBody.querySelector('#job-form');
  const worksListEl = form.querySelector('#works-list');
  const hintEl = form.querySelector('#f-works-hint');

  const syncWorksUI = () => {
    const entries = [...worksListEl.querySelectorAll('.work-entry')];
    const canRemove = entries.length > 1;
    let sum = 0;
    let hasAny = false;

    entries.forEach((entry) => {
      const rmBtn = entry.querySelector('.work-remove-btn');
      if (rmBtn) rmBtn.hidden = !canRemove;
      const val = entry.querySelector('.work-amount-input').value.trim();
      const parsed = val ? parseAmount(val) : 0;
      if (parsed > 0) {
        sum += parsed;
        hasAny = true;
      }
    });

    if (entries.length <= 1) {
      hintEl.textContent = '';
      hintEl.classList.remove('is-total');
    } else if (hasAny) {
      hintEl.textContent = `Итого ${formatMoney(sum, cur)}`;
      hintEl.classList.add('is-total');
    } else {
      hintEl.textContent = `${entries.length} ${pluralize(entries.length, 'работа', 'работы', 'работ')}`;
      hintEl.classList.remove('is-total');
    }
  };

  worksListEl.addEventListener('input', (ev) => {
    if (ev.target.closest('.work-amount-input')) syncWorksUI();
  });

  worksListEl.addEventListener('click', (ev) => {
    const rm = ev.target.closest('.work-remove-btn');
    if (!rm) return;
    const entries = worksListEl.querySelectorAll('.work-entry');
    if (entries.length <= 1) return;
    rm.closest('.work-entry')?.remove();
    syncWorksUI();
  });

  form.querySelector('#btn-add-work-row').addEventListener('click', () => {
    const lastSelect = worksListEl.querySelector('.work-entry:last-child .work-type-select');
    const nextType = lastSelect ? lastSelect.value : 'topo';
    worksListEl.insertAdjacentHTML(
      'beforeend',
      renderWorkEntryHTML({ id: uid(), workTypeId: nextType, amount: null }, cur, true)
    );
    syncWorksUI();
  });

  syncWorksUI();

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const editId = form.dataset.editId;
    const existing = editId ? state.jobs.find((j) => j.id === editId) : null;
    const titleEl = form.querySelector('#f-title');
    const title = titleEl.value.trim();

    if (!title) {
      titleEl.focus();
      return;
    }

    const works = [...worksListEl.querySelectorAll('.work-entry')].map((entry) => {
      const workId = entry.dataset.workId || uid();
      const prevWork = existingWorkMap.get(workId);
      const rawAmountStr = entry.querySelector('.work-amount-input').value.trim();
      const parsed = rawAmountStr ? parseAmount(rawAmountStr) : 0;
      return {
        id: workId,
        workTypeId: entry.querySelector('.work-type-select').value,
        amount: parsed > 0 ? parsed : null,
        paid: prevWork ? Boolean(prevWork.paid) : false
      };
    });

    if (works.length === 0) return;

    const normalized = normalizeJob({
      id: existing?.id || uid(),
      title,
      works,
      date: form.querySelector('#f-date').value || getTodayISO(),
      phone: form.querySelector('#f-phone').value.trim(),
      status: existing ? existing.status : 'awaiting_payment',
      handedOver: existing ? existing.handedOver : false,
      handedOverAt: existing ? (existing.handedOverAt || '') : '',
      note: form.querySelector('#f-note').value.trim()
    });

    if (existing) {
      const idx = state.jobs.findIndex((j) => j.id === existing.id);
      state.jobs[idx] = normalized;
    } else {
      state.jobs.unshift(normalized);
      state.isDemo = false;
      if (period === 'month') selectedMonth = normalized.date.slice(0, 7);
      if (period === 'year') selectedYear = Number(normalized.date.slice(0, 4));
    }

    persist();
    closeModal();
    render();
  });
}

function openJobDetails(jobId, opts = {}) {
  const job = state.jobs.find((j) => j.id === jobId);
  if (!job) return;

  const cur = DEFAULT_CURRENCY;
  const works = getJobWorks(job);
  const ps = getPaymentStats(job);
  const worksHeader = works.length === 1
    ? getWorkType(works[0].workTypeId).name
    : formatWorksSummary(works, ' · ');
  const hasAmount = job.amount !== null && job.amount !== undefined;
  const telHref = job.phone ? `tel:${job.phone.replace(/[^+\d]/g, '')}` : '';

  const statusLabel = ps.all
    ? 'Оплачен'
    : ps.partial
      ? `Оплачено ${ps.paidCount} из ${ps.total}`
      : 'Не оплачено';
  const statusCss = ps.all ? 'is-paid' : (ps.partial ? 'is-partial' : 'is-unpaid');
  const sumColor = ps.all ? 'var(--lime)' : (ps.partial ? 'var(--text-primary)' : 'var(--unpaid)');

  const partialSub = ps.partial && hasAmount
    ? `<div class="detail-pay-sub num"><span class="is-paid">Оплачено ${formatMoney(ps.paidAmount, cur)}</span> · <span class="is-unpaid">осталось ${formatMoney(ps.unpaidAmount, cur)}</span></div>`
    : '';

  const worksSection = works.length > 1
    ? `
      <div class="detail-works">
        <div class="detail-works-head">
          <span>Работы</span>
          <span class="num">${ps.paidCount}/${ps.total} оплачено</span>
        </div>
        <div class="detail-works-list">
          ${works.map((w) => {
            const wt = getWorkType(w.workTypeId);
            const hasW = w.amount !== null && w.amount !== undefined;
            const amtText = hasW ? `${w.paid ? '+' : ''}${formatMoney(w.amount, cur)}` : 'Не указана';
            const amtCss = !hasW ? 'is-empty' : (w.paid ? 'is-paid' : 'is-unpaid');
            return `
              <button
                type="button"
                class="detail-work-row ${w.paid ? 'is-paid' : ''}"
                data-action="toggle-work-paid"
                data-job-id="${esc(job.id)}"
                data-work-id="${esc(w.id)}"
                aria-pressed="${w.paid ? 'true' : 'false'}"
              >
                <span class="detail-work-left">
                  <span class="detail-work-check" aria-hidden="true"></span>
                  <span class="detail-work-name">${esc(wt.shortName)}</span>
                </span>
                <span class="detail-work-amt num ${amtCss}">${esc(amtText)}</span>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `
    : '';

  openModal(job.title, `
    <div class="detail-top">
      <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
        <span style="font-size:var(--fs-sm); color:var(--text-secondary);">
          ${esc(worksHeader)}
        </span>
        <span class="status-text ${statusCss} num">${esc(statusLabel)}</span>
      </div>
      ${hasAmount
        ? `<div class="detail-sum num" style="color:${sumColor}">${formatNumber(job.amount)}<span class="unit">${esc(cur)}</span></div>`
        : `<div class="detail-sum is-empty">Сумма не указана</div>`
      }
      ${partialSub}
      ${job.note ? `<div class="detail-desc">${esc(job.note)}</div>` : ''}
    </div>

    ${worksSection}

    <div>
      <div class="detail-kv"><span class="detail-k">Дата</span><span class="detail-v num">${esc(formatFullDate(job.date))}</span></div>
      ${job.phone ? `<div class="detail-kv"><span class="detail-k">Телефон</span><a class="detail-v detail-link num" href="${esc(telHref)}">${esc(job.phone)}</a></div>` : ''}
      <div class="detail-kv"><span class="detail-k">Статус</span><span class="detail-v">${job.handedOver ? 'Отдан' : 'Не отдан'}</span></div>
      ${job.handedOver && job.handedOverAt ? `<div class="detail-kv"><span class="detail-k">Дата сдачи</span><span class="detail-v num">${esc(formatFullDate(job.handedOverAt))}</span></div>` : ''}
    </div>

    <div class="btn-row">
      <button type="button" class="btn btn-primary" data-action="edit-job" data-id="${esc(job.id)}">Изменить</button>
      <button type="button" class="btn btn-danger" data-action="delete-job" data-id="${esc(job.id)}">Удалить</button>
    </div>
  `, opts);
}

function openSettingsModal() {
  const theme = state.settings.theme;

  openModal('Настройки', `
    <div class="field">
      <span class="field-label">Тема</span>
      <div class="status-seg status-seg-3">
        ${THEMES.map((t) => `
          <button type="button" class="status-seg-btn ${theme === t ? 'active' : ''}" data-action="set-theme" data-val="${esc(t)}">${esc(THEME_META[t].label)}</button>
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
    case 'view-job': {
      if (performance.now() < suppressClickUntil) return;
      const openRow = document.querySelector('.swipe-row.is-open');
      if (openRow) {
        closeAllSwipes();
        return;
      }
      openJobDetails(el.dataset.id);
      break;
    }

    case 'edit-job':
      openJobForm(el.dataset.id);
      break;

    case 'swipe-handover':
      closeAllSwipes();
      toggleHandedOver(el.dataset.id);
      break;

    case 'swipe-payment':
      closeAllSwipes();
      togglePaymentStatus(el.dataset.id);
      break;

    case 'toggle-work-paid':
      toggleWorkPaid(el.dataset.jobId, el.dataset.workId);
      break;

    case 'delete-job': {
      const idx = state.jobs.findIndex((j) => j.id === el.dataset.id);
      if (idx === -1) return;
      state.jobs.splice(idx, 1);
      persist();
      closeModal();
      render();
      break;
    }

    case 'toggle-type-filter': {
      const val = el.dataset.val || 'all';
      filterType = val === 'all' || filterType === val ? 'all' : val;
      render();
      break;
    }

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
      selectedBarIdx = Number(el.dataset.idx);
      render();
      break;

    case 'set-theme':
      state.settings.theme = THEMES.includes(el.dataset.val) ? el.dataset.val : 'dark';
      applyTheme(state.settings.theme);
      persist();
      openSettingsModal();
      break;

    case 'export-json':
      downloadFile(exportStateJSON(state), `levak-${getTodayISO()}.json`, 'application/json');
      break;

    case 'import-json':
      importFileInput.value = '';
      importFileInput.click();
      break;

    case 'export-csv':
      downloadFile(exportJobsCSV(state), `levak-${getTodayISO()}.csv`, 'text/csv;charset=utf-8');
      break;

    case 'clear-demo':
      state = createEmptyState({ ...state.settings });
      persist();
      closeModal();
      render(true);
      break;

    case 'load-demo':
      state = createDemoState(selectedMonth);
      state.settings.theme = document.documentElement.getAttribute('data-theme') || 'dark';
      persist();
      closeModal();
      render(true);
      break;
  }
}

function dismissSplash() {
  const splash = document.getElementById('app-splash');
  if (!splash) return;
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const holdMs = reduced ? 60 : 860;
  const fadeMs = reduced ? 100 : 340;

  requestAnimationFrame(() => {
    setTimeout(() => {
      splash.classList.add('is-leaving');
      setTimeout(() => {
        splash.remove();
      }, fadeMs);
    }, holdMs);
  });
}

function init() {
  applyTheme(state.settings.theme);
  initModalSwipeDown();

  btnTheme.addEventListener('click', () => {
    const idx = THEMES.indexOf(state.settings.theme);
    const next = THEMES[(idx + 1) % THEMES.length];
    state.settings.theme = next;
    applyTheme(next);
    persist();
  });

  btnSettings.addEventListener('click', openSettingsModal);
  btnAddJob.addEventListener('click', () => openJobForm(null));

  document.querySelectorAll('.seg-pill[data-period]').forEach((b) => {
    b.addEventListener('click', () => {
      period = b.dataset.period;
      selectedBarIdx = null;
      render(true);
    });
  });

  document.querySelectorAll('.dock-item[data-view]').forEach((b) => {
    b.addEventListener('click', () => {
      if (activeView === b.dataset.view) return;
      activeView = b.dataset.view;
      selectedBarIdx = null;
      window.scrollTo({ top: 0, behavior: 'instant' });
      render(true);
    });
  });

  document.getElementById('btn-step-prev').addEventListener('click', () => {
    if (period === 'month') selectedMonth = shiftMonthKey(selectedMonth, -1);
    if (period === 'year') selectedYear -= 1;
    selectedBarIdx = null;
    render(true);
  });

  document.getElementById('btn-step-next').addEventListener('click', () => {
    if (period === 'month') selectedMonth = shiftMonthKey(selectedMonth, 1);
    if (period === 'year') selectedYear += 1;
    selectedBarIdx = null;
    render(true);
  });

  stepLabel.addEventListener('click', () => {
    selectedMonth = getCurrentMonthKey();
    selectedYear = Number(selectedMonth.slice(0, 4));
    selectedBarIdx = null;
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
    } catch (_) {
      // ignore invalid JSON file silently
    }
  });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  render(false);
  dismissSplash();
}

init();

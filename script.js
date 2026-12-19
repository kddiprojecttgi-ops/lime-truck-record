import { STRINGS } from './strings.js';

const SUPABASE_URL = 'https://dpieotagixxxxsdwwxud.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_hkLzRA2IBEpTKNNACgU9Zw_lx5i7MPp';

const LOCAL_STORAGE_KEYS = {
  records: 'deliver_record_entries_v1',
  options: 'deliver_record_dropdowns_v1',
};

const DROPDOWN_CATEGORIES = ['kiln_no', 'truck_no', 'tonnage', 'destination_site'];
const FILTER_COLUMNS = [
  { cat: 'kiln_no', labelKey: 'kilnLabel' },
  { cat: 'truck_no', labelKey: 'truckLabel' },
  { cat: 'tonnage', labelKey: 'tonnageLabel' },
  { cat: 'destination_site', labelKey: 'siteLabel' },
];
/** @type {Record<string, () => string>} */
const SORT_COLUMN_LABELS = {
  delivery_date: () => STRINGS.table.headers.date,
  kiln_no: () => STRINGS.table.headers.kiln,
  truck_no: () => STRINGS.table.headers.truck,
  tonnage: () => STRINGS.table.headers.tonnage,
  destination_site: () => STRINGS.table.headers.site,
  note: () => STRINGS.table.headers.note,
};
const PAGE_SIZE = 50;
const naturalCollator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
/** @type {number | null} */
let noteFilterTimer = null;

/**
 * @typedef {Object} DeliveryRecord
 * @property {string} id
 * @property {string} delivery_date
 * @property {string} kiln_no
 * @property {string} truck_no
 * @property {string} tonnage
 * @property {string} destination_site
 * @property {string} note
 * @property {string} [created_at]
 */

/**
 * @typedef {Object} DropdownOptionItem
 * @property {string} id
 * @property {string} category
 * @property {string} value
 */

const state = {
  /** @type {'supabase' | 'local'} */
  storageMode: 'supabase',
  submittingAdd: false,
  submittingEdit: false,
  currentPage: 1,
  /** @type {DeliveryRecord[]} */
  records: [],
  /** @type {Record<string, DropdownOptionItem[]>} */
  options: {
    kiln_no: [],
    truck_no: [],
    tonnage: [],
    destination_site: [],
  },
  filters: {
    /** @type {string[]} */
    kiln_no: [],
    /** @type {string[]} */
    truck_no: [],
    /** @type {string[]} */
    tonnage: [],
    /** @type {string[]} */
    destination_site: [],
    note: '',
  },
  /** @type {Record<string, boolean>} */
  expandedFilterColumns: {
    kiln_no: false,
    truck_no: false,
    tonnage: false,
    destination_site: false,
  },
  sort: {
    column: 'delivery_date',
    /** @type {'asc' | 'desc'} */
    direction: 'desc',
  },
  /** @type {string | null} */
  editingOptionKey: null,
  /** @type {(() => Promise<void>) | null} */
  pendingConfirmAction: null,
};

/**
 * @param {string} id
 * @returns {HTMLElement}
 */
function getEl(id) {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Missing required element #${id}`);
  }
  return el;
}

/**
 * Returns the next sequential positive integer ID string (1, 2, 3, ...) for a collection.
 * @param {Array<{ id: string | number }>} items
 * @returns {string}
 */
function getNextSequentialId(items) {
  let maxId = 0;
  items.forEach((item) => {
    const parsed = Number.parseInt(String(item.id), 10);
    if (Number.isFinite(parsed) && parsed > maxId) {
      maxId = parsed;
    }
  });
  return String(maxId + 1);
}

/**
 * Returns all dropdown option items flattened across categories.
 * @returns {DropdownOptionItem[]}
 */
function getAllDropdownOptions() {
  return DROPDOWN_CATEGORIES.flatMap((cat) => state.options[cat] || []);
}

/**
 * Normalizes a raw Supabase record row into a DeliveryRecord.
 * @param {any} row
 * @returns {DeliveryRecord}
 */
function normalizeRecord(row) {
  return {
    id: String(row.id),
    delivery_date: String(row.delivery_date),
    kiln_no: String(row.kiln_no || ''),
    truck_no: String(row.truck_no || ''),
    tonnage: String(row.tonnage || ''),
    destination_site: String(row.destination_site || ''),
    note: String(row.note || ''),
    created_at: row.created_at ? String(row.created_at) : undefined,
  };
}

/**
 * Formats an ISO string or Date to "20-Jan-2026 09:30 AM"
 * @param {string | Date} input
 * @returns {string}
 */
function formatDisplayDate(input) {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) {
    return String(input || '');
  }
  const day = String(date.getDate()).padStart(2, '0');
  const month = STRINGS.months[date.getMonth()] || 'Jan';
  const year = date.getFullYear();

  const hours24 = date.getHours();
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const hh = String(hours12).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');

  return `${day}-${month}-${year} ${hh}:${mm} ${period}`;
}

/**
 * Formats a Date or ISO string for <input type="datetime-local"> (YYYY-MM-DDTHH:mm)
 * @param {string | Date} input
 * @returns {string}
 */
function toDatetimeLocalValue(input) {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

/**
 * Converts <input type="datetime-local"> value to ISO string
 * @param {string} localValue
 * @returns {string}
 */
function fromDatetimeLocalValue(localValue) {
  if (!localValue) {
    return new Date().toISOString();
  }
  const parsed = new Date(localValue);
  if (Number.isNaN(parsed.getTime())) {
    return new Date().toISOString();
  }
  return parsed.toISOString();
}

/**
 * Plain-JS Supabase REST client using publishable key in `apikey` header.
 * @param {string} path
 * @param {RequestInit} [options]
 * @returns {Promise<any>}
 */
async function supabaseRequest(path, options = {}) {
  const headers = new Headers(options.headers || {});
  headers.set('apikey', SUPABASE_PUBLISHABLE_KEY);
  headers.set('Content-Type', 'application/json');

  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let detail = response.statusText;
    try {
      const errJson = await response.json();
      detail = errJson.message || errJson.hint || errJson.error || detail;
    } catch {
      // ignore non-JSON error body
    }
    const err = new Error(detail || `HTTP ${response.status}`);
    /** @type {any} */ (err).status = response.status;
    throw err;
  }

  if (response.status === 204) {
    return null;
  }

  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

/**
 * Loads options & records from localStorage fallback.
 */
function loadFromLocalStorage() {
  try {
    const rawOptions = localStorage.getItem(LOCAL_STORAGE_KEYS.options);
    if (rawOptions) {
      const parsedOptions = JSON.parse(rawOptions);
      DROPDOWN_CATEGORIES.forEach((cat) => {
        state.options[cat] = Array.isArray(parsedOptions[cat]) ? parsedOptions[cat] : [];
      });
    } else {
      let nextOptionId = 1;
      DROPDOWN_CATEGORIES.forEach((cat) => {
        const defaults = STRINGS.defaultOptions[cat] || [];
        state.options[cat] = defaults.map((val) => ({
          id: String(nextOptionId++),
          category: cat,
          value: val,
        }));
      });
      saveOptionsToLocalStorage();
    }

    const rawRecords = localStorage.getItem(LOCAL_STORAGE_KEYS.records);
    state.records = rawRecords ? JSON.parse(rawRecords) : [];
    sortRecords();
  } catch {
    state.records = [];
    DROPDOWN_CATEGORIES.forEach((cat) => {
      state.options[cat] = [];
    });
  }
}

function saveRecordsToLocalStorage() {
  localStorage.setItem(LOCAL_STORAGE_KEYS.records, JSON.stringify(state.records));
}

function saveOptionsToLocalStorage() {
  localStorage.setItem(LOCAL_STORAGE_KEYS.options, JSON.stringify(state.options));
}

/**
 * Default newest-first date tie-breaker comparator.
 * @param {DeliveryRecord} a
 * @param {DeliveryRecord} b
 * @returns {number}
 */
function compareDateDesc(a, b) {
  const timeA = Date.parse(a.delivery_date) || 0;
  const timeB = Date.parse(b.delivery_date) || 0;
  if (timeB !== timeA) {
    return timeB - timeA;
  }
  const createdA = a.created_at ? Date.parse(a.created_at) || 0 : 0;
  const createdB = b.created_at ? Date.parse(b.created_at) || 0 : 0;
  return createdB - createdA;
}

function sortRecords() {
  const { column, direction } = state.sort;
  const dirMultiplier = direction === 'asc' ? 1 : -1;

  state.records.sort((a, b) => {
    if (column === 'delivery_date') {
      return compareDateDesc(b, a) * dirMultiplier;
    }

    let cmp = 0;

    if (column === 'tonnage') {
      const numA = parseTonnageValue(a.tonnage);
      const numB = parseTonnageValue(b.tonnage);
      cmp = numA - numB;
      if (cmp === 0) {
        cmp = naturalCollator.compare(String(a.tonnage || ''), String(b.tonnage || ''));
      }
    } else {
      const valA = String(/** @type {any} */ (a)[column] || '').trim();
      const valB = String(/** @type {any} */ (b)[column] || '').trim();

      if (column === 'note') {
        if (!valA && valB) {
          return 1;
        }
        if (valA && !valB) {
          return -1;
        }
      }

      cmp = naturalCollator.compare(valA, valB);
    }

    if (cmp !== 0) {
      return cmp * dirMultiplier;
    }

    return compareDateDesc(a, b);
  });
}

function updateSortIndicators() {
  document.querySelectorAll('.th-sort-btn').forEach((btn) => {
    const sortBtn = /** @type {HTMLButtonElement} */ (btn);
    const col = sortBtn.dataset.sortCol || '';
    const isActive = state.sort.column === col;
    const dir = isActive ? state.sort.direction : 'none';
    sortBtn.dataset.sortDir = dir;
    sortBtn.classList.toggle('is-active', isActive);

    const colLabelGetter = SORT_COLUMN_LABELS[col];
    if (colLabelGetter) {
      const titleText = STRINGS.table.sortButtonTitle.replace('{column}', colLabelGetter());
      sortBtn.title = titleText;
      sortBtn.setAttribute('aria-label', titleText);
    }

    const th = sortBtn.closest('th');
    if (th) {
      th.setAttribute(
        'aria-sort',
        dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : 'none'
      );
    }
  });
}

/**
 * Initializes UI copy from strings.js
 */
function applyStrings() {
  document.title = STRINGS.app.documentTitle;

  getEl('brand-title').textContent = STRINGS.app.brandTitle;
  getEl('nav-add').textContent = STRINGS.nav.addRecord;
  getEl('nav-records').textContent = STRINGS.nav.records;
  getEl('nav-dropdowns').textContent = STRINGS.nav.dropdowns;
  getEl('btn-reload-page').textContent = STRINGS.nav.reloadPage;

  updateConnectionStatus('connecting');

  getEl('sync-banner-title').textContent = STRINGS.sync.localFallbackTitle;
  getEl('sync-banner-text').textContent = STRINGS.sync.localFallbackText;
  getEl('btn-retry-sync').textContent = STRINGS.sync.retryButton;
  getEl('btn-dismiss-banner').textContent = STRINGS.sync.dismissButton;

  // Add Form
  getEl('add-form-heading').textContent = STRINGS.addForm.heading;
  getEl('add-form-subtitle').textContent = STRINGS.addForm.subtitle;
  getEl('label-date').textContent = STRINGS.addForm.fields.date;
  getEl('label-kiln').textContent = STRINGS.addForm.fields.kiln;
  getEl('label-truck').textContent = STRINGS.addForm.fields.truck;
  getEl('label-tonnage').textContent = STRINGS.addForm.fields.tonnage;
  getEl('label-site').textContent = STRINGS.addForm.fields.site;
  getEl('label-note').textContent = STRINGS.addForm.fields.note;

  /** @type {HTMLInputElement} */ (getEl('input-note')).placeholder = STRINGS.addForm.placeholders.note;
  getEl('btn-set-now').textContent = STRINGS.addForm.setNowButton;
  getEl('btn-submit-record').textContent = STRINGS.addForm.submitButton;

  // Records Section
  getEl('records-heading').textContent = STRINGS.recordsSection.heading;
  getEl('btn-clear-filters').textContent = STRINGS.recordsSection.clearFiltersButton;
  getEl('btn-print-table').textContent = STRINGS.recordsSection.printButton;

  // Column Headers & In-Column Filter Toggles (collapsed by default)
  getEl('th-no').textContent = STRINGS.table.headers.no;
  getEl('th-date').textContent = STRINGS.table.headers.date;
  getEl('th-kiln').textContent = STRINGS.table.headers.kiln;
  getEl('th-truck').textContent = STRINGS.table.headers.truck;
  getEl('th-tonnage').textContent = STRINGS.table.headers.tonnage;
  getEl('th-site').textContent = STRINGS.table.headers.site;
  getEl('th-note').textContent = STRINGS.table.headers.note;
  getEl('th-actions').textContent = STRINGS.table.headers.actions;

  document.querySelectorAll('[data-filter-clear]').forEach((btn) => {
    btn.textContent = STRINGS.filters.clearColumnButton;
  });

  getEl('filter-note').setAttribute('aria-label', STRINGS.filters.noteLabel);
  /** @type {HTMLInputElement} */ (getEl('filter-note')).placeholder = STRINGS.filters.notePlaceholder;

  setAllFilterColumnsExpanded(false);
  updateColumnToggleLabels();
  updateSortIndicators();

  // Dropdown Manager
  getEl('dropdown-manager-heading').textContent = STRINGS.dropdownManager.heading;
  getEl('dropdown-manager-subtitle').textContent = STRINGS.dropdownManager.subtitle;
  setDropdownManagerExpanded(false);

  // Edit Modal
  getEl('edit-modal-title').textContent = STRINGS.editModal.title;
  getEl('label-edit-date').textContent = STRINGS.addForm.fields.date;
  getEl('label-edit-kiln').textContent = STRINGS.addForm.fields.kiln;
  getEl('label-edit-truck').textContent = STRINGS.addForm.fields.truck;
  getEl('label-edit-tonnage').textContent = STRINGS.addForm.fields.tonnage;
  getEl('label-edit-site').textContent = STRINGS.addForm.fields.site;
  getEl('label-edit-note').textContent = STRINGS.addForm.fields.note;
  /** @type {HTMLInputElement} */ (getEl('edit-note')).placeholder = STRINGS.addForm.placeholders.note;
  getEl('btn-cancel-edit').textContent = STRINGS.editModal.cancelButton;
  getEl('btn-save-edit').textContent = STRINGS.editModal.saveButton;

  // Confirm Modal
  getEl('btn-cancel-confirm').textContent = STRINGS.confirmModal.cancelButton;
  getEl('btn-accept-confirm').textContent = STRINGS.confirmModal.confirmDeleteButton;

  // Print Header Title
  getEl('print-title').textContent = STRINGS.print.title;
}

/**
 * Displays a brief toast notification.
 * @param {string} message
 * @param {'info' | 'success' | 'error'} [variant]
 */
function showToast(message, variant = 'info') {
  const region = getEl('toast-region');
  const toast = document.createElement('div');
  toast.className = `toast-item ${variant === 'success' ? 'toast-success' : variant === 'error' ? 'toast-error' : ''}`;
  toast.textContent = message;
  region.appendChild(toast);

  requestAnimationFrame(() => {
    toast.classList.add('is-visible');
  });

  setTimeout(() => {
    toast.classList.remove('is-visible');
    setTimeout(() => {
      toast.remove();
    }, 220);
  }, 3200);
}

/**
 * Updates the connection status textview title above the Add Record form.
 * @param {'connecting' | 'connected'} status
 */
function updateConnectionStatus(status) {
  const statusEl = getEl('connection-status-text');
  statusEl.classList.remove('is-connecting', 'is-connected');
  if (status === 'connected') {
    statusEl.textContent = STRINGS.sync.connectedTitle;
    statusEl.classList.add('is-connected');
  } else {
    statusEl.textContent = STRINGS.sync.connectingTitle;
    statusEl.classList.add('is-connecting');
  }
}

/**
 * Loads all data from Supabase or falls back to localStorage.
 * @param {boolean} [showReconnectToast]
 */
async function loadInitialData(showReconnectToast = false) {
  state.editingOptionKey = null;
  updateConnectionStatus('connecting');
  renderTableLoading();

  try {
    const [optionsRows, recordRows] = await Promise.all([
      supabaseRequest('dropdown_options?select=id,category,value,created_at&order=created_at.asc'),
      supabaseRequest(
        'delivery_records?select=id,delivery_date,kiln_no,truck_no,tonnage,destination_site,note,created_at&order=delivery_date.desc,created_at.desc'
      ),
    ]);

    state.storageMode = 'supabase';
    updateConnectionStatus('connected');
    getEl('sync-banner').hidden = true;

    DROPDOWN_CATEGORIES.forEach((cat) => {
      state.options[cat] = [];
    });

    if (Array.isArray(optionsRows)) {
      optionsRows.forEach((item) => {
        if (DROPDOWN_CATEGORIES.includes(item.category)) {
          state.options[item.category].push({
            id: String(item.id),
            category: item.category,
            value: String(item.value),
          });
        }
      });
    }

    state.records = Array.isArray(recordRows) ? recordRows.map(normalizeRecord) : [];

    sortRecords();

    if (showReconnectToast) {
      showToast(STRINGS.messages.supabaseConnected, 'success');
    }
  } catch {
    state.storageMode = 'local';
    updateConnectionStatus('connecting');
    getEl('sync-banner').hidden = false;
    loadFromLocalStorage();
  } finally {
    renderAll();
  }
}

/**
 * Populates a <select> element with option strings while preserving current selection if possible.
 * @param {HTMLSelectElement} selectEl
 * @param {string[]} values
 * @param {string} placeholderLabel
 * @param {string} [forcedValue]
 */
function populateSelect(selectEl, values, placeholderLabel, forcedValue) {
  const previousValue = forcedValue !== undefined ? forcedValue : selectEl.value;
  const fragment = document.createDocumentFragment();

  const defaultOpt = document.createElement('option');
  defaultOpt.value = '';
  defaultOpt.textContent = placeholderLabel;
  fragment.appendChild(defaultOpt);

  const uniqueValues = [...new Set(values)];
  if (previousValue && !uniqueValues.includes(previousValue)) {
    uniqueValues.push(previousValue);
  }

  uniqueValues.forEach((val) => {
    const opt = document.createElement('option');
    opt.value = val;
    opt.textContent = val;
    fragment.appendChild(opt);
  });

  selectEl.innerHTML = '';
  selectEl.appendChild(fragment);

  selectEl.value = previousValue && uniqueValues.includes(previousValue) ? previousValue : '';
}

/**
 * Renders all dropdown selects across Add Form and checkbox filter lists in Filter Panel.
 */
function renderAllSelects() {
  const formSelectMap = [
    { elId: 'input-kiln', cat: 'kiln_no' },
    { elId: 'input-truck', cat: 'truck_no' },
    { elId: 'input-tonnage', cat: 'tonnage' },
    { elId: 'input-site', cat: 'destination_site' },
  ];

  formSelectMap.forEach(({ elId, cat }) => {
    const selectEl = /** @type {HTMLSelectElement} */ (getEl(elId));
    const vals = state.options[cat].map((o) => o.value);
    populateSelect(selectEl, vals, STRINGS.addForm.placeholders.selectOption);
  });

  renderFilterCheckboxes();
}

/**
 * Counts how many total filter selections/queries are currently active across columns.
 * @returns {number}
 */
function getActiveFilterSelectionCount() {
  const checkedCount = FILTER_COLUMNS.reduce(
    (acc, { cat }) => acc + state.filters[cat].length,
    0
  );
  return checkedCount + (state.filters.note.trim() ? 1 : 0);
}

/**
 * Expands or collapses a specific table column's filter list view.
 * @param {string} colKey
 * @param {boolean} expanded
 */
function setFilterColumnExpanded(colKey, expanded) {
  state.expandedFilterColumns[colKey] = expanded;
  const body = getEl(`th-filter-body-${colKey}`);
  const toggleBtn = getEl(`btn-filter-toggle-${colKey}`);
  body.hidden = !expanded;
  toggleBtn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
  updateToggleFilterButtonLabel();
}

/**
 * Expands or collapses all checkbox filter column list views at once.
 * @param {boolean} expanded
 */
function setAllFilterColumnsExpanded(expanded) {
  FILTER_COLUMNS.forEach(({ cat }) => {
    setFilterColumnExpanded(cat, expanded);
  });
}

function updateToggleFilterButtonLabel() {
  const toggleBtn = getEl('btn-toggle-filters');
  const anyExpanded = FILTER_COLUMNS.some(({ cat }) => state.expandedFilterColumns[cat]);
  toggleBtn.setAttribute('aria-expanded', anyExpanded ? 'true' : 'false');
  const baseText = anyExpanded
    ? STRINGS.recordsSection.toggleFiltersHide
    : STRINGS.recordsSection.toggleFiltersShow;
  const activeCount = getActiveFilterSelectionCount();
  toggleBtn.textContent = activeCount > 0 ? `${baseText} (${activeCount})` : baseText;
}

/**
 * Updates toggle button badges & per-column selection bars across the 4 checkbox filter columns.
 */
function updateColumnToggleLabels() {
  FILTER_COLUMNS.forEach(({ cat: colKey }) => {
    const toggleBtn = getEl(`btn-filter-toggle-${colKey}`);
    const labelSpan = toggleBtn.querySelector('.th-filter-toggle-label');
    const selectedCount = (state.filters[colKey] || []).length;

    toggleBtn.classList.toggle('has-selection', selectedCount > 0);
    if (labelSpan) {
      labelSpan.textContent =
        selectedCount > 0
          ? `${STRINGS.filters.toggleLabel} (${selectedCount})`
          : STRINGS.filters.toggleLabel;
    }

    const bar = getEl(`th-filter-bar-${colKey}`);
    const countEl = getEl(`filter-count-${colKey}`);
    bar.hidden = selectedCount === 0;
    countEl.textContent =
      selectedCount > 0
        ? STRINGS.filters.selectedCountTemplate.replace('{count}', String(selectedCount))
        : '';
  });
}

/**
 * Renders the checkbox list views directly inside each filterable table column header.
 */
function renderFilterCheckboxes() {
  FILTER_COLUMNS.forEach(({ cat, labelKey }) => {
    const listEl = getEl(`filter-list-${cat}`);
    listEl.setAttribute('aria-label', STRINGS.filters[labelKey]);
    listEl.innerHTML = '';

    const configuredVals = state.options[cat].map((o) => o.value);
    const recordVals = state.records.map((r) => /** @type {any} */ (r)[cat]).filter(Boolean);
    const combined = [...new Set([...configuredVals, ...recordVals])];

    // Prune any stale filter values no longer present in options or records
    state.filters[cat] = state.filters[cat].filter((val) => combined.includes(val));
    const selectedVals = state.filters[cat];

    if (combined.length === 0) {
      const emptyEl = document.createElement('p');
      emptyEl.className = 'filter-empty-note';
      emptyEl.textContent = STRINGS.filters.emptyOptions;
      listEl.appendChild(emptyEl);
      return;
    }

    const fragment = document.createDocumentFragment();
    combined.forEach((val) => {
      const isChecked = selectedVals.includes(val);

      const label = document.createElement('label');
      label.className = `filter-checkbox-item${isChecked ? ' is-checked' : ''}`;

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'filter-checkbox-input';
      checkbox.value = val;
      checkbox.checked = isChecked;

      const textSpan = document.createElement('span');
      textSpan.className = 'filter-checkbox-text';
      textSpan.textContent = val;
      textSpan.title = val;

      checkbox.addEventListener('change', () => {
        if (checkbox.checked) {
          if (!state.filters[cat].includes(val)) {
            state.filters[cat].push(val);
          }
        } else {
          state.filters[cat] = state.filters[cat].filter((v) => v !== val);
        }
        label.classList.toggle('is-checked', checkbox.checked);
        state.currentPage = 1;
        renderRecordsTable();
      });

      label.appendChild(checkbox);
      label.appendChild(textSpan);
      fragment.appendChild(label);
    });
    listEl.appendChild(fragment);
  });
}

/**
 * Updates the slim active multi-column filter summary line and column toggle indicators.
 * @param {DeliveryRecord[]} filtered
 */
function updateFilterSummary(filtered) {
  const summaryEl = getEl('filter-active-summary');
  const activeParts = [];

  FILTER_COLUMNS.forEach(({ cat, labelKey }) => {
    const vals = state.filters[cat];
    if (vals.length > 0) {
      activeParts.push(`${STRINGS.filters[labelKey]} (${vals.join(', ')})`);
    }
  });

  if (state.filters.note.trim()) {
    activeParts.push(`${STRINGS.table.headers.note} ("${state.filters.note.trim()}")`);
  }

  if (activeParts.length > 0) {
    const tonnageNote = STRINGS.filters.filteredTonnageTemplate.replace(
      '{tonnage}',
      computeTotalTonnage(filtered)
    );
    summaryEl.textContent = `${STRINGS.filters.activeSummaryPrefix}${activeParts.join(' + ')}${tonnageNote}`;
    summaryEl.hidden = false;
  } else {
    summaryEl.textContent = '';
    summaryEl.hidden = true;
  }

  updateColumnToggleLabels();
  updateToggleFilterButtonLabel();
}

/**
 * Computes filtered records based on single or multi-column checkbox & note filters.
 * Within a column: OR across checked boxes. Across columns: AND across active columns.
 * @returns {DeliveryRecord[]}
 */
function getFilteredRecords() {
  const noteQuery = state.filters.note.trim().toLowerCase();

  return state.records.filter((record) => {
    if (state.filters.kiln_no.length > 0 && !state.filters.kiln_no.includes(record.kiln_no)) {
      return false;
    }
    if (state.filters.truck_no.length > 0 && !state.filters.truck_no.includes(record.truck_no)) {
      return false;
    }
    if (state.filters.tonnage.length > 0 && !state.filters.tonnage.includes(record.tonnage)) {
      return false;
    }
    if (
      state.filters.destination_site.length > 0 &&
      !state.filters.destination_site.includes(record.destination_site)
    ) {
      return false;
    }
    if (noteQuery) {
      const noteText = (record.note || '').toLowerCase();
      if (!noteText.includes(noteQuery)) {
        return false;
      }
    }
    return true;
  });
}

/**
 * Checks whether any filter is currently active.
 * @returns {boolean}
 */
function hasActiveFilters() {
  return Boolean(
    state.filters.kiln_no.length > 0 ||
      state.filters.truck_no.length > 0 ||
      state.filters.tonnage.length > 0 ||
      state.filters.destination_site.length > 0 ||
      state.filters.note.trim()
  );
}

/**
 * Parses numeric tonnage cleanly for summary totals.
 * @param {string} val
 * @returns {number}
 */
function parseTonnageValue(val) {
  const cleaned = String(val || '').replace(/[^0-9.-]/g, '');
  const num = parseFloat(cleaned);
  return Number.isFinite(num) ? num : 0;
}

/**
 * Formats tonnage sum cleanly without ugly floating point decimals.
 * @param {DeliveryRecord[]} records
 * @returns {string}
 */
function computeTotalTonnage(records) {
  const sum = records.reduce((acc, rec) => acc + parseTonnageValue(rec.tonnage), 0);
  const rounded = Math.round(sum * 100) / 100;
  return String(rounded);
}

function renderTableLoading() {
  getEl('table-loading').hidden = false;
  getEl('table-empty').hidden = true;
  getEl('pagination-bar').hidden = true;
  getEl('records-tbody').innerHTML = '';
}

/**
 * Renders record rows into #records-tbody starting at a sequential 0-based index offset.
 * @param {DeliveryRecord[]} rows
 * @param {number} startIndex
 */
function renderTableRows(rows, startIndex) {
  const tbody = getEl('records-tbody');
  tbody.innerHTML = '';

  const fragment = document.createDocumentFragment();
  rows.forEach((record, index) => {
    const tr = document.createElement('tr');

    const tdNo = document.createElement('td');
    tdNo.className = 'col-no';
    tdNo.dataset.label = STRINGS.table.headers.no;
    tdNo.textContent = String(startIndex + index + 1);

    const tdDate = document.createElement('td');
    tdDate.className = 'col-date';
    tdDate.dataset.label = STRINGS.table.headers.date;
    tdDate.textContent = formatDisplayDate(record.delivery_date);

    const tdKiln = document.createElement('td');
    tdKiln.className = 'col-kiln';
    tdKiln.dataset.label = STRINGS.table.headers.kiln;
    tdKiln.textContent = record.kiln_no;

    const tdTruck = document.createElement('td');
    tdTruck.className = 'col-truck';
    tdTruck.dataset.label = STRINGS.table.headers.truck;
    tdTruck.textContent = record.truck_no;

    const tdTonnage = document.createElement('td');
    tdTonnage.className = 'col-tonnage numeric-col';
    tdTonnage.dataset.label = STRINGS.table.headers.tonnage;
    tdTonnage.textContent = record.tonnage;

    const tdSite = document.createElement('td');
    tdSite.className = 'col-site';
    tdSite.dataset.label = STRINGS.table.headers.site;
    tdSite.textContent = record.destination_site;

    const tdNote = document.createElement('td');
    tdNote.className = 'col-note';
    tdNote.dataset.label = STRINGS.table.headers.note;
    tdNote.textContent = record.note ? record.note : STRINGS.table.emptyNoteFallback;

    const tdActions = document.createElement('td');
    tdActions.className = 'col-actions no-print';

    const actionWrap = document.createElement('div');
    actionWrap.className = 'row-actions';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'btn btn-row-edit';
    editBtn.textContent = STRINGS.table.editButton;
    editBtn.addEventListener('click', () => openEditModal(record));

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'btn btn-row-delete';
    deleteBtn.textContent = STRINGS.table.deleteButton;
    deleteBtn.addEventListener('click', () => requestDeleteRecord(record));

    actionWrap.appendChild(editBtn);
    actionWrap.appendChild(deleteBtn);
    tdActions.appendChild(actionWrap);

    tr.appendChild(tdNo);
    tr.appendChild(tdDate);
    tr.appendChild(tdKiln);
    tr.appendChild(tdTruck);
    tr.appendChild(tdTonnage);
    tr.appendChild(tdSite);
    tr.appendChild(tdNote);
    tr.appendChild(tdActions);

    fragment.appendChild(tr);
  });

  tbody.appendChild(fragment);
}

/**
 * Builds compact page number list (numbers and '...') for pagination controls.
 * @param {number} currentPage
 * @param {number} totalPages
 * @returns {(number | 'ellipsis')[]}
 */
function getPaginationItems(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  /** @type {(number | 'ellipsis')[]} */
  const items = [1];
  const left = Math.max(2, currentPage - 1);
  const right = Math.min(totalPages - 1, currentPage + 1);

  if (left > 2) {
    items.push('ellipsis');
  }
  for (let p = left; p <= right; p += 1) {
    items.push(p);
  }
  if (right < totalPages - 1) {
    items.push('ellipsis');
  }
  items.push(totalPages);
  return items;
}

/**
 * Renders pagination controls below the table when total rows exceed PAGE_SIZE.
 * @param {number} filteredCount
 * @param {number} startIndex
 * @param {number} endIndex
 * @param {number} totalPages
 */
function renderPagination(filteredCount, startIndex, endIndex, totalPages) {
  const bar = getEl('pagination-bar');
  if (filteredCount <= PAGE_SIZE) {
    bar.hidden = true;
    return;
  }

  bar.hidden = false;
  getEl('pagination-info').textContent = STRINGS.pagination.rangeTemplate
    .replace('{start}', String(startIndex + 1))
    .replace('{end}', String(endIndex))
    .replace('{total}', String(filteredCount))
    .replace('{page}', String(state.currentPage))
    .replace('{totalPages}', String(totalPages));

  const controls = getEl('pagination-controls');
  controls.innerHTML = '';
  const fragment = document.createDocumentFragment();

  const prevBtn = document.createElement('button');
  prevBtn.type = 'button';
  prevBtn.className = 'pagination-btn';
  prevBtn.textContent = STRINGS.pagination.previous;
  prevBtn.disabled = state.currentPage <= 1;
  prevBtn.addEventListener('click', () => {
    if (state.currentPage > 1) {
      state.currentPage -= 1;
      renderRecordsTable();
      getEl('records-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
  fragment.appendChild(prevBtn);

  getPaginationItems(state.currentPage, totalPages).forEach((item) => {
    if (item === 'ellipsis') {
      const span = document.createElement('span');
      span.className = 'pagination-ellipsis';
      span.textContent = '…';
      fragment.appendChild(span);
      return;
    }

    const pageBtn = document.createElement('button');
    pageBtn.type = 'button';
    pageBtn.className = `pagination-btn${item === state.currentPage ? ' is-active' : ''}`;
    pageBtn.textContent = String(item);
    if (item === state.currentPage) {
      pageBtn.setAttribute('aria-current', 'page');
    }
    pageBtn.addEventListener('click', () => {
      if (state.currentPage !== item) {
        state.currentPage = item;
        renderRecordsTable();
        getEl('records-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
    fragment.appendChild(pageBtn);
  });

  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.className = 'pagination-btn';
  nextBtn.textContent = STRINGS.pagination.next;
  nextBtn.disabled = state.currentPage >= totalPages;
  nextBtn.addEventListener('click', () => {
    if (state.currentPage < totalPages) {
      state.currentPage += 1;
      renderRecordsTable();
      getEl('records-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
  fragment.appendChild(nextBtn);
  controls.appendChild(fragment);
}

/**
 * Renders the summary metadata, paginated table rows (50 per page), and empty state.
 */
function renderRecordsTable() {
  getEl('table-loading').hidden = true;

  const filtered = getFilteredRecords();
  const totalCount = state.records.length;
  const filteredCount = filtered.length;

  updateFilterSummary(filtered);

  // Records section subtitle
  getEl('records-count-line').textContent = STRINGS.recordsSection.showingTemplate
    .replace('{filtered}', String(filteredCount))
    .replace('{total}', String(totalCount));

  // Clear filters button state
  const clearBtn = /** @type {HTMLButtonElement} */ (getEl('btn-clear-filters'));
  clearBtn.disabled = !hasActiveFilters();

  const tbody = getEl('records-tbody');
  const emptyState = getEl('table-empty');

  if (filteredCount === 0) {
    tbody.innerHTML = '';
    getEl('pagination-bar').hidden = true;
    emptyState.hidden = false;
    const isFiltered = hasActiveFilters() && totalCount > 0;
    getEl('empty-title').textContent = isFiltered
      ? STRINGS.table.emptyFilteredTitle
      : STRINGS.table.emptyTitle;
    getEl('empty-description').textContent = isFiltered
      ? STRINGS.table.emptyFilteredDescription
      : STRINGS.table.emptyDescription;

    const emptyActionBtn = getEl('btn-empty-action');
    emptyActionBtn.textContent = isFiltered
      ? STRINGS.table.emptyActionClear
      : STRINGS.table.emptyActionAdd;
    emptyActionBtn.dataset.mode = isFiltered ? 'clear' : 'add';
    return;
  }

  emptyState.hidden = true;

  const totalPages = Math.max(1, Math.ceil(filteredCount / PAGE_SIZE));
  if (state.currentPage > totalPages) {
    state.currentPage = totalPages;
  } else if (state.currentPage < 1) {
    state.currentPage = 1;
  }

  const startIndex = (state.currentPage - 1) * PAGE_SIZE;
  const endIndex = Math.min(startIndex + PAGE_SIZE, filteredCount);
  const pageRows = filtered.slice(startIndex, endIndex);

  renderTableRows(pageRows, startIndex);
  renderPagination(filteredCount, startIndex, endIndex, totalPages);
}

/**
 * Renders the 4-category dropdown option manager below the table.
 */
function renderDropdownManager() {
  const grid = getEl('dropdown-manager-grid');
  grid.innerHTML = '';
  const gridFragment = document.createDocumentFragment();

  DROPDOWN_CATEGORIES.forEach((category) => {
    const config = STRINGS.dropdownManager.categories[category];
    const items = state.options[category] || [];

    const col = document.createElement('div');
    col.className = 'dropdown-category-column';

    const header = document.createElement('div');
    header.className = 'dropdown-category-header';

    const title = document.createElement('h3');
    title.className = 'dropdown-category-title';
    title.textContent = config.label;

    const count = document.createElement('span');
    count.className = 'dropdown-category-count';
    count.textContent = `${items.length} ${STRINGS.dropdownManager.itemCountSuffix}`;

    header.appendChild(title);
    header.appendChild(count);

    const addForm = document.createElement('form');
    addForm.className = 'dropdown-add-form';

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'field-control';
    input.placeholder = config.placeholder;
    input.setAttribute('aria-label', config.label);
    input.autocomplete = 'off';

    const addBtn = document.createElement('button');
    addBtn.type = 'submit';
    addBtn.className = 'btn btn-secondary btn-sm';
    addBtn.textContent = STRINGS.dropdownManager.addButton;

    addForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const rawVal = input.value.trim();
      if (!rawVal) {
        showToast(STRINGS.messages.optionEmpty, 'error');
        input.focus();
        return;
      }
      addBtn.disabled = true;
      const added = await handleAddDropdownOption(category, rawVal);
      addBtn.disabled = false;
      if (added) {
        input.value = '';
      }
    });

    addForm.appendChild(input);
    addForm.appendChild(addBtn);

    col.appendChild(header);
    col.appendChild(addForm);

    if (items.length === 0) {
      const emptyMsg = document.createElement('p');
      emptyMsg.className = 'dropdown-empty-note';
      emptyMsg.textContent = STRINGS.dropdownManager.emptyList;
      col.appendChild(emptyMsg);
    } else {
      const list = document.createElement('ul');
      list.className = 'dropdown-items-list';

      items.forEach((item) => {
        const optionKey = `${category}:${item.id}`;
        const isEditing = state.editingOptionKey === optionKey;
        const li = document.createElement('li');
        li.className = `dropdown-item-row${isEditing ? ' is-editing' : ''}`;

        if (isEditing) {
          const editForm = document.createElement('form');
          editForm.className = 'dropdown-item-edit-form';

          const editInput = document.createElement('input');
          editInput.type = 'text';
          editInput.className = 'field-control dropdown-edit-input';
          editInput.value = item.value;
          editInput.placeholder = config.placeholder;
          editInput.setAttribute('aria-label', `${STRINGS.dropdownManager.editButtonTitle} ${config.label}`);
          editInput.autocomplete = 'off';

          const editActions = document.createElement('div');
          editActions.className = 'dropdown-item-edit-actions';

          const saveBtn = document.createElement('button');
          saveBtn.type = 'submit';
          saveBtn.className = 'btn btn-primary btn-xs';
          saveBtn.textContent = STRINGS.dropdownManager.saveEditButton;

          const cancelBtn = document.createElement('button');
          cancelBtn.type = 'button';
          cancelBtn.className = 'btn btn-secondary btn-xs';
          cancelBtn.textContent = STRINGS.dropdownManager.cancelEditButton;
          cancelBtn.addEventListener('click', () => {
            state.editingOptionKey = null;
            renderDropdownManager();
          });

          editInput.addEventListener('keydown', (event) => {
            if (event.key === 'Escape') {
              event.preventDefault();
              state.editingOptionKey = null;
              renderDropdownManager();
            }
          });

          editForm.addEventListener('submit', async (event) => {
            event.preventDefault();
            const trimmed = editInput.value.trim();
            if (!trimmed) {
              showToast(STRINGS.messages.optionEmpty, 'error');
              editInput.focus();
              return;
            }
            saveBtn.disabled = true;
            cancelBtn.disabled = true;
            editInput.disabled = true;
            saveBtn.textContent = STRINGS.dropdownManager.savingEditButton;

            const updated = await handleUpdateDropdownOption(category, item, trimmed);
            if (!updated) {
              saveBtn.disabled = false;
              cancelBtn.disabled = false;
              editInput.disabled = false;
              saveBtn.textContent = STRINGS.dropdownManager.saveEditButton;
              editInput.focus();
            }
          });

          editActions.appendChild(cancelBtn);
          editActions.appendChild(saveBtn);
          editForm.appendChild(editInput);
          editForm.appendChild(editActions);
          li.appendChild(editForm);

          requestAnimationFrame(() => {
            editInput.focus();
            editInput.select();
          });
        } else {
          const valSpan = document.createElement('span');
          valSpan.className = 'dropdown-item-value';
          valSpan.textContent = item.value;
          valSpan.title = item.value;

          const actionsWrap = document.createElement('div');
          actionsWrap.className = 'dropdown-item-actions';

          const editBtn = document.createElement('button');
          editBtn.type = 'button';
          editBtn.className = 'dropdown-item-edit';
          editBtn.title = STRINGS.dropdownManager.editButtonTitle;
          editBtn.setAttribute('aria-label', `${STRINGS.dropdownManager.editButtonTitle} ${item.value}`);
          editBtn.innerHTML =
            '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M11.333 2A1.886 1.886 0 0 1 14 4.667l-8.333 8.333L2 14l1-3.667L11.333 2Z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
          editBtn.addEventListener('click', () => {
            state.editingOptionKey = optionKey;
            renderDropdownManager();
          });

          const delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'dropdown-item-delete';
          delBtn.textContent = '×';
          delBtn.title = STRINGS.dropdownManager.deleteButtonTitle;
          delBtn.setAttribute('aria-label', `${STRINGS.dropdownManager.deleteButtonTitle} ${item.value}`);
          delBtn.addEventListener('click', () => requestDeleteDropdownOption(category, item));

          actionsWrap.appendChild(editBtn);
          actionsWrap.appendChild(delBtn);
          li.appendChild(valSpan);
          li.appendChild(actionsWrap);
        }

        list.appendChild(li);
      });

      col.appendChild(list);
    }

    gridFragment.appendChild(col);
  });

  grid.appendChild(gridFragment);
}

/**
 * Expands or collapses the Dropdown Manager panel body.
 * @param {boolean} expanded
 */
function setDropdownManagerExpanded(expanded) {
  const body = getEl('dropdown-manager-body');
  const toggleBtn = getEl('btn-toggle-dropdowns');
  const label = getEl('btn-toggle-dropdowns-label');

  if (!expanded && state.editingOptionKey !== null) {
    state.editingOptionKey = null;
    renderDropdownManager();
  }

  body.hidden = !expanded;
  toggleBtn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
  label.textContent = expanded
    ? STRINGS.dropdownManager.collapseButton
    : STRINGS.dropdownManager.expandButton;
}

function renderAll() {
  renderAllSelects();
  renderRecordsTable();
  renderDropdownManager();
}

/**
 * Adds a dropdown item for one of the 4 dropdown categories.
 * @param {string} category
 * @param {string} value
 * @returns {Promise<boolean>}
 */
async function handleAddDropdownOption(category, value) {
  const categoryLabel = STRINGS.dropdownManager.categories[category].label;
  const exists = state.options[category].some(
    (item) => item.value.toLowerCase() === value.toLowerCase()
  );

  if (exists) {
    showToast(
      STRINGS.messages.optionDuplicate
        .replace('{value}', value)
        .replace('{category}', categoryLabel),
      'error'
    );
    return false;
  }

  try {
    /** @type {DropdownOptionItem} */
    let newOption;

    if (state.storageMode === 'supabase') {
      const rows = await supabaseRequest('dropdown_options', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({ category, value }),
      });
      const created = Array.isArray(rows) && rows[0] ? rows[0] : null;
      newOption = {
        id: created ? String(created.id) : getNextSequentialId(getAllDropdownOptions()),
        category,
        value,
      };
    } else {
      newOption = {
        id: getNextSequentialId(getAllDropdownOptions()),
        category,
        value,
      };
    }

    state.options[category].push(newOption);
    if (state.storageMode === 'local') {
      saveOptionsToLocalStorage();
    }

    renderAllSelects();
    renderDropdownManager();

    showToast(
      STRINGS.messages.optionAdded
        .replace('{value}', value)
        .replace('{category}', categoryLabel),
      'success'
    );
    return true;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    showToast(`${STRINGS.messages.supabaseErrorPrefix}${msg}`, 'error');
    return false;
  }
}

/**
 * Updates an existing dropdown item value in one of the 4 dropdown categories.
 * @param {string} category
 * @param {DropdownOptionItem} item
 * @param {string} newValue
 * @returns {Promise<boolean>}
 */
async function handleUpdateDropdownOption(category, item, newValue) {
  const categoryLabel = STRINGS.dropdownManager.categories[category].label;

  if (!newValue) {
    showToast(STRINGS.messages.optionEmpty, 'error');
    return false;
  }

  if (newValue === item.value) {
    state.editingOptionKey = null;
    renderDropdownManager();
    return true;
  }

  const duplicate = state.options[category].some(
    (opt) => opt.id !== item.id && opt.value.toLowerCase() === newValue.toLowerCase()
  );
  if (duplicate) {
    showToast(
      STRINGS.messages.optionDuplicate
        .replace('{value}', newValue)
        .replace('{category}', categoryLabel),
      'error'
    );
    return false;
  }

  try {
    if (state.storageMode === 'supabase') {
      await supabaseRequest(`dropdown_options?id=eq.${encodeURIComponent(item.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ value: newValue }),
      });
    }

    const oldValue = item.value;
    state.options[category] = state.options[category].map((opt) =>
      opt.id === item.id ? { ...opt, value: newValue } : opt
    );

    if (state.filters[category].includes(oldValue)) {
      const usedInRecords = state.records.some((r) => /** @type {any} */ (r)[category] === oldValue);
      if (!usedInRecords) {
        state.filters[category] = state.filters[category].filter((val) => val !== oldValue);
      }
    }

    if (state.storageMode === 'local') {
      saveOptionsToLocalStorage();
    }

    state.editingOptionKey = null;
    renderAllSelects();
    renderRecordsTable();
    renderDropdownManager();

    showToast(
      STRINGS.messages.optionUpdated
        .replace('{value}', newValue)
        .replace('{category}', categoryLabel),
      'success'
    );
    return true;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    showToast(`${STRINGS.messages.supabaseErrorPrefix}${msg}`, 'error');
    return false;
  }
}

/**
 * Opens confirmation modal to delete a dropdown item.
 * @param {string} category
 * @param {DropdownOptionItem} item
 */
function requestDeleteDropdownOption(category, item) {
  const categoryLabel = STRINGS.dropdownManager.categories[category].label;
  const message = STRINGS.confirmModal.deleteOptionMessage
    .replace('{category}', categoryLabel)
    .replace('{value}', item.value);

  openConfirmModal(STRINGS.confirmModal.deleteOptionTitle, message, async () => {
    try {
      if (state.storageMode === 'supabase') {
        await supabaseRequest(`dropdown_options?id=eq.${encodeURIComponent(item.id)}`, {
          method: 'DELETE',
        });
      }

      if (state.editingOptionKey === `${category}:${item.id}`) {
        state.editingOptionKey = null;
      }

      state.options[category] = state.options[category].filter((opt) => opt.id !== item.id);
      if (state.filters[category].includes(item.value)) {
        const usedInRecords = state.records.some((r) => /** @type {any} */ (r)[category] === item.value);
        if (!usedInRecords) {
          state.filters[category] = state.filters[category].filter((val) => val !== item.value);
        }
      }

      if (state.storageMode === 'local') {
        saveOptionsToLocalStorage();
      }

      renderAll();
      showToast(
        STRINGS.messages.optionDeleted
          .replace('{value}', item.value)
          .replace('{category}', categoryLabel),
        'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      showToast(`${STRINGS.messages.supabaseErrorPrefix}${msg}`, 'error');
    }
  });
}

/**
 * Handles Add Record form submission.
 * @param {SubmitEvent} event
 */
async function handleAddRecordSubmit(event) {
  event.preventDefault();
  if (state.submittingAdd) {
    return;
  }

  const errorEl = getEl('add-form-error');
  errorEl.hidden = true;

  const dateLocal = /** @type {HTMLInputElement} */ (getEl('input-date')).value;
  const kiln = /** @type {HTMLSelectElement} */ (getEl('input-kiln')).value;
  const truck = /** @type {HTMLSelectElement} */ (getEl('input-truck')).value;
  const tonnage = /** @type {HTMLSelectElement} */ (getEl('input-tonnage')).value;
  const site = /** @type {HTMLSelectElement} */ (getEl('input-site')).value;
  const note = /** @type {HTMLInputElement} */ (getEl('input-note')).value.trim();

  if (!dateLocal || !kiln || !truck || !tonnage || !site) {
    errorEl.textContent = STRINGS.messages.validationRequired;
    errorEl.hidden = false;
    return;
  }

  const payload = {
    delivery_date: fromDatetimeLocalValue(dateLocal),
    kiln_no: kiln,
    truck_no: truck,
    tonnage,
    destination_site: site,
    note,
  };

  state.submittingAdd = true;
  const submitBtn = /** @type {HTMLButtonElement} */ (getEl('btn-submit-record'));
  submitBtn.disabled = true;
  submitBtn.textContent = STRINGS.addForm.submittingButton;

  try {
    /** @type {DeliveryRecord} */
    let createdRecord;

    if (state.storageMode === 'supabase') {
      const rows = await supabaseRequest('delivery_records', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(payload),
      });
      const row = Array.isArray(rows) && rows[0] ? rows[0] : null;
      createdRecord = row
        ? normalizeRecord(row)
        : {
            id: getNextSequentialId(state.records),
            ...payload,
            created_at: new Date().toISOString(),
          };
    } else {
      createdRecord = {
        id: getNextSequentialId(state.records),
        ...payload,
        created_at: new Date().toISOString(),
      };
    }

    state.records.unshift(createdRecord);
    sortRecords();
    state.currentPage = 1;
    if (state.storageMode === 'local') {
      saveRecordsToLocalStorage();
    }

    resetAddForm();
    renderAllSelects();
    renderRecordsTable();
    showToast(STRINGS.messages.recordAdded, 'success');
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    errorEl.textContent = `${STRINGS.messages.supabaseErrorPrefix}${msg}`;
    errorEl.hidden = false;
  } finally {
    state.submittingAdd = false;
    submitBtn.disabled = false;
    submitBtn.textContent = STRINGS.addForm.submitButton;
  }
}

function resetAddForm() {
  const form = /** @type {HTMLFormElement} */ (getEl('add-record-form'));
  form.reset();
  /** @type {HTMLInputElement} */ (getEl('input-date')).value = toDatetimeLocalValue(new Date());
  getEl('add-form-error').hidden = true;
}

/**
 * Opens Edit Modal populated with record fields.
 * @param {DeliveryRecord} record
 */
function openEditModal(record) {
  getEl('edit-form-error').hidden = true;
  /** @type {HTMLInputElement} */ (getEl('edit-id')).value = record.id;
  /** @type {HTMLInputElement} */ (getEl('edit-date')).value = toDatetimeLocalValue(record.delivery_date);
  /** @type {HTMLInputElement} */ (getEl('edit-note')).value = record.note || '';

  populateSelect(
    /** @type {HTMLSelectElement} */ (getEl('edit-kiln')),
    state.options.kiln_no.map((o) => o.value),
    STRINGS.addForm.placeholders.selectOption,
    record.kiln_no
  );
  populateSelect(
    /** @type {HTMLSelectElement} */ (getEl('edit-truck')),
    state.options.truck_no.map((o) => o.value),
    STRINGS.addForm.placeholders.selectOption,
    record.truck_no
  );
  populateSelect(
    /** @type {HTMLSelectElement} */ (getEl('edit-tonnage')),
    state.options.tonnage.map((o) => o.value),
    STRINGS.addForm.placeholders.selectOption,
    record.tonnage
  );
  populateSelect(
    /** @type {HTMLSelectElement} */ (getEl('edit-site')),
    state.options.destination_site.map((o) => o.value),
    STRINGS.addForm.placeholders.selectOption,
    record.destination_site
  );

  getEl('edit-modal').hidden = false;
  getEl('edit-date').focus();
}

function closeEditModal() {
  getEl('edit-modal').hidden = true;
}

/**
 * Saves changes from Edit Modal.
 * @param {SubmitEvent} event
 */
async function handleEditRecordSubmit(event) {
  event.preventDefault();
  if (state.submittingEdit) {
    return;
  }

  const errorEl = getEl('edit-form-error');
  errorEl.hidden = true;

  const id = /** @type {HTMLInputElement} */ (getEl('edit-id')).value;
  const dateLocal = /** @type {HTMLInputElement} */ (getEl('edit-date')).value;
  const kiln = /** @type {HTMLSelectElement} */ (getEl('edit-kiln')).value;
  const truck = /** @type {HTMLSelectElement} */ (getEl('edit-truck')).value;
  const tonnage = /** @type {HTMLSelectElement} */ (getEl('edit-tonnage')).value;
  const site = /** @type {HTMLSelectElement} */ (getEl('edit-site')).value;
  const note = /** @type {HTMLInputElement} */ (getEl('edit-note')).value.trim();

  if (!dateLocal || !kiln || !truck || !tonnage || !site) {
    errorEl.textContent = STRINGS.messages.validationRequired;
    errorEl.hidden = false;
    return;
  }

  const updatedFields = {
    delivery_date: fromDatetimeLocalValue(dateLocal),
    kiln_no: kiln,
    truck_no: truck,
    tonnage,
    destination_site: site,
    note,
  };

  state.submittingEdit = true;
  const saveBtn = /** @type {HTMLButtonElement} */ (getEl('btn-save-edit'));
  saveBtn.disabled = true;
  saveBtn.textContent = STRINGS.editModal.savingButton;

  try {
    if (state.storageMode === 'supabase') {
      await supabaseRequest(`delivery_records?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(updatedFields),
      });
    }

    state.records = state.records.map((rec) =>
      rec.id === id ? { ...rec, ...updatedFields } : rec
    );
    sortRecords();
    if (state.storageMode === 'local') {
      saveRecordsToLocalStorage();
    }

    closeEditModal();
    renderAllSelects();
    renderRecordsTable();
    showToast(STRINGS.messages.recordUpdated, 'success');
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    errorEl.textContent = `${STRINGS.messages.supabaseErrorPrefix}${msg}`;
    errorEl.hidden = false;
  } finally {
    state.submittingEdit = false;
    saveBtn.disabled = false;
    saveBtn.textContent = STRINGS.editModal.saveButton;
  }
}

/**
 * Opens confirmation modal to delete a delivery record.
 * @param {DeliveryRecord} record
 */
function requestDeleteRecord(record) {
  const info = `${formatDisplayDate(record.delivery_date)} · ${record.truck_no}`;
  const message = STRINGS.confirmModal.deleteRecordMessage.replace('{info}', info);

  openConfirmModal(STRINGS.confirmModal.deleteRecordTitle, message, async () => {
    try {
      if (state.storageMode === 'supabase') {
        await supabaseRequest(`delivery_records?id=eq.${encodeURIComponent(record.id)}`, {
          method: 'DELETE',
        });
      }

      state.records = state.records.filter((r) => r.id !== record.id);
      if (state.storageMode === 'local') {
        saveRecordsToLocalStorage();
      }

      renderAllSelects();
      renderRecordsTable();
      showToast(STRINGS.messages.recordDeleted, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      showToast(`${STRINGS.messages.supabaseErrorPrefix}${msg}`, 'error');
    }
  });
}

/**
 * @param {string} title
 * @param {string} message
 * @param {() => Promise<void>} onConfirm
 */
function openConfirmModal(title, message, onConfirm) {
  getEl('confirm-modal-title').textContent = title;
  getEl('confirm-modal-message').textContent = message;
  state.pendingConfirmAction = onConfirm;
  getEl('confirm-modal').hidden = false;
  getEl('btn-accept-confirm').focus();
}

function closeConfirmModal() {
  getEl('confirm-modal').hidden = true;
  state.pendingConfirmAction = null;
}

function clearAllFilters() {
  if (noteFilterTimer !== null) {
    clearTimeout(noteFilterTimer);
    noteFilterTimer = null;
  }
  state.filters.kiln_no = [];
  state.filters.truck_no = [];
  state.filters.tonnage = [];
  state.filters.destination_site = [];
  state.filters.note = '';
  state.currentPage = 1;

  /** @type {HTMLInputElement} */ (getEl('filter-note')).value = '';
  renderFilterCheckboxes();
  renderRecordsTable();
}

/**
 * Prepares print metadata header, renders all filtered rows for print, and triggers browser Print / Save as PDF.
 */
function handlePrintPdf() {
  const filtered = getFilteredRecords();
  getEl('print-generated-at').textContent = `${STRINGS.print.generatedAtLabel} ${formatDisplayDate(new Date())}`;

  const activeParts = [];
  if (state.filters.kiln_no.length > 0) {
    activeParts.push(`${STRINGS.table.headers.kiln}: ${state.filters.kiln_no.join(', ')}`);
  }
  if (state.filters.truck_no.length > 0) {
    activeParts.push(`${STRINGS.table.headers.truck}: ${state.filters.truck_no.join(', ')}`);
  }
  if (state.filters.tonnage.length > 0) {
    activeParts.push(`${STRINGS.table.headers.tonnage}: ${state.filters.tonnage.join(', ')}`);
  }
  if (state.filters.destination_site.length > 0) {
    activeParts.push(`${STRINGS.table.headers.site}: ${state.filters.destination_site.join(', ')}`);
  }
  if (state.filters.note.trim()) {
    activeParts.push(`${STRINGS.table.headers.note}: "${state.filters.note.trim()}"`);
  }

  const filterSummary =
    activeParts.length > 0 ? activeParts.join(' · ') : STRINGS.print.allRecordsFilterLabel;

  const summaryRow = getEl('print-summary-row');
  summaryRow.innerHTML = '';

  const spanFilter = document.createElement('span');
  spanFilter.textContent = `${STRINGS.print.activeFiltersLabel} ${filterSummary}`;

  const spanCount = document.createElement('span');
  spanCount.textContent = `${STRINGS.print.totalRowsLabel} ${filtered.length} ${STRINGS.summary.recordsUnit}`;

  const spanTonnage = document.createElement('span');
  spanTonnage.textContent = `${STRINGS.print.totalTonnageLabel} ${computeTotalTonnage(filtered)} ${STRINGS.summary.tonnageUnit}`;

  summaryRow.appendChild(spanFilter);
  summaryRow.appendChild(spanCount);
  summaryRow.appendChild(spanTonnage);

  if (filtered.length > PAGE_SIZE) {
    renderTableRows(filtered, 0);
  }

  const restorePaginatedView = () => {
    window.removeEventListener('afterprint', restorePaginatedView);
    renderRecordsTable();
  };
  window.addEventListener('afterprint', restorePaginatedView);

  window.print();
}

function bindEvents() {
  // Set current datetime initially & on "Now" button
  /** @type {HTMLInputElement} */ (getEl('input-date')).value = toDatetimeLocalValue(new Date());
  getEl('btn-set-now').addEventListener('click', () => {
    /** @type {HTMLInputElement} */ (getEl('input-date')).value = toDatetimeLocalValue(new Date());
  });

  // Add record form
  getEl('add-record-form').addEventListener('submit', handleAddRecordSubmit);

  // Sync banner actions
  getEl('btn-retry-sync').addEventListener('click', () => loadInitialData(true));
  getEl('btn-dismiss-banner').addEventListener('click', () => {
    getEl('sync-banner').hidden = true;
  });

  // Topbar reload & table print PDF buttons
  getEl('btn-reload-page').addEventListener('click', () => {
    window.location.reload();
  });
  getEl('btn-print-table').addEventListener('click', handlePrintPdf);

  // Column sort buttons next to column titles
  document.querySelectorAll('.th-sort-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const col = /** @type {HTMLElement} */ (btn).dataset.sortCol;
      if (!col) {
        return;
      }
      if (state.sort.column === col) {
        state.sort.direction = state.sort.direction === 'asc' ? 'desc' : 'asc';
      } else {
        state.sort.column = col;
        state.sort.direction = 'asc';
      }
      state.currentPage = 1;
      sortRecords();
      updateSortIndicators();
      renderRecordsTable();
    });
  });

  // In-column checkbox filter list toggles (default collapsed) & toolbar expand/collapse all
  getEl('btn-toggle-filters').addEventListener('click', () => {
    const anyExpanded = FILTER_COLUMNS.some(({ cat }) => state.expandedFilterColumns[cat]);
    setAllFilterColumnsExpanded(!anyExpanded);
  });

  document.querySelectorAll('.th-filter-toggle').forEach((btn) => {
    btn.addEventListener('click', () => {
      const colKey = /** @type {HTMLElement} */ (btn).dataset.filterCol;
      if (!colKey) {
        return;
      }
      const nextExpanded = !state.expandedFilterColumns[colKey];
      setFilterColumnExpanded(colKey, nextExpanded);
    });
  });

  document.querySelectorAll('[data-filter-clear]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = /** @type {HTMLElement} */ (btn).dataset.filterClear;
      if (!cat) {
        return;
      }
      state.filters[cat] = [];
      state.currentPage = 1;
      getEl(`filter-list-${cat}`)
        .querySelectorAll('.filter-checkbox-input')
        .forEach((inputEl) => {
          const cb = /** @type {HTMLInputElement} */ (inputEl);
          cb.checked = false;
          cb.closest('.filter-checkbox-item')?.classList.remove('is-checked');
        });
      renderRecordsTable();
    });
  });

  getEl('filter-note').addEventListener('input', (e) => {
    state.filters.note = /** @type {HTMLInputElement} */ (e.target).value;
    state.currentPage = 1;
    if (noteFilterTimer !== null) {
      clearTimeout(noteFilterTimer);
    }
    noteFilterTimer = window.setTimeout(() => {
      noteFilterTimer = null;
      renderRecordsTable();
    }, 120);
  });

  getEl('btn-clear-filters').addEventListener('click', clearAllFilters);

  // Empty state CTA
  getEl('btn-empty-action').addEventListener('click', (e) => {
    const mode = /** @type {HTMLElement} */ (e.currentTarget).dataset.mode;
    if (mode === 'clear') {
      clearAllFilters();
    } else {
      getEl('input-date').focus();
      getEl('add-record-section').scrollIntoView({ behavior: 'smooth' });
    }
  });

  // Collapsible Dropdown Manager
  getEl('btn-toggle-dropdowns').addEventListener('click', () => {
    const isExpanded = getEl('btn-toggle-dropdowns').getAttribute('aria-expanded') === 'true';
    setDropdownManagerExpanded(!isExpanded);
  });

  getEl('nav-dropdowns').addEventListener('click', () => {
    setDropdownManagerExpanded(true);
  });

  // Edit Modal
  getEl('edit-record-form').addEventListener('submit', handleEditRecordSubmit);
  getEl('btn-close-edit').addEventListener('click', closeEditModal);
  getEl('btn-cancel-edit').addEventListener('click', closeEditModal);
  getEl('edit-modal').addEventListener('click', (e) => {
    if (e.target === getEl('edit-modal')) {
      closeEditModal();
    }
  });

  // Confirm Modal
  getEl('btn-close-confirm').addEventListener('click', closeConfirmModal);
  getEl('btn-cancel-confirm').addEventListener('click', closeConfirmModal);
  getEl('confirm-modal').addEventListener('click', (e) => {
    if (e.target === getEl('confirm-modal')) {
      closeConfirmModal();
    }
  });
  getEl('btn-accept-confirm').addEventListener('click', async () => {
    const action = state.pendingConfirmAction;
    if (!action) {
      closeConfirmModal();
      return;
    }
    const acceptBtn = /** @type {HTMLButtonElement} */ (getEl('btn-accept-confirm'));
    acceptBtn.disabled = true;
    await action();
    acceptBtn.disabled = false;
    closeConfirmModal();
  });

  // Escape closes modals
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!getEl('confirm-modal').hidden) {
        closeConfirmModal();
      } else if (!getEl('edit-modal').hidden) {
        closeEditModal();
      }
    }
  });

  // Auto-refresh connection status on browser network state changes
  window.addEventListener('online', () => {
    loadInitialData(true);
  });
  window.addEventListener('offline', () => {
    updateConnectionStatus('connecting');
  });
}

function init() {
  applyStrings();
  bindEvents();
  loadInitialData(false);
}

init();

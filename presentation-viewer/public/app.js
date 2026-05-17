const API_URL = window.location.origin;

let allPresentations = [];
let usersCurrentPage = 1;
let usersData = [];
let usersSortKey = 'createdAt';
let usersSortDir = 'desc';
let usersSearchQuery = '';
let usersSearchTimer = null;

// DOM elements
const loadingState = document.getElementById('loadingState');
const errorState = document.getElementById('errorState');
const emptyState = document.getElementById('emptyState');
const presentationsList = document.getElementById('presentationsList');
const refreshBtn = document.getElementById('refreshBtn');
const searchInput = document.getElementById('searchInput');
const totalCountEl = document.getElementById('totalCount');
const totalSizeEl = document.getElementById('totalSize');
const feedbackFilterCheckbox = document.getElementById('feedbackFilter');
const statsContent = document.getElementById('statsContent');

// ── Tab switching ─────────────────────────────────────────────────────────────
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach(p => p.style.display = 'none');
    btn.classList.add('active');
    const panel = document.getElementById('tab-' + btn.dataset.tab);
    if (panel) panel.style.display = 'block';
    if (btn.dataset.tab === 'users') {
      loadUsers(usersCurrentPage);
    }
    if (btn.dataset.tab === 'presentations') {
      loadPresentations();
    }
  });
});

// Load stats on page load (Usage tab is default); presentations load on tab click
document.addEventListener('DOMContentLoaded', () => {
  loadStats();
});

// Refresh button
refreshBtn.addEventListener('click', () => {
  loadPresentations();
});

document.getElementById('usersRefreshBtn').addEventListener('click', () => {
  document.getElementById('usersSearchInput').value = '';
  usersSearchQuery = '';
  loadUsers(usersCurrentPage);
});

document.getElementById('usersSearchInput').addEventListener('input', (e) => {
  clearTimeout(usersSearchTimer);
  const q = e.target.value.trim();
  usersSearchTimer = setTimeout(() => {
    usersSearchQuery = q;
    if (q) {
      searchUsers(q);
    } else {
      loadUsers(1);
    }
  }, 300);
});

// Search functionality
searchInput.addEventListener('input', (e) => {
  const query = e.target.value.toLowerCase();
  const filtered = allPresentations.filter(p => 
    p.fileName.toLowerCase().includes(query)
  );
  renderPresentations(filtered);
});

// Feedback filter toggle
if (feedbackFilterCheckbox) {
  feedbackFilterCheckbox.addEventListener('change', () => {
    const query = searchInput.value.toLowerCase();
    const filtered = allPresentations.filter(p => 
      p.fileName.toLowerCase().includes(query)
    );
    renderPresentations(filtered);
  });
}

// Load presentations from API
async function loadPresentations() {
  try {
    showLoading();
    
    const response = await fetch(`${API_URL}/api/presentations`);
    const data = await response.json();
    
    if (!data.success) {
      throw new Error(data.error || 'Failed to load presentations');
    }
    
    allPresentations = data.presentations;
    
    if (allPresentations.length === 0) {
      showEmpty();
    } else {
      updateStats();
      renderPresentations(allPresentations);
    }
    
  } catch (error) {
    showError(error.message);
  }
}

// Load statistics from API
async function loadStats() {
  if (!statsContent) return;

  try {
    statsContent.textContent = 'Loading stats...';
    const response = await fetch(`${API_URL}/api/stats`);
    const data = await response.json();

    if (!data.success) {
      throw new Error(data.error || 'Failed to load stats');
    }

    renderStats(data);
  } catch (error) {
    statsContent.textContent = 'Failed to load stats.';
  }
}

// Show loading state
function showLoading() {
  loadingState.style.display = 'block';
  errorState.style.display = 'none';
  emptyState.style.display = 'none';
  presentationsList.innerHTML = '';
}

// Show error state
function showError(message) {
  loadingState.style.display = 'none';
  errorState.style.display = 'block';
  emptyState.style.display = 'none';
  presentationsList.innerHTML = '';
  errorState.querySelector('.error-message').textContent = `Error: ${message}`;
}

// Show empty state
function showEmpty() {
  loadingState.style.display = 'none';
  errorState.style.display = 'none';
  emptyState.style.display = 'block';
  presentationsList.innerHTML = '';
  totalCountEl.textContent = '0';
  totalSizeEl.textContent = '0 MB';
}

// Update statistics
function updateStats() {
  const totalSize = allPresentations.reduce((sum, p) => sum + (p.fileSize || 0), 0);
  totalCountEl.textContent = allPresentations.length;
  totalSizeEl.textContent = (totalSize / (1024 * 1024)).toFixed(2) + ' MB';
}

// Render weekly stats with per-day breakdown
function renderStats(stats) {
  if (!statsContent) return;

  const { weeks = [], totalLast60Days = 0, windowDays = 60, currentMonthTotal = 0, previousMonthTotal = 0 } = stats;

  const formatShortDate = (iso) => {
    const d = new Date(iso);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const weeklyHtml = weeks.length
    ? weeks.map((week, index) => {
        const labelBase = `Week ${index + 1} (${formatShortDate(week.start)} – ${formatShortDate(week.end)})`;
        const labelTotals = `${week.total} total${week.failure ? ` · ${week.failure} fail` : ''}`;
        const label = `${labelBase} — ${labelTotals}`;
        const daysHtml = week.days.map(day => `
          <li class="stats-list-item">
            <div class="stats-list-label">${formatShortDate(day.date)}</div>
            <div class="stats-list-value">${day.total} total${day.failure ? ` · ${day.failure} fail` : ''}</div>
          </li>
        `).join('');
        return `
          <details class="stats-section stats-week" ${index === 0 ? 'open' : ''}>
            <summary class="stats-week-summary">${label}</summary>
            <div class="stats-week-body">
              <ul class="stats-list">
                ${daysHtml}
              </ul>
            </div>
          </details>
        `;
      }).join('')
    : '<p class="stats-empty">No data for the selected window.</p>';

  const totalFailures = weeks.reduce((acc, w) => acc + (w.failure || 0), 0);

  const summaryHtml = `
    <div class="stats-summary stats-summary-global">
      <div>Total last ${windowDays} days: <strong>${totalLast60Days}</strong>${totalFailures ? ` 
        <span class="stats-summary-detail">(${totalFailures} fail)</span>` : ''}
      </div>
      <div class="stats-month-row">Last month: <strong>${previousMonthTotal}</strong></div>
      <div class="stats-month-row">This month: <strong>${currentMonthTotal}</strong></div>
    </div>
  `;

  statsContent.innerHTML = weeklyHtml + summaryHtml;
}

function hasFeedbackText(presentation) {
  return typeof presentation.reportText === 'string' && presentation.reportText.trim().length > 0;
}

function applyFeedbackSorting(presentations) {
  if (!feedbackFilterCheckbox || !feedbackFilterCheckbox.checked) {
    return presentations;
  }
  return [...presentations].sort((a, b) => {
    const aHas = hasFeedbackText(a);
    const bHas = hasFeedbackText(b);
    if (aHas !== bHas) {
      return aHas ? -1 : 1;
    }
    // Within the same group, keep newest first
    const aDate = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const bDate = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return bDate - aDate;
  });
}

// Render presentations
function renderPresentations(presentations) {
  loadingState.style.display = 'none';
  errorState.style.display = 'none';
  emptyState.style.display = 'none';

  const listToRender = applyFeedbackSorting(presentations);

  presentationsList.innerHTML = listToRender.map(p => `
    <div class="presentation-card" data-id="${p._id}">
      <div class="card-header">
        <h3 class="card-title">${escapeHtml(p.fileName)}</h3>
        <div class="card-actions">
          <button class="btn-small btn-download" onclick="downloadPresentation('${p._id}', '${escapeHtml(p.fileName)}')">
            ⬇️ Download
          </button>
          <button class="btn-small btn-delete" onclick="deletePresentation('${p._id}')">
            🗑️ Delete
          </button>
        </div>
      </div>
      
      <div class="card-meta">
        <div class="meta-item">
          <span class="meta-label">Theme:</span>
          <span class="theme-badge">${p.themeId || 'default'}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">Slides:</span>
          <span>${p.slideCount || 0}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">Size:</span>
          <span>${formatFileSize(p.fileSize)}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">Created:</span>
          <span>${formatDate(p.createdAt)}</span>
        </div>
        ${typeof p.userHappy === 'boolean' ? `
        <div class="meta-item">
          <span class="meta-label">User Feedback:</span>
          <span class="feedback-icon ${p.userHappy ? 'happy' : 'unhappy'}">
            ${p.userHappy ? '✓' : '✗'}
          </span>
        </div>
        ` : ''}
      </div>
      
      ${p.inputText ? `
        <details class="input-text-collapsible">
          <summary class="input-text-summary">📝 Input Text</summary>
          <div class="input-text-content">
            ${escapeHtml(p.inputText)}
          </div>
        </details>
      ` : ''}
      
      ${p.attachedFiles && p.attachedFiles.length > 0 ? `
        <details class="input-text-collapsible">
          <summary class="input-text-summary">📎 Attached Files (${p.attachedFiles.length})</summary>
          <div class="file-list">
            ${p.attachedFiles.map(f => `
              <div class="file-item">
                <span class="file-icon">${getFileIcon(f.name)}</span>
                <span class="file-name">${escapeHtml(f.name)}</span>
                ${f.size ? `<span class="file-size">${formatFileSize(f.size)}</span>` : ''}
              </div>
            `).join('')}
          </div>
        </details>
      ` : ''}
      
      ${p.reportText ? `
        <details class="input-text-collapsible">
          <summary class="input-text-summary">⚠️ User Report</summary>
          <div class="input-text-content report-text">
            ${escapeHtml(p.reportText)}
          </div>
        </details>
      ` : ''}
    </div>
  `).join('');
}

// Download presentation
async function downloadPresentation(id, fileName) {
  try {
    const btn = event.target;
    btn.disabled = true;
    btn.textContent = '⏳ Downloading...';
    
    const response = await fetch(`${API_URL}/api/presentations/${id}/download`);
    
    if (!response.ok) {
      throw new Error('Download failed');
    }
    
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
    
    btn.disabled = false;
    btn.textContent = '✅ Downloaded!';
    setTimeout(() => {
      btn.textContent = '⬇️ Download';
    }, 2000);
    
  } catch (error) {
    alert('Failed to download presentation: ' + error.message);
    event.target.disabled = false;
    event.target.textContent = '⬇️ Download';
  }
}

// Delete presentation
async function deletePresentation(id) {
  if (!confirm('Are you sure you want to delete this presentation? This action cannot be undone.')) {
    return;
  }
  
  try {
    const response = await fetch(`${API_URL}/api/presentations/${id}`, {
      method: 'DELETE'
    });
    
    const data = await response.json();
    
    if (!data.success) {
      throw new Error(data.error || 'Delete failed');
    }
    
    // Remove from UI
    allPresentations = allPresentations.filter(p => p._id !== id);
    
    if (allPresentations.length === 0) {
      showEmpty();
    } else {
      updateStats();
      renderPresentations(allPresentations);
    }
    
  } catch (error) {
    alert('Failed to delete presentation: ' + error.message);
  }
}

// Utility functions
function formatFileSize(bytes) {
  if (!bytes) return '0 B';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return mb.toFixed(2) + ' MB';
  const kb = bytes / 1024;
  return kb.toFixed(2) + ' KB';
}

function getFileIcon(fileName) {
  const ext = fileName.split('.').pop()?.toLowerCase();
  const icons = {
    pdf: '📄',
    docx: '📝',
    doc: '📝',
    jpg: '🖼️',
    jpeg: '🖼️',
    png: '🖼️',
    gif: '🖼️',
    webp: '🖼️'
  };
  return icons[ext] || '📎';
}

function formatDate(dateString) {
  const date = new Date(dateString);
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function formatShortDate(dateString) {
  const d = new Date(dateString);
  if (isNaN(d)) return '—';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}.${mm}.${yyyy}`;
}

function formatShortDateTime(dateString) {
  const d = new Date(dateString);
  if (isNaN(d)) return '—';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const HH = String(d.getHours()).padStart(2, '0');
  const MM = String(d.getMinutes()).padStart(2, '0');
  return `${dd}.${mm}.${yyyy} ${HH}:${MM}`;
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// ── Users tab ─────────────────────────────────────────────────────────────────

async function searchUsers(q) {
  const wrapper = document.getElementById('usersTableWrapper');
  const loadingEl = document.getElementById('usersLoadingState');
  const errorEl = document.getElementById('usersErrorState');
  const emptyEl = document.getElementById('usersEmptyState');
  const paginationEl = document.getElementById('usersPagination');
  const totalLabel = document.getElementById('usersTotalLabel');

  loadingEl.style.display = 'block';
  errorEl.style.display = 'none';
  emptyEl.style.display = 'none';
  wrapper.innerHTML = '';
  paginationEl.innerHTML = '';

  try {
    const url = `${API_URL}/api/users/search?q=${encodeURIComponent(q)}`;
    const response = await fetch(url);
    const data = await response.json();

    loadingEl.style.display = 'none';
    if (!data.success) throw new Error(data.error || 'Search failed');

    if (!data.users.length) {
      emptyEl.style.display = 'block';
      totalLabel.textContent = 'No results';
      return;
    }

    totalLabel.textContent = `${data.users.length} result${data.users.length !== 1 ? 's' : ''}`;
    renderUsersTable(data.users, wrapper);
  } catch (err) {
    loadingEl.style.display = 'none';
    errorEl.style.display = 'block';
    errorEl.querySelector('.error-message').textContent = `Error: ${err.message}`;
  }
}

async function loadUsers(page) {
  const wrapper = document.getElementById('usersTableWrapper');
  const loadingEl = document.getElementById('usersLoadingState');
  const errorEl = document.getElementById('usersErrorState');
  const emptyEl = document.getElementById('usersEmptyState');
  const paginationEl = document.getElementById('usersPagination');
  const totalLabel = document.getElementById('usersTotalLabel');

  loadingEl.style.display = 'block';
  errorEl.style.display = 'none';
  emptyEl.style.display = 'none';
  wrapper.innerHTML = '';
  paginationEl.innerHTML = '';

  try {
    const url = `${API_URL}/api/users?page=${page}&sortKey=${encodeURIComponent(usersSortKey)}&sortDir=${encodeURIComponent(usersSortDir)}`;
    const response = await fetch(url);
    const data = await response.json();

    loadingEl.style.display = 'none';

    if (!data.success) throw new Error(data.error || 'Failed to load users');

    if (data.total === 0) {
      emptyEl.style.display = 'block';
      return;
    }

    totalLabel.textContent = `${data.total} users total`;
    usersCurrentPage = data.page;
    usersData = data.users;

    renderUsersTable(usersData, wrapper);
    renderUsersPagination(data.page, data.totalPages, paginationEl);
  } catch (err) {
    loadingEl.style.display = 'none';
    errorEl.style.display = 'block';
    errorEl.querySelector('.error-message').textContent = `Error: ${err.message}`;
  }
}

const USER_COLUMNS = [
  { key: null,                 label: '#',                 cls: 'col-num' },
  { key: 'installationId',    label: 'Installation ID',   cls: '' },
  { key: 'email',             label: 'Email',             cls: '' },
  { key: 'googleSub',         label: 'Google Sub',        cls: '' },
  { key: 'plan',              label: 'Plan',              cls: '' },
  { key: 'acquisitionCountry', label: 'Country',          cls: '' },
  { key: 'hourlyUsed',        label: 'Hourly Used',       cls: 'col-num' },
  { key: 'monthlyUsed',       label: 'Monthly Used',      cls: 'col-num' },
  { key: 'totalPresentations', label: 'All-time Pres.',   cls: 'col-num' },
  { key: 'lastRequest',       label: 'Last Request',      cls: '' },
  { key: 'createdAt',         label: 'Created',           cls: '' },
  { key: null,                 label: 'Actions',           cls: 'col-actions' },
];

function onSortHeader(key) {
  if (usersSortKey === key) {
    usersSortDir = usersSortDir === 'asc' ? 'desc' : 'asc';
  } else {
    usersSortKey = key;
    usersSortDir = 'asc';
  }
  loadUsers(1);
}

function renderUsersTable(users, wrapper) {
  const rows = users.map((u, i) => {
    const presentationCount = Array.isArray(u.presentations) ? u.presentations.length : '—';
    const plan = u.plan || 'free';
    const planBadge = plan === 'paid'
      ? `<span class="plan-badge plan-paid">paid</span>`
      : `<span class="plan-badge plan-free">free</span>`;

    return `<tr>
      <td class="col-num">${i + 1 + (usersCurrentPage - 1) * 100}</td>
      <td class="col-id"><code class="install-id">${escapeHtml(u.installationId || '—')}</code></td>
      <td>${escapeHtml(u.email || '—')}</td>
      <td>${escapeHtml(u.googleSub || '—')}</td>
      <td>${planBadge}</td>
      <td>${escapeHtml(u.acquisitionCountry || '—')}</td>
      <td class="col-num">${u.hourlyUsed ?? '—'}</td>
      <td class="col-num">${u.monthlyUsed ?? '—'}</td>
      <td class="col-num">${u.totalPresentations ?? '—'}</td>
      <td>${u.lastRequest ? formatShortDateTime(u.lastRequest) : '—'}</td>
      <td>${u.createdAt ? formatShortDate(u.createdAt) : '—'}</td>
      <td><button class="portal-btn" data-id="${escapeHtml(u.installationId || '')}" title="Open customer portal">Portal</button></td>
    </tr>`;
  }).join('');

  const headerCells = USER_COLUMNS.map(col => {
    if (col.label === 'Actions') return `<th class="col-actions">Actions</th>`;
    if (!col.key) return `<th class="col-num">#</th>`;
    const isActive = usersSortKey === col.key;
    const arrow = isActive ? (usersSortDir === 'asc' ? ' ▲' : ' ▼') : '';
    const cls = [col.cls, 'sortable-th', isActive ? 'sort-active' : ''].filter(Boolean).join(' ');
    return `<th class="${cls}" onclick="onSortHeader('${col.key}')">${col.label}${arrow}</th>`;
  }).join('');

  wrapper.innerHTML = `
    <div class="users-table-scroll">
      <table class="users-table">
        <thead><tr>${headerCells}</tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;

  wrapper.querySelectorAll('.portal-btn').forEach(btn => {
    btn.addEventListener('click', () => openPortalForUser(btn.dataset.id));
  });
}

async function openPortalForUser(installationId) {
  if (!installationId) return;
  const btn = document.querySelector(`.portal-btn[data-id="${CSS.escape(installationId)}"]`);
  if (btn) { btn.disabled = true; btn.textContent = '...'; }
  try {
    const resp = await fetch('/api/customer-portal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ installationId }),
    });
    const data = await resp.json();
    if (data.portalUrl) {
      window.open(data.portalUrl, '_blank', 'noopener');
    } else {
      alert('Could not get portal URL: ' + (data.error || 'Unknown error'));
    }
  } catch (err) {
    alert('Request failed: ' + err.message);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Portal'; }
  }
}

function renderUsersPagination(page, totalPages, container) {
  if (totalPages <= 1) return;

  const pages = [];
  for (let p = 1; p <= totalPages; p++) {
    if (p === 1 || p === totalPages || Math.abs(p - page) <= 2) {
      pages.push(p);
    } else if (pages[pages.length - 1] !== '…') {
      pages.push('…');
    }
  }

  container.innerHTML = pages.map(p =>
    p === '…'
      ? `<span class="page-ellipsis">…</span>`
      : `<button class="page-btn${p === page ? ' active' : ''}" onclick="loadUsers(${p})">${p}</button>`
  ).join('');
}

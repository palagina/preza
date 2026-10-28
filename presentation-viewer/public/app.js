const API_URL = window.location.origin;

let allPresentations = [];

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
const installStatsContent = document.getElementById('installStatsContent');

// Load presentations on page load; stats load lazily when the Usage tab is first opened
document.addEventListener('DOMContentLoaded', () => {
  // Usage tab is active by default — load stats immediately
  loadStats();
});

// Refresh button (presentations tab)
refreshBtn.addEventListener('click', () => {
  loadPresentations();
});

// Refresh button (usage/stats tab)
const refreshStatsBtn = document.getElementById('refreshStatsBtn');
if (refreshStatsBtn) {
  refreshStatsBtn.addEventListener('click', () => loadStats());
}

const refreshInstallStatsBtn = document.getElementById('refreshInstallStatsBtn');
if (refreshInstallStatsBtn) {
  refreshInstallStatsBtn.addEventListener('click', () => loadInstallStats());
}

// Active user filter for presentations tab
let activeUserFilter = null;
const userFilterBanner = document.getElementById('userFilterBanner');
const clearUserFilterBtn = document.getElementById('clearUserFilter');

function applyPresentationFilters() {
  const query = searchInput.value.toLowerCase();
  const filtered = allPresentations.filter(p => {
    const matchesSearch = p.fileName.toLowerCase().includes(query);
    const matchesUser = !activeUserFilter || p.installationId === activeUserFilter;
    return matchesSearch && matchesUser;
  });
  renderPresentations(filtered);
}

function setUserFilter(installationId) {
  activeUserFilter = installationId;
  if (userFilterBanner && clearUserFilterBtn) {
    userFilterBanner.style.display = installationId ? 'flex' : 'none';
    userFilterBanner.querySelector('.filter-label').textContent =
      `Showing presentations for: ${installationId}`;
  }
  // Switch to presentations tab
  tabButtons.forEach((b) => b.classList.toggle('active', b.getAttribute('data-tab') === 'presentations'));
  tabPanels.forEach((p) => p.classList.toggle('active', p.id === 'tab-presentations'));
  if (!presentationsLoaded) {
    loadPresentations();
    presentationsLoaded = true;
  } else {
    applyPresentationFilters();
  }
}

async function setPremium(installationId, active) {
  const verb = active ? 'grant premium to' : 'revoke premium from';
  const user = allUsers.find((u) => u.installationId === installationId) || {};
  if (!confirm(`Are you sure you want to ${verb} this user?\n\n${user.email ? user.email + '\n' : ''}${installationId}${active ? '' : '\n\nThis does not cancel anything in Dodo.'}`)) return;
  try {
    const response = await fetch(`${API_URL}/api/users/${encodeURIComponent(installationId)}/subscription`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active }),
    });
    const data = await response.json();
    if (!response.ok || !data.success) {
      throw new Error(data.error || 'Request failed');
    }
    await loadUsers();
  } catch (error) {
    alert(`Could not update premium: ${error.message}`);
  }
}

async function addQuota(installationId) {
  const current = (allUsers.find((u) => u.installationId === installationId) || {}).extraQuota || 0;
  const input = prompt(`How many extra presentations to give this user? (use a negative number to remove)\nCurrent extra balance: ${current}\n\n${installationId}`, '10');
  if (input === null) return;
  const amount = Number(input);
  if (!Number.isInteger(amount) || amount === 0) {
    alert('Enter a non-zero whole number.');
    return;
  }
  try {
    const response = await fetch(`${API_URL}/api/users/${encodeURIComponent(installationId)}/quota`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount }),
    });
    const data = await response.json();
    if (!response.ok || !data.success) {
      throw new Error(data.error || 'Request failed');
    }
    await loadUsers();
  } catch (error) {
    alert(`Could not update quota: ${error.message}`);
  }
}

if (clearUserFilterBtn) {
  clearUserFilterBtn.addEventListener('click', () => {
    activeUserFilter = null;
    if (userFilterBanner) userFilterBanner.style.display = 'none';
    applyPresentationFilters();
  });
}

// Search functionality
searchInput.addEventListener('input', () => applyPresentationFilters());

// Feedback filter toggle
if (feedbackFilterCheckbox) {
  feedbackFilterCheckbox.addEventListener('change', () => applyPresentationFilters());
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
      applyPresentationFilters();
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

// Load installation statistics from API
async function loadInstallStats() {
  if (!installStatsContent) return;

  try {
    installStatsContent.textContent = 'Loading installation stats...';
    const response = await fetch(`${API_URL}/api/install-stats`);
    const data = await response.json();

    if (!data.success) {
      throw new Error(data.error || 'Failed to load installation stats');
    }

    renderInstallStats(data);
  } catch (error) {
    installStatsContent.textContent = 'Failed to load installation stats.';
  }
}

function renderInstallStats(stats) {
  if (!installStatsContent) return;

  const {
    weeks = [],
    months = [],
    totals6Months = { installed: 0, uninstalled: 0 },
    last4Weeks = { installed: 0, uninstalled: 0 },
    fourWeeksDays = 28,
    monthlyWindowMonths = 6,
  } = stats;

  const formatShortDate = (iso) => {
    const d = new Date(iso);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const weeklyHtml = weeks.length
    ? weeks.map((week) => {
        const label = `${week.label} (${formatShortDate(week.start)} - ${formatShortDate(week.end)})`;
        return `
          <details class="stats-section stats-week" open>
            <summary class="stats-week-summary">${label}</summary>
            <div class="stats-week-body">
              <ul class="stats-list">
                <li class="stats-list-item">
                  <div class="stats-list-label">Installed</div>
                  <div class="stats-list-value">${week.installed}</div>
                </li>
                <li class="stats-list-item">
                  <div class="stats-list-label">Uninstalled</div>
                  <div class="stats-list-value">${week.uninstalled}</div>
                </li>
              </ul>
            </div>
          </details>
        `;
      }).join('')
    : '<p class="stats-empty">No installation lifecycle events in the selected window.</p>';

  const summaryHtml = `
    <div class="install-summary-grid">
      <div class="install-summary-card">
        <div class="install-summary-title">Last ${fourWeeksDays} Days (4 weeks)</div>
        <div class="install-summary-row">Installed: <strong>${last4Weeks.installed}</strong></div>
        <div class="install-summary-row">Uninstalled: <strong>${last4Weeks.uninstalled}</strong></div>
      </div>
      <div class="install-summary-card">
        <div class="install-summary-title">Past ${monthlyWindowMonths} Months (total)</div>
        <div class="install-summary-row">Installed: <strong>${totals6Months.installed}</strong></div>
        <div class="install-summary-row">Uninstalled: <strong>${totals6Months.uninstalled}</strong></div>
      </div>
    </div>
  `;

  const monthsHtml = months.length
    ? `
      <div class="stats-section">
        <h3 class="stats-section-title">Monthly breakdown (past ${monthlyWindowMonths} months)</h3>
        <ul class="stats-list">
          ${months.map((month) => `
            <li class="stats-list-item">
              <div class="stats-list-label">${month.monthLabel}</div>
              <div class="stats-list-value">${month.installed} installed · ${month.uninstalled} uninstalled</div>
            </li>
          `).join('')}
        </ul>
      </div>
    `
    : '<p class="stats-empty">No monthly installation data yet.</p>';

  installStatsContent.innerHTML = weeklyHtml + summaryHtml + monthsHtml;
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
          <button class="btn-small btn-delete" onclick="deletePresentation('${p._id}')">
            🗑️ Delete
          </button>
        </div>
      </div>
      
      <div class="card-meta">
        ${p.installationId ? `
        <div class="meta-item meta-item-user">
          <span class="meta-label">User:</span>
          <button class="user-link-btn" onclick="setUserFilter('${escapeHtml(p.installationId)}')" title="Filter presentations by this user">
            👤 ${escapeHtml(p.installationId)}
          </button>
        </div>
        ` : ''}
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

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// ─── Tab navigation ──────────────────────────────────────────────────────────

const tabButtons = document.querySelectorAll('.tab-btn');
const tabPanels = document.querySelectorAll('.tab-panel');
let usersLoaded = false;
let presentationsLoaded = false;
let installStatsLoaded = false;

tabButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const target = btn.getAttribute('data-tab');

    tabButtons.forEach((b) => b.classList.toggle('active', b === btn));
    tabPanels.forEach((p) => {
      p.classList.toggle('active', p.id === `tab-${target}`);
    });

    if (target === 'users' && !usersLoaded) {
      loadUsers();
    }
    if (target === 'installs' && !installStatsLoaded) {
      loadInstallStats();
      installStatsLoaded = true;
    }
    if (target === 'presentations' && !presentationsLoaded) {
      loadPresentations();
      presentationsLoaded = true;
    }
  });
});

// ─── User actions tab ────────────────────────────────────────────────────────

let allUsers = [];
let filteredUsers = [];
let currentPage = 1;
const PAGE_SIZE = 50;

const usersList = document.getElementById('usersList');
const usersPagination = document.getElementById('usersPagination');
const usersLoadingState = document.getElementById('usersLoadingState');
const usersErrorState = document.getElementById('usersErrorState');
const usersEmptyState = document.getElementById('usersEmptyState');
const refreshUsersBtn = document.getElementById('refreshUsersBtn');
const userSearchInput = document.getElementById('userSearchInput');
const planFilter = document.getElementById('planFilter');
const statusFilter = document.getElementById('statusFilter');
const paywallFilter = document.getElementById('paywallFilter');
const resetUserFiltersBtn = document.getElementById('resetUserFilters');
const usersResultCount = document.getElementById('usersResultCount');
const userSortSelect = document.getElementById('userSortSelect');
const countryFilter = document.getElementById('countryFilter');

// Friendly labels and icons for each event type
const EVENT_META = {
  installed:         { icon: '🟢', label: 'Installed' },
  app_opened:        { icon: '📂', label: 'Opened side panel' },
  file_added:        { icon: '📎', label: 'Added file(s)' },
  file_removed:      { icon: '🗑️', label: 'Removed file' },
  template_dropdown_opened: { icon: '🎨', label: 'Opened design dropdown' },
  template_selected: { icon: '🖌️', label: 'Chose design' },
  language_changed:  { icon: '🌐', label: 'Changed language' },
  instructions_expanded: { icon: '📖', label: 'Expanded instructions' },
  generate_clicked:  { icon: '🖱️', label: 'Clicked Generate' },
  generate_started:  { icon: '⚙️', label: 'Started generation' },
  generate_success:  { icon: '✅', label: 'Generated presentation' },
  generate_failed:   { icon: '❌', label: 'Generation failed' },
  pptx_downloaded:   { icon: '💾', label: 'PPTX file downloaded' },
  open_downloads_page: { icon: '📥', label: 'Opened Downloads page' },
  feedback_positive: { icon: '👍', label: 'Positive feedback' },
  feedback_negative: { icon: '👎', label: 'Negative feedback' },
  report_submitted:  { icon: '📝', label: 'Submitted report' },
  review_clicked:    { icon: '⭐', label: 'Clicked rating' },
  limit_reached:     { icon: '🚫', label: 'Hit usage limit' },
  paywall_shown:     { icon: '🧱', label: 'Saw paywall' },
  paywall_upgrade_clicked: { icon: '💳', label: 'Clicked upgrade' },
  google_signin_completed: { icon: '🔐', label: 'Signed in with Google' },
  subscription_activated: { icon: '🌟', label: 'Subscription activated' },
  premium_granted_admin: { icon: '🎁', label: 'Premium granted (admin)' },
  premium_revoked_admin: { icon: '🚫', label: 'Premium revoked (admin)' },
  quota_granted_admin: { icon: '🎁', label: 'Quota changed (admin)' },
  uninstalled:       { icon: '🔴', label: 'Uninstalled' },
};

if (refreshUsersBtn) {
  refreshUsersBtn.addEventListener('click', () => loadUsers());
}

if (userSearchInput) {
  userSearchInput.addEventListener('input', () => applyUserFilters());
}

if (userSortSelect) {
  userSortSelect.addEventListener('change', () => applyUserFilters());
}

if (countryFilter) {
  countryFilter.addEventListener('change', () => applyUserFilters());
}

if (planFilter) {
  planFilter.addEventListener('change', () => applyUserFilters());
}

if (statusFilter) {
  statusFilter.addEventListener('change', () => applyUserFilters());
}

if (paywallFilter) {
  paywallFilter.addEventListener('change', () => applyUserFilters());
}

if (resetUserFiltersBtn) {
  resetUserFiltersBtn.addEventListener('click', () => {
    if (userSearchInput) userSearchInput.value = '';
    if (planFilter) planFilter.value = '';
    if (countryFilter) countryFilter.value = '';
    if (statusFilter) statusFilter.value = '';
    if (paywallFilter) paywallFilter.value = '';
    if (userSortSelect) userSortSelect.value = 'lastSeen';
    applyUserFilters();
  });
}

function populateCountryFilter(users) {
  if (!countryFilter) return;
  const countries = [...new Set(users.map(u => u.country).filter(Boolean))].sort();
  const selected = countryFilter.value;
  countryFilter.innerHTML = '<option value="">🌍 All countries</option>' +
    countries.map(c => {
      const flag = [...c.toUpperCase()].map(ch => String.fromCodePoint(0x1F1E6 - 65 + ch.charCodeAt(0))).join('');
      return `<option value="${c}">${flag} ${c}</option>`;
    }).join('');
  countryFilter.value = countries.includes(selected) ? selected : '';
}

function applyUserFilters() {
  const query = (userSearchInput?.value || '').toLowerCase();
  const onlyStatus = statusFilter?.value || '';
  const plan = planFilter?.value || '';
  const paywall = paywallFilter?.value || '';
  const sortBy = userSortSelect?.value || 'lastSeen';
  const country = (countryFilter?.value || '').toUpperCase();

  filteredUsers = allUsers.filter((u) => {
    if (query && !u.installationId.toLowerCase().includes(query) && !(u.email || '').toLowerCase().includes(query)) return false;
    if (onlyStatus === 'uninstalled' && !u.uninstalled) return false;
    if (onlyStatus === 'active' && u.uninstalled) return false;
    if (plan === 'premium' && u.subscriptionStatus !== 'active') return false;
    if (plan === 'free' && u.subscriptionStatus === 'active') return false;
    if (country && (u.country || '').toUpperCase() !== country) return false;
    if (paywall === 'seen' && !(u.events || []).some(event => event.event === 'paywall_shown')) return false;
    return true;
  });

  filteredUsers.sort((a, b) => {
    if (sortBy === 'presentations') return b.presentationCount - a.presentationCount;
    if (sortBy === 'totalEvents') return b.totalEvents - a.totalEvents;
    // lastSeen (default)
    return new Date(b.lastSeen) - new Date(a.lastSeen);
  });

  currentPage = 1;
  if (usersResultCount) {
    usersResultCount.textContent = `Showing ${filteredUsers.length} of ${allUsers.length} users`;
  }
  renderUsersPage();
}

function renderUsersPage() {
  const total = filteredUsers.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (currentPage > totalPages) currentPage = totalPages;

  const start = (currentPage - 1) * PAGE_SIZE;
  const pageUsers = filteredUsers.slice(start, start + PAGE_SIZE);

  renderUsers(pageUsers, total, totalPages);
}

async function loadUsers() {
  try {
    usersLoadingState.style.display = 'block';
    usersErrorState.style.display = 'none';
    usersEmptyState.style.display = 'none';
    usersList.innerHTML = '';

    const response = await fetch(`${API_URL}/api/user-events`);
    const data = await response.json();

    if (!data.success) {
      throw new Error(data.error || 'Failed to load user events');
    }

    usersLoaded = true;
    allUsers = (data.users || [])
      .map((user) => ({
        ...user,
        presentationCount: (user.events || []).filter(e => e.event === 'generate_success').length,
        events: [...(user.events || [])].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        ),
      }))
      .sort(
        (a, b) => new Date(b.lastSeen).getTime() - new Date(a.lastSeen).getTime()
      );

    usersLoadingState.style.display = 'none';

    if (allUsers.length === 0) {
      usersEmptyState.style.display = 'block';
    } else {
      // Populate summary stats
      const statsEl = document.getElementById('usersStats');
      if (statsEl) statsEl.style.display = '';
      const activeInstalls = allUsers.filter(u => !u.uninstalled).length;
      const usUsers = allUsers.filter(u => (u.country || '').toUpperCase() === 'US').length;
      const totalPresentations = allUsers.reduce((sum, u) => sum + (u.presentationCount || 0), 0);
      const el = (id) => document.getElementById(id);
      if (el('statsActiveInstalls')) el('statsActiveInstalls').textContent = activeInstalls;
      if (el('statsTotalUsers')) el('statsTotalUsers').textContent = allUsers.length;
      if (el('statsUsUsers')) el('statsUsUsers').textContent = usUsers;
      if (el('statsUserPresentations')) el('statsUserPresentations').textContent = totalPresentations;

      currentPage = 1;
      populateCountryFilter(allUsers);
      applyUserFilters();
    }
  } catch (error) {
    usersLoadingState.style.display = 'none';
    usersErrorState.style.display = 'block';
    usersErrorState.querySelector('.error-message').textContent = `Error: ${error.message}`;
  }
}

function renderMetaSummary(metadata) {
  if (!metadata || typeof metadata !== 'object') return '';
  const parts = Object.entries(metadata)
    .filter(([, v]) => v !== '' && v !== null && v !== undefined)
    .map(([k, v]) => `${escapeHtml(k)}: ${escapeHtml(String(v))}`);
  if (parts.length === 0) return '';
  return `<span class="event-meta">${parts.join(' · ')}</span>`;
}

const EVENTS_PREVIEW = 20; // events shown before "show all" toggle

function renderEventRows(list, startIndex = 0) {
  return list.map((e, i) => {
    const meta = EVENT_META[e.event] || { icon: '•', label: e.event };
    const step = startIndex + i + 1;
    return `
      <li class="event-row">
        <span class="event-step">${step}</span>
        <span class="event-icon">${meta.icon}</span>
        <span class="event-label">${escapeHtml(meta.label)}</span>
        ${renderMetaSummary(e.metadata)}
        <span class="event-time">${formatDate(e.createdAt)}</span>
      </li>`;
  }).join('');
}

function renderEventTimeline(events) {
  const all = events || [];
  const preview = all.slice(0, EVENTS_PREVIEW);
  const rest = all.slice(EVENTS_PREVIEW);

  const hiddenHtml = rest.length > 0
    ? `<li class="event-row-more" data-count="${rest.length}">
         <button class="show-more-btn">▼ Show ${rest.length} more step${rest.length !== 1 ? 's' : ''}</button>
         <ul class="event-timeline-hidden" style="display:none;"></ul>
       </li>`
    : '';

  return renderEventRows(preview, 0) + hiddenHtml;
}

function renderUsers(users, total = users.length, totalPages = 1) {
  if (users.length === 0) {
    usersList.innerHTML = '<p class="no-results">No users match your filters.</p>';
    if (usersPagination) usersPagination.style.display = 'none';
    return;
  }

  // Pagination bar
  if (usersPagination) {
    const showing = `Showing ${(currentPage - 1) * PAGE_SIZE + 1}–${Math.min(currentPage * PAGE_SIZE, total)} of ${total} user${total !== 1 ? 's' : ''}`;
    usersPagination.style.display = totalPages > 1 ? 'flex' : 'none';
    usersPagination.innerHTML = `
      <button class="page-btn" id="pagePrev" ${currentPage <= 1 ? 'disabled' : ''}>← Prev</button>
      <span class="page-info">Page ${currentPage} of ${totalPages} &nbsp;·&nbsp; ${showing}</span>
      <button class="page-btn" id="pageNext" ${currentPage >= totalPages ? 'disabled' : ''}>Next →</button>
    `;
    document.getElementById('pagePrev')?.addEventListener('click', () => {
      if (currentPage > 1) { currentPage--; renderUsersPage(); }
    });
    document.getElementById('pageNext')?.addEventListener('click', () => {
      if (currentPage < totalPages) { currentPage++; renderUsersPage(); }
    });
  }

  usersList.innerHTML = users
    .map((u) => {
      const shortId = escapeHtml(u.installationId);
      const presentationCount = u.presentationCount ?? (u.events || []).filter(e => e.event === 'generate_success').length;
      const countryCode = u.country ? escapeHtml(u.country.toUpperCase()) : null;
      // Convert ISO country code to flag emoji (each letter → regional indicator symbol)
      const flagEmoji = countryCode
        ? [...countryCode].map(c => String.fromCodePoint(0x1F1E6 - 65 + c.charCodeAt(0))).join('')
        : null;
      return `
        <div class="user-card ${u.uninstalled ? 'user-uninstalled' : ''}" data-installation-id="${shortId}">
          <div class="user-header">
            <div class="user-id" title="${shortId}">👤 ${shortId}${u.email ? ` · ✉️ ${escapeHtml(u.email)}` : ''}</div>
            <div class="user-badges">
              ${u.uninstalled ? '<span class="badge badge-uninstalled">Uninstalled</span>' : '<span class="badge badge-active">Active</span>'}
              ${flagEmoji ? `<span class="badge badge-country" title="${countryCode}">${flagEmoji} ${countryCode}</span>` : ''}
              ${u.subscriptionStatus === 'active' ? '<span class="badge badge-pro" title="Active subscription">✨ Pro</span>' : ''}
              ${u.extraQuota > 0 ? `<span class="badge badge-pro" title="Extra presentations granted (carry over between months)">🎁 +${u.extraQuota} extra</span>` : ''}
              <button class="badge badge-premium-toggle" onclick="addQuota('${shortId}')" title="Add extra presentations">🎁 Add quota</button>
              <span class="badge badge-count">${u.totalEvents} event${u.totalEvents !== 1 ? 's' : ''}</span>
              ${presentationCount > 0 ? `<button class="badge badge-presentations" onclick="setUserFilter('${shortId}')" title="View presentations by this user">📑 ${presentationCount} presentation${presentationCount !== 1 ? 's' : ''}</button>` : '<span class="badge badge-no-presentations">📑 0 presentations</span>'}
              ${u.subscriptionStatus === 'active'
                ? `<button class="badge badge-premium-toggle" onclick="setPremium('${shortId}', false)" title="Revoke premium">➖ Revoke premium</button>`
                : `<button class="badge badge-premium-toggle" onclick="setPremium('${shortId}', true)" title="Grant premium">➕ Grant premium</button>`}
            </div>
          </div>
          <div class="user-sub">
            Recent activity: ${formatDate(u.lastSeen)} → ${formatDate(u.firstSeen)} · ${u.totalEvents} step${u.totalEvents !== 1 ? 's' : ''}
          </div>
          <ul class="event-timeline">${renderEventTimeline(u.events)}</ul>
        </div>`;
    })
    .join('');

  // Wire "show more" toggles
  usersList.querySelectorAll('.show-more-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const li = btn.closest('.event-row-more');
      const hidden = li.querySelector('.event-timeline-hidden');
      const isOpen = hidden.style.display !== 'none';
      const card = btn.closest('.user-card');
      const installationId = card?.dataset.installationId || '';

      if (!isOpen && hidden.childElementCount === 0) {
        const user = allUsers.find((entry) => entry.installationId === installationId);
        const rest = (user?.events || []).slice(EVENTS_PREVIEW);
        hidden.innerHTML = renderEventRows(rest, EVENTS_PREVIEW);
      }

      hidden.style.display = isOpen ? 'none' : 'block';
      const count = li.dataset.count;
      btn.textContent = isOpen
        ? `▼ Show ${count} more step${count !== '1' ? 's' : ''}`
        : `▲ Hide ${count} step${count !== '1' ? 's' : ''}`;
    });
  });
}

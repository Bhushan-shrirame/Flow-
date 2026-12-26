const ICONS = ['💧', '🏃', '📖', '🧘', '🥗', '💤', '💻', '🎸', '🧹', '💊', '✍️', '✨'];
const COLORS = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'];
const LEVEL_TITLES = ['Seedling', 'Starter', 'Builder', 'Consistent', 'Focused', 'Disciplined', 'Flow Master', 'Legend'];
const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100];

const state = {
  initialized: false,
  authenticated: false,
  username: null,
  habits: [],
  notes: {},
  goals: [],
  tasks: [],
  rewards: [],
  redemptions: [],
  profile: { xp: 0, coins: 0, claimedChallenges: [] },
  activeTab: 'today',
  selectedDate: toLocalDateStr(new Date()),
  selectedCategory: 'All',
  selectedIcon: ICONS[0],
  selectedColor: COLORS[0],
  editingHabitId: null,
  editingGoalId: null,
  pendingDeleteId: null,
  theme: localStorage.getItem('flow_theme') || 'auto',
};

const els = {
  loadingView: document.getElementById('loading-view'),
  authView: document.getElementById('auth-view'),
  mainView: document.getElementById('main-view'),
  authTitle: document.getElementById('auth-title'),
  authSubtitle: document.getElementById('auth-subtitle'),
  authForm: document.getElementById('auth-form'),
  authUsername: document.getElementById('auth-username'),
  authPassword: document.getElementById('auth-password'),
  authError: document.getElementById('auth-error'),
  authSubmit: document.getElementById('auth-submit'),
  xpPill: document.getElementById('xp-pill'),
  topbarLevel: document.getElementById('topbar-level'),
  topbarCoins: document.getElementById('topbar-coins'),
  tabToday: document.getElementById('tab-today'),
  tabGoals: document.getElementById('tab-goals'),
  tabQuests: document.getElementById('tab-quests'),
  tabCoach: document.getElementById('tab-coach'),
  tabInsights: document.getElementById('tab-insights'),
  todayPanel: document.getElementById('today-panel'),
  goalsPanel: document.getElementById('goals-panel'),
  questsPanel: document.getElementById('quests-panel'),
  coachPanel: document.getElementById('coach-panel'),
  insightsPanel: document.getElementById('insights-panel'),
  aiTodayBanner: document.getElementById('ai-today-banner'),
  coachMotivationText: document.getElementById('coach-motivation-text'),
  coachWeeklySummary: document.getElementById('coach-weekly-summary'),
  coachWeeklyStats: document.getElementById('coach-weekly-stats'),
  coachPredictionsList: document.getElementById('coach-predictions-list'),
  coachGoalSuggestions: document.getElementById('coach-goal-suggestions'),
  coachSmartRecs: document.getElementById('coach-smart-recs'),
  coachPersonalizedGoals: document.getElementById('coach-personalized-goals'),
  coachConsistencyList: document.getElementById('coach-consistency-list'),
  coachScheduleList: document.getElementById('coach-schedule-list'),
  coachAdaptiveList: document.getElementById('coach-adaptive-list'),
  aiModeBadge: document.getElementById('ai-mode-badge'),
  refreshAiBtn: document.getElementById('refresh-ai-btn'),
  coachAnalysisStatus: document.getElementById('coach-analysis-status'),
  aiConfigStatus: document.getElementById('ai-config-status'),
  aiConfigForm: document.getElementById('ai-config-form'),
  aiKeyInput: document.getElementById('ai-key-input'),
  aiModelSelect: document.getElementById('ai-model-select'),
  goalRemindersBanner: document.getElementById('goal-reminders-banner'),
  kpiTotalHabits: document.getElementById('kpi-total-habits'),
  kpiCompletionRate: document.getElementById('kpi-completion-rate'),
  kpiTotalCheckins: document.getElementById('kpi-total-checkins'),
  kpiBestStreak: document.getElementById('kpi-best-streak'),
  kpiPerfectDays: document.getElementById('kpi-perfect-days'),
  kpiActiveStreaks: document.getElementById('kpi-active-streaks'),
  overallHeatmap: document.getElementById('overall-heatmap'),
  overallHeatmapDetail: document.getElementById('overall-heatmap-detail'),
  weekdayChart: document.getElementById('weekday-chart'),
  personalBestsGrid: document.getElementById('personal-bests-grid'),
  consistencyLeaderboard: document.getElementById('consistency-leaderboard'),
  insightsHabitList: document.getElementById('insights-habit-list'),
  avatarBtn: document.getElementById('avatar-btn'),
  avatarInitial: document.getElementById('avatar-initial'),
  avatarMenu: document.getElementById('avatar-menu'),
  avatarMenuUsername: document.getElementById('avatar-menu-username'),
  logoutBtn: document.getElementById('logout-btn'),
  openSettingsBtn: document.getElementById('open-settings-btn'),
  iosInstallBanner: document.getElementById('ios-install-banner'),
  dismissInstallBtn: document.getElementById('dismiss-install-btn'),
  weekStrip: document.getElementById('week-strip'),
  selectedDateLabel: document.getElementById('selected-date-label'),
  progressSubtitle: document.getElementById('progress-subtitle'),
  progressPercent: document.getElementById('progress-percent'),
  progressBar: document.getElementById('progress-bar'),
  progressFill: document.getElementById('progress-fill'),
  categoryFilters: document.getElementById('category-filters'),
  completeAllBtn: document.getElementById('complete-all-btn'),
  habitList: document.getElementById('habit-list'),
  emptyState: document.getElementById('empty-state'),
  addHabitBtn: document.getElementById('add-habit-btn'),
  emptyAddBtn: document.getElementById('empty-add-btn'),
  taskForm: document.getElementById('task-form'),
  taskTitleInput: document.getElementById('task-title-input'),
  taskPrioritySelect: document.getElementById('task-priority-select'),
  dailyTasksList: document.getElementById('daily-tasks-list'),
  tasksSummary: document.getElementById('tasks-summary'),
  dailyNoteInput: document.getElementById('daily-note-input'),
  saveNoteBtn: document.getElementById('save-note-btn'),
  noteStatus: document.getElementById('note-status'),
  addGoalBtn: document.getElementById('add-goal-btn'),
  emptyAddGoalBtn: document.getElementById('empty-add-goal-btn'),
  goalsList: document.getElementById('goals-list'),
  goalsEmpty: document.getElementById('goals-empty'),
  goalHistorySection: document.getElementById('goal-history-section'),
  goalHistoryList: document.getElementById('goal-history-list'),
  goalDialog: document.getElementById('goal-dialog'),
  goalDialogTitle: document.getElementById('goal-dialog-title'),
  goalForm: document.getElementById('goal-form'),
  goalTitleInput: document.getElementById('goal-title-input'),
  goalDescInput: document.getElementById('goal-desc-input'),
  goalCategorySelect: document.getElementById('goal-category-select'),
  goalDateInput: document.getElementById('goal-date-input'),
  goalPeriodSelect: document.getElementById('goal-period-select'),
  goalCountInput: document.getElementById('goal-count-input'),
  goalHabitsCheckboxes: document.getElementById('goal-habits-checkboxes'),
  goalError: document.getElementById('goal-error'),
  questLevelBadge: document.getElementById('quest-level-badge'),
  questLevelTitle: document.getElementById('quest-level-title'),
  questCoins: document.getElementById('quest-coins'),
  questXpFill: document.getElementById('quest-xp-fill'),
  questXpSubtitle: document.getElementById('quest-xp-subtitle'),
  dailyChallengesList: document.getElementById('daily-challenges-list'),
  weeklyChallengesList: document.getElementById('weekly-challenges-list'),
  streakMilestonesGrid: document.getElementById('streak-milestones-grid'),
  badgesGrid: document.getElementById('badges-grid'),
  rewardForm: document.getElementById('reward-form'),
  rewardTitleInput: document.getElementById('reward-title-input'),
  rewardCostInput: document.getElementById('reward-cost-input'),
  rewardsList: document.getElementById('rewards-list'),
  redemptionsHistory: document.getElementById('redemptions-history'),
  addHabitDialog: document.getElementById('add-habit-dialog'),
  addHabitTitle: document.getElementById('add-habit-title'),
  addHabitForm: document.getElementById('add-habit-form'),
  habitNameInput: document.getElementById('habit-name-input'),
  habitCategorySelect: document.getElementById('habit-category-select'),
  habitSubmitBtn: document.getElementById('habit-submit-btn'),
  iconPicker: document.getElementById('icon-picker'),
  colorPicker: document.getElementById('color-picker'),
  addHabitError: document.getElementById('add-habit-error'),
  deleteHabitDialog: document.getElementById('delete-habit-dialog'),
  deleteHabitDesc: document.getElementById('delete-habit-desc'),
  confirmDeleteBtn: document.getElementById('confirm-delete-btn'),
  settingsDialog: document.getElementById('settings-dialog'),
  archivedList: document.getElementById('archived-list'),
  exportBtn: document.getElementById('export-btn'),
  importInput: document.getElementById('import-input'),
  backupMsg: document.getElementById('backup-msg'),
  passwordForm: document.getElementById('password-form'),
  currentPasswordInput: document.getElementById('current-password-input'),
  newPasswordInput: document.getElementById('new-password-input'),
  passwordMsg: document.getElementById('password-msg'),
  celebrationLayer: document.getElementById('celebration-layer'),
  toast: document.getElementById('toast'),
};

let toastTimer = null;
function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.add('hidden'), 2500);
}

function showFloatingXp(anchorEl, amount) {
  if (!anchorEl || amount <= 0) return;
  const rect = anchorEl.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = 'xp-float';
  el.textContent = `+${amount} XP`;
  el.style.left = `${rect.left + rect.width / 2}px`;
  el.style.top = `${rect.top}px`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 950);
}

function triggerCelebration(message) {
  if (message) showToast(message);
  const colors = ['#6366f1', '#22c55e', '#f59e0b', '#ec4899', '#0ea5e9'];
  for (let i = 0; i < 28; i++) {
    const piece = document.createElement('div');
    piece.className = 'confetti-piece';
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = colors[i % colors.length];
    piece.style.animationDelay = `${Math.random() * 0.35}s`;
    els.celebrationLayer.appendChild(piece);
    setTimeout(() => piece.remove(), 2200);
  }
}

function getLevelInfo(xp = 0) {
  const level = Math.floor(xp / 100) + 1;
  const levelXp = xp % 100;
  const title = LEVEL_TITLES[Math.min(LEVEL_TITLES.length - 1, level - 1)];
  return { level, levelXp, nextXp: 100, title };
}

function renderTopbarStats() {
  const { level } = getLevelInfo(state.profile.xp || 0);
  els.topbarLevel.textContent = `Lv ${level}`;
  els.topbarCoins.textContent = `${state.profile.coins || 0} 🪙`;
  const uname = state.username || 'User';
  els.avatarInitial.textContent = uname.charAt(0).toUpperCase();
  els.avatarMenuUsername.textContent = uname;
}

function setAvatarMenuOpen(open) {
  els.avatarMenu.classList.toggle('hidden', !open);
  els.avatarBtn.setAttribute('aria-expanded', String(open));
}

function applyTheme(theme) {
  state.theme = theme;
  localStorage.setItem('flow_theme', theme);
  if (theme === 'auto') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', theme);
  document.querySelectorAll('.theme-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.theme === theme);
  });
}

function toLocalDateStr(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDays(dateStr, delta) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return toLocalDateStr(new Date(y, m - 1, d + delta));
}

function daysBetween(fromStr, toStr) {
  const [y1, m1, d1] = fromStr.split('-').map(Number);
  const [y2, m2, d2] = toStr.split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / 86400000);
}

function formatDateHeading(dateStr) {
  const today = toLocalDateStr(new Date());
  if (dateStr === today) return 'Today';
  if (dateStr === addDays(today, -1)) return 'Yesterday';
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

function computeStreaks(completedDates) {
  if (!Array.isArray(completedDates) || completedDates.length === 0) return { current: 0, best: 0 };
  const uniqueSorted = [...new Set(completedDates)].sort();
  const set = new Set(uniqueSorted);
  const today = toLocalDateStr(new Date());
  let current = 0;
  let cursor = set.has(today) ? today : addDays(today, -1);
  if (set.has(cursor)) {
    while (set.has(cursor)) {
      current += 1;
      cursor = addDays(cursor, -1);
    }
  }
  let best = 0;
  let run = 0;
  let prev = null;
  for (const d of uniqueSorted) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    if (run > best) best = run;
    prev = d;
  }
  return { current, best };
}

function getGithubCalendarGrid(weeks = 53) {
  const today = new Date();
  const todayStr = toLocalDateStr(today);
  const currentSunday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay());
  const startSunday = new Date(currentSunday.getFullYear(), currentSunday.getMonth(), currentSunday.getDate() - (weeks - 1) * 7);
  const columns = [];
  const cursor = new Date(startSunday);
  for (let w = 0; w < weeks; w++) {
    const col = [];
    for (let d = 0; d < 7; d++) {
      const dateStr = toLocalDateStr(cursor);
      col.push({
        dateStr,
        month: cursor.getMonth(),
        monthShort: cursor.toLocaleDateString(undefined, { month: 'short' }),
        isFuture: dateStr > todayStr,
        isToday: dateStr === todayStr,
      });
      cursor.setDate(cursor.getDate() + 1);
    }
    columns.push(col);
  }
  return { columns, todayStr };
}

function formatReadableDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

function buildGithubHeatmap({ weeks, compact = false, getCellInfo, onCellClick }) {
  const wrap = document.createElement('div');
  wrap.className = `gh-heatmap-wrap${compact ? ' gh-mini-wrap' : ''}`;
  const weekdays = document.createElement('div');
  weekdays.className = 'gh-weekdays';
  weekdays.setAttribute('aria-hidden', 'true');
  for (const label of ['', 'Mon', '', 'Wed', '', 'Fri', '']) {
    const span = document.createElement('span');
    span.textContent = label;
    weekdays.appendChild(span);
  }
  const scroll = document.createElement('div');
  scroll.className = 'gh-scroll';
  const { columns } = getGithubCalendarGrid(weeks);

  const monthsRow = document.createElement('div');
  monthsRow.className = 'gh-months';
  monthsRow.setAttribute('aria-hidden', 'true');
  let prevMonth = -1;
  let lastLabelCol = -3;
  for (let w = 0; w < columns.length; w++) {
    const span = document.createElement('span');
    const firstValid = columns[w].find((c) => !c.isFuture) || columns[w][0];
    if (firstValid && firstValid.month !== prevMonth) {
      const hasRoomFromPrev = w - lastLabelCol >= 3;
      const hasRoomAtEnd = w < columns.length - 1;
      const nextColMonth = columns[w + 1]?.[0]?.month;
      const next2ColMonth = columns[w + 2]?.[0]?.month;
      const isShortLeadingMonth = w === 0 && (nextColMonth !== firstValid.month || next2ColMonth !== firstValid.month);
      if (hasRoomFromPrev && hasRoomAtEnd && !isShortLeadingMonth) {
        span.className = 'gh-month-label';
        span.textContent = firstValid.monthShort;
        lastLabelCol = w;
      }
      prevMonth = firstValid.month;
    }
    monthsRow.appendChild(span);
  }

  const grid = document.createElement('div');
  grid.className = 'gh-grid';
  for (const col of columns) {
    for (const day of col) {
      const cell = document.createElement('button');
      cell.type = 'button';
      if (day.isFuture) {
        cell.className = 'gh-cell gh-empty';
        cell.disabled = true;
        cell.tabIndex = -1;
      } else {
        const info = getCellInfo(day.dateStr);
        cell.className = `gh-cell ${info.className || ''}${day.isToday ? ' today-outline' : ''}`;
        cell.title = info.label;
        cell.setAttribute('aria-label', info.label);
        if (onCellClick) cell.addEventListener('click', () => onCellClick(day.dateStr, info));
      }
      grid.appendChild(cell);
    }
  }
  scroll.append(monthsRow, grid);
  wrap.append(weekdays, scroll);
  requestAnimationFrame(() => { scroll.scrollLeft = scroll.scrollWidth; });
  return wrap;
}

async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    credentials: 'same-origin',
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

function renderAuthView() {
  els.loadingView.classList.add('hidden');
  els.mainView.classList.add('hidden');
  els.authView.classList.remove('hidden');
  els.authError.classList.add('hidden');
  if (!state.initialized) {
    els.authTitle.textContent = 'Create Your Flow Account';
    els.authSubtitle.textContent = 'Single-user setup: choose a username and password.';
    els.authPassword.autocomplete = 'new-password';
    els.authSubmit.textContent = 'Create Account';
  } else {
    els.authTitle.textContent = 'Sign in to Flow';
    els.authSubtitle.textContent = 'Track your daily habits across web and iPhone.';
    els.authPassword.autocomplete = 'current-password';
    els.authSubmit.textContent = 'Sign In';
  }
}

function switchTab(tab) {
  state.activeTab = tab;
  const tabs = { today: els.tabToday, goals: els.tabGoals, quests: els.tabQuests, coach: els.tabCoach, insights: els.tabInsights };
  const panels = { today: els.todayPanel, goals: els.goalsPanel, quests: els.questsPanel, coach: els.coachPanel, insights: els.insightsPanel };
  for (const key of Object.keys(tabs)) {
    const active = key === tab;
    tabs[key].classList.toggle('active', active);
    tabs[key].setAttribute('aria-selected', String(active));
    panels[key].classList.toggle('hidden', !active);
  }
  if (tab === 'goals') renderGoalsView();
  if (tab === 'quests') renderQuestsView();
  if (tab === 'coach') renderCoachView();
  if (tab === 'insights') renderInsightsView();
}

function renderGoalReminders() {
  const todayStr = toLocalDateStr(new Date());
  const due = state.goals.filter((g) => g.status === 'active' && g.targetDate && daysBetween(todayStr, g.targetDate) <= 7);
  if (due.length === 0) {
    els.goalRemindersBanner.classList.add('hidden');
    return;
  }
  els.goalRemindersBanner.classList.remove('hidden');
  els.goalRemindersBanner.innerHTML = due
    .map((g) => {
      const diff = daysBetween(todayStr, g.targetDate);
      const when = diff < 0 ? `Overdue by ${Math.abs(diff)}d` : diff === 0 ? 'Due today!' : `Due in ${diff}d`;
      return `<div>⏰ <strong>${g.title}</strong> — ${when}</div>`;
    })
    .join('');
}

function renderWeekStrip() {
  const today = toLocalDateStr(new Date());
  els.weekStrip.innerHTML = '';
  for (let offset = -6; offset <= 0; offset++) {
    const dateStr = addDays(today, offset);
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `day-btn${dateStr === state.selectedDate ? ' active' : ''}`;
    btn.innerHTML = `<span class="day-name">${dt.toLocaleDateString(undefined, { weekday: 'short' })}</span><span class="day-num">${d}</span>`;
    btn.addEventListener('click', () => {
      state.selectedDate = dateStr;
      renderMainView();
    });
    els.weekStrip.appendChild(btn);
  }
}

function renderCategoryFilters(activeHabits) {
  const categories = ['All', ...new Set(activeHabits.map((h) => h.category || 'General'))];
  if (categories.length <= 2) {
    els.categoryFilters.classList.add('hidden');
    state.selectedCategory = 'All';
    return;
  }
  if (!categories.includes(state.selectedCategory)) state.selectedCategory = 'All';
  els.categoryFilters.classList.remove('hidden');
  els.categoryFilters.innerHTML = '';
  for (const cat of categories) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `chip${cat === state.selectedCategory ? ' active' : ''}`;
    btn.textContent = cat;
    btn.addEventListener('click', () => {
      state.selectedCategory = cat;
      renderMainView();
    });
    els.categoryFilters.appendChild(btn);
  }
}

function renderHabitMiniHeatmap(habit) {
  const completedSet = new Set(habit.completedDates || []);
  return buildGithubHeatmap({
    weeks: 45,
    compact: true,
    getCellInfo: (dateStr) => {
      const done = completedSet.has(dateStr);
      return {
        className: done ? 'done' : 'gh-level-0',
        label: `${habit.name}: ${done ? 'Completed' : 'No check-in'} on ${formatReadableDate(dateStr)}`,
      };
    },
    onCellClick: (dateStr) => toggleHabitForDate(habit.id, dateStr),
  });
}

function renderDailyTasks() {
  const dayTasks = state.tasks.filter((t) => t.date === state.selectedDate);
  const doneCount = dayTasks.filter((t) => t.done).length;
  els.tasksSummary.textContent = `${doneCount}/${dayTasks.length} done`;
  els.dailyTasksList.innerHTML = '';
  if (dayTasks.length === 0) {
    const li = document.createElement('li');
    li.className = 'muted';
    li.textContent = 'No tasks for this day.';
    els.dailyTasksList.appendChild(li);
    return;
  }
  for (const task of dayTasks) {
    const li = document.createElement('li');
    li.className = `task-item${task.done ? ' done' : ''}`;
    const chk = document.createElement('button');
    chk.type = 'button';
    chk.className = 'task-check';
    chk.textContent = '✓';
    chk.setAttribute('aria-label', `Toggle ${task.title}`);
    chk.addEventListener('click', () => toggleTask(task.id, chk));

    const title = document.createElement('span');
    title.className = 'task-title';
    title.textContent = task.title;

    const prio = document.createElement('span');
    prio.className = `prio-badge prio-${task.priority || 'medium'}`;
    prio.textContent = task.priority || 'medium';

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'habit-action-btn danger';
    del.textContent = '✕';
    del.setAttribute('aria-label', `Delete ${task.title}`);
    del.addEventListener('click', () => deleteTask(task.id));

    li.append(chk, title, prio, del);
    els.dailyTasksList.appendChild(li);
  }
}

function renderMainView() {
  els.loadingView.classList.add('hidden');
  els.authView.classList.add('hidden');
  els.mainView.classList.remove('hidden');

  renderTopbarStats();
  renderGoalReminders();
  renderWeekStrip();

  const activeHabits = state.habits.filter((h) => !h.archived);
  renderCategoryFilters(activeHabits);

  const visibleHabits = state.selectedCategory === 'All'
    ? activeHabits
    : activeHabits.filter((h) => (h.category || 'General') === state.selectedCategory);

  const total = activeHabits.length;
  const completedCount = activeHabits.filter((h) => Array.isArray(h.completedDates) && h.completedDates.includes(state.selectedDate)).length;
  const pct = total === 0 ? 0 : Math.round((completedCount / total) * 100);

  els.selectedDateLabel.textContent = formatDateHeading(state.selectedDate);
  els.progressSubtitle.textContent = `${completedCount} of ${total} completed`;
  els.progressPercent.textContent = `${pct}%`;
  els.progressBar.setAttribute('aria-valuenow', String(pct));
  els.progressFill.style.width = `${pct}%`;
  els.completeAllBtn.classList.toggle('hidden', total - completedCount <= 0);

  els.dailyNoteInput.value = state.notes[state.selectedDate] || '';
  els.noteStatus.textContent = '';

  els.habitList.innerHTML = '';
  els.emptyState.classList.toggle('hidden', visibleHabits.length > 0);

  for (let i = 0; i < visibleHabits.length; i++) {
    const habit = visibleHabits[i];
    const isDone = Array.isArray(habit.completedDates) && habit.completedDates.includes(state.selectedDate);
    const { current, best } = computeStreaks(habit.completedDates);

    const li = document.createElement('li');
    li.className = `habit-item${isDone ? ' completed' : ''}`;
    li.style.setProperty('--habit-color', habit.color || '#4f46e5');

    const mainRow = document.createElement('div');
    mainRow.className = 'habit-main-row';

    const checkBtn = document.createElement('button');
    checkBtn.type = 'button';
    checkBtn.className = 'habit-check';
    checkBtn.setAttribute('aria-pressed', String(isDone));
    checkBtn.setAttribute('aria-label', `${isDone ? 'Uncheck' : 'Complete'} ${habit.name}`);
    checkBtn.textContent = '✓';
    checkBtn.addEventListener('click', () => toggleHabitForDate(habit.id, state.selectedDate, checkBtn, li));

    const info = document.createElement('div');
    info.className = 'habit-info';

    const titleRow = document.createElement('div');
    titleRow.className = 'habit-title-row';
    titleRow.innerHTML = `<span class="habit-icon">${habit.icon || '✨'}</span>`;
    const nameSpan = document.createElement('span');
    nameSpan.className = 'habit-name';
    nameSpan.textContent = habit.name;
    const catTag = document.createElement('span');
    catTag.className = 'category-tag';
    catTag.textContent = habit.category || 'General';
    titleRow.append(nameSpan, catTag);

    const streakRow = document.createElement('div');
    streakRow.className = 'streak-row';
    const curBadge = document.createElement('span');
    curBadge.className = `streak-badge${current > 0 ? ' active-streak' : ''}`;
    curBadge.textContent = current > 0 ? `🔥 ${current}d streak` : '0d streak';
    const bestBadge = document.createElement('span');
    bestBadge.className = 'streak-badge';
    bestBadge.textContent = `🏆 Best ${best}d`;
    streakRow.append(curBadge, bestBadge);
    info.append(titleRow, streakRow);

    const actions = document.createElement('div');
    actions.className = 'habit-actions';
    if (state.selectedCategory === 'All' && visibleHabits.length > 1) {
      if (i > 0) {
        const upBtn = document.createElement('button');
        upBtn.type = 'button';
        upBtn.className = 'habit-action-btn';
        upBtn.textContent = '↑';
        upBtn.addEventListener('click', () => moveHabit(habit.id, -1));
        actions.appendChild(upBtn);
      }
      if (i < visibleHabits.length - 1) {
        const downBtn = document.createElement('button');
        downBtn.type = 'button';
        downBtn.className = 'habit-action-btn';
        downBtn.textContent = '↓';
        downBtn.addEventListener('click', () => moveHabit(habit.id, 1));
        actions.appendChild(downBtn);
      }
    }

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'habit-action-btn';
    editBtn.textContent = '✎';
    editBtn.addEventListener('click', () => openEditDialog(habit));

    const archiveBtn = document.createElement('button');
    archiveBtn.type = 'button';
    archiveBtn.className = 'habit-action-btn';
    archiveBtn.textContent = '📦';
    archiveBtn.addEventListener('click', () => setHabitArchived(habit.id, true));

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'habit-action-btn danger';
    delBtn.textContent = '🗑';
    delBtn.addEventListener('click', () => openDeleteDialog(habit));

    actions.append(editBtn, archiveBtn, delBtn);
    mainRow.append(checkBtn, info, actions);
    li.append(mainRow, renderHabitMiniHeatmap(habit));
    els.habitList.appendChild(li);
  }

  renderDailyTasks();
  if (state.activeTab === 'goals') renderGoalsView();
  if (state.activeTab === 'quests') renderQuestsView();
  if (state.activeTab === 'insights') renderInsightsView();
}

function getGoalProgress(goal) {
  const milestones = Array.isArray(goal.milestones) ? goal.milestones : [];
  const mTotal = milestones.length;
  const mDone = milestones.filter((m) => m.done).length;

  let periodDone = 0;
  if (goal.targetPeriod !== 'none' && goal.targetCount > 0 && Array.isArray(goal.linkedHabitIds)) {
    const today = new Date();
    const todayStr = toLocalDateStr(today);
    const startStr = goal.targetPeriod === 'weekly'
      ? toLocalDateStr(new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay()))
      : `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`;
    for (const hid of goal.linkedHabitIds) {
      const h = state.habits.find((item) => item.id === hid);
      if (h && Array.isArray(h.completedDates)) {
        periodDone += h.completedDates.filter((d) => d >= startStr && d <= todayStr).length;
      }
    }
  }

  let pct = 0;
  if (goal.status === 'completed') {
    pct = 100;
  } else if (mTotal > 0 && goal.targetPeriod !== 'none' && goal.targetCount > 0) {
    pct = Math.round(((mDone / mTotal) * 0.6 + Math.min(1, periodDone / goal.targetCount) * 0.4) * 100);
  } else if (mTotal > 0) {
    pct = Math.round((mDone / mTotal) * 100);
  } else if (goal.targetPeriod !== 'none' && goal.targetCount > 0) {
    pct = Math.min(100, Math.round((periodDone / goal.targetCount) * 100));
  }

  return { pct, mDone, mTotal, periodDone };
}

function renderGoalsView() {
  const activeGoals = state.goals.filter((g) => g.status === 'active');
  const historyGoals = state.goals.filter((g) => g.status !== 'active');
  const todayStr = toLocalDateStr(new Date());

  els.goalsList.innerHTML = '';
  els.goalsEmpty.classList.toggle('hidden', activeGoals.length > 0);

  for (const goal of activeGoals) {
    const { pct, mDone, mTotal, periodDone } = getGoalProgress(goal);
    const card = document.createElement('article');
    card.className = 'goal-card';

    const header = document.createElement('div');
    header.className = 'goal-header';
    const left = document.createElement('div');
    const title = document.createElement('h3');
    title.className = 'goal-title';
    title.textContent = goal.title;
    left.appendChild(title);
    if (goal.description) {
      const desc = document.createElement('p');
      desc.className = 'muted';
      desc.textContent = goal.description;
      left.appendChild(desc);
    }

    const actions = document.createElement('div');
    actions.className = 'habit-actions';
    const doneBtn = document.createElement('button');
    doneBtn.type = 'button';
    doneBtn.className = 'btn btn-primary btn-sm';
    doneBtn.textContent = '✓ Complete';
    doneBtn.addEventListener('click', () => updateGoalStatus(goal.id, 'completed'));
    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'habit-action-btn';
    editBtn.textContent = '✎';
    editBtn.addEventListener('click', () => openGoalDialog(goal));
    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'habit-action-btn danger';
    delBtn.textContent = '🗑';
    delBtn.addEventListener('click', () => deleteGoal(goal.id));
    actions.append(doneBtn, editBtn, delBtn);
    header.append(left, actions);

    const metaRow = document.createElement('div');
    metaRow.className = 'goal-meta-row';
    const cat = document.createElement('span');
    cat.className = 'category-tag';
    cat.textContent = goal.category || 'General';
    metaRow.appendChild(cat);

    if (goal.targetDate) {
      const diff = daysBetween(todayStr, goal.targetDate);
      const badge = document.createElement('span');
      badge.className = `deadline-badge${diff < 0 ? ' overdue' : diff <= 7 ? ' soon' : ''}`;
      badge.textContent = diff < 0 ? `Overdue ${Math.abs(diff)}d` : diff === 0 ? 'Due today' : `${diff}d left (${goal.targetDate})`;
      metaRow.appendChild(badge);
    }

    if (goal.targetPeriod !== 'none' && goal.targetCount > 0) {
      const targetBadge = document.createElement('span');
      targetBadge.className = 'streak-badge active-streak';
      targetBadge.textContent = `${goal.targetPeriod === 'weekly' ? 'Weekly' : 'Monthly'}: ${periodDone}/${goal.targetCount}`;
      metaRow.appendChild(targetBadge);
    }

    for (const hid of goal.linkedHabitIds || []) {
      const h = state.habits.find((item) => item.id === hid);
      if (h) {
        const chip = document.createElement('span');
        chip.className = 'streak-badge';
        chip.textContent = `${h.icon || '✨'} ${h.name}`;
        metaRow.appendChild(chip);
      }
    }

    const progWrap = document.createElement('div');
    progWrap.innerHTML = `
      <div class="progress-header" style="margin-bottom:6px">
        <span class="muted">Completion (${mDone}/${mTotal} milestones)</span>
        <strong>${pct}%</strong>
      </div>
      <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
    `;

    const mList = document.createElement('ul');
    mList.className = 'milestone-list';
    for (const m of goal.milestones || []) {
      const li = document.createElement('li');
      li.className = `milestone-item${m.done ? ' done' : ''}`;
      const chk = document.createElement('button');
      chk.type = 'button';
      chk.className = 'task-check';
      chk.textContent = '✓';
      chk.addEventListener('click', () => toggleMilestone(goal.id, m.id, chk));
      const span = document.createElement('span');
      span.style.flex = '1';
      span.textContent = m.title;
      const mDel = document.createElement('button');
      mDel.type = 'button';
      mDel.className = 'habit-action-btn danger';
      mDel.textContent = '✕';
      mDel.addEventListener('click', () => deleteMilestone(goal.id, m.id));
      li.append(chk, span, mDel);
      mList.appendChild(li);
    }

    const mForm = document.createElement('form');
    mForm.className = 'milestone-add-form';
    const mInput = document.createElement('input');
    mInput.type = 'text';
    mInput.placeholder = 'Add milestone...';
    mInput.maxLength = 100;
    mInput.required = true;
    const mAddBtn = document.createElement('button');
    mAddBtn.type = 'submit';
    mAddBtn.className = 'btn btn-ghost btn-sm';
    mAddBtn.textContent = '+ Milestone';
    mForm.append(mInput, mAddBtn);
    mForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const titleVal = mInput.value.trim();
      if (!titleVal) return;
      const data = await api(`/api/goals/${encodeURIComponent(goal.id)}/milestones`, {
        method: 'POST',
        body: JSON.stringify({ title: titleVal }),
      });
      const idx = state.goals.findIndex((g) => g.id === goal.id);
      if (idx !== -1) state.goals[idx] = data.goal;
      renderGoalsView();
    });

    card.append(header, metaRow, progWrap, mList, mForm);
    els.goalsList.appendChild(card);
  }

  els.goalHistorySection.classList.toggle('hidden', historyGoals.length === 0);
  els.goalHistoryList.innerHTML = '';
  for (const g of historyGoals) {
    const row = document.createElement('div');
    row.className = 'archived-item';
    const info = document.createElement('span');
    info.textContent = `🏆 ${g.title} (${g.status})`;
    const reopenBtn = document.createElement('button');
    reopenBtn.type = 'button';
    reopenBtn.className = 'btn btn-ghost btn-sm';
    reopenBtn.textContent = 'Reopen';
    reopenBtn.addEventListener('click', () => updateGoalStatus(g.id, 'active'));
    row.append(info, reopenBtn);
    els.goalHistoryList.appendChild(row);
  }
}

function renderQuestsView() {
  const xp = state.profile.xp || 0;
  const coins = state.profile.coins || 0;
  const { level, levelXp, nextXp, title } = getLevelInfo(xp);
  els.questLevelBadge.textContent = `Level ${level}`;
  els.questLevelTitle.textContent = title;
  els.questCoins.textContent = String(coins);
  els.questXpFill.style.width = `${levelXp}%`;
  els.questXpSubtitle.textContent = `${levelXp} / ${nextXp} XP to Level ${level + 1} (${xp} total XP)`;

  const todayStr = toLocalDateStr(new Date());
  const activeHabits = state.habits.filter((h) => !h.archived);
  const doneToday = activeHabits.filter((h) => (h.completedDates || []).includes(todayStr)).length;
  const tasksDoneToday = state.tasks.filter((t) => t.date === todayStr && t.done).length;
  const hasNoteToday = Boolean((state.notes[todayStr] || '').trim());

  const dailyChallenges = [
    {
      id: `daily-all-${todayStr}`,
      title: 'Perfect Day: Complete all active habits today',
      progress: activeHabits.length > 0 ? Math.min(doneToday, activeHabits.length) : 0,
      target: Math.max(1, activeHabits.length),
      ready: activeHabits.length > 0 && doneToday === activeHabits.length,
      xp: 40,
      coins: 40,
    },
    {
      id: `daily-tasks-${todayStr}`,
      title: 'Task Finisher: Complete 2 daily tasks today',
      progress: Math.min(2, tasksDoneToday),
      target: 2,
      ready: tasksDoneToday >= 2,
      xp: 35,
      coins: 35,
    },
    {
      id: `daily-note-${todayStr}`,
      title: 'Mindful Reflection: Write a daily note today',
      progress: hasNoteToday ? 1 : 0,
      target: 1,
      ready: hasNoteToday,
      xp: 20,
      coins: 20,
    },
  ];

  const today = new Date();
  const weekStart = toLocalDateStr(new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay()));
  let weekCheckins = 0;
  let maxCurrentStreak = 0;
  for (const h of activeHabits) {
    const dates = h.completedDates || [];
    weekCheckins += dates.filter((d) => d >= weekStart && d <= todayStr).length;
    const { current } = computeStreaks(dates);
    if (current > maxCurrentStreak) maxCurrentStreak = current;
  }

  const weeklyChallenges = [
    {
      id: `weekly-10-${weekStart}`,
      title: 'Weekly Momentum: Log 10 habit check-ins this week',
      progress: Math.min(10, weekCheckins),
      target: 10,
      ready: weekCheckins >= 10,
      xp: 100,
      coins: 100,
    },
    {
      id: `weekly-streak5-${weekStart}`,
      title: 'Streak Builder: Reach a 5-day active streak',
      progress: Math.min(5, maxCurrentStreak),
      target: 5,
      ready: maxCurrentStreak >= 5,
      xp: 120,
      coins: 120,
    },
  ];

  const renderChallengeList = (container, list) => {
    container.innerHTML = '';
    for (const c of list) {
      const claimed = (state.profile.claimedChallenges || []).includes(c.id);
      const row = document.createElement('div');
      row.className = 'challenge-item';
      const info = document.createElement('div');
      info.className = 'challenge-info';
      info.innerHTML = `<strong>${c.title}</strong><span class="muted">${c.progress}/${c.target} · +${c.xp} XP, +${c.coins} 🪙</span>`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `btn btn-sm ${claimed ? 'btn-ghost' : c.ready ? 'btn-primary' : 'btn-ghost'}`;
      btn.disabled = claimed || !c.ready;
      btn.textContent = claimed ? 'Claimed ✓' : c.ready ? 'Claim' : 'In Progress';
      btn.addEventListener('click', () => claimChallenge(c));
      row.append(info, btn);
      container.appendChild(row);
    }
  };

  renderChallengeList(els.dailyChallengesList, dailyChallenges);
  renderChallengeList(els.weeklyChallengesList, weeklyChallenges);

  // Streak Milestones
  let bestEverStreak = 0;
  let totalCheckins = 0;
  for (const h of state.habits) {
    const dates = h.completedDates || [];
    totalCheckins += dates.length;
    const { best } = computeStreaks(dates);
    if (best > bestEverStreak) bestEverStreak = best;
  }

  els.streakMilestonesGrid.innerHTML = '';
  for (const m of STREAK_MILESTONES) {
    const unlocked = bestEverStreak >= m;
    const card = document.createElement('div');
    card.className = `badge-card${unlocked ? ' unlocked' : ''}`;
    card.innerHTML = `<span class="badge-icon">${unlocked ? '🔥' : '🔒'}</span><span class="badge-name">${m}-Day Streak</span><span class="badge-desc">${unlocked ? 'Unlocked!' : `Reach ${m} days`}</span>`;
    els.streakMilestonesGrid.appendChild(card);
  }

  // Achievement Badges
  const completedGoals = state.goals.filter((g) => g.status === 'completed').length;
  const completedMilestones = state.goals.reduce((acc, g) => acc + (g.milestones || []).filter((m) => m.done).length, 0);
  const completedTasks = state.tasks.filter((t) => t.done).length;
  const badges = [
    { icon: '🌱', name: 'First Step', desc: 'Complete 1 habit', unlocked: totalCheckins >= 1 },
    { icon: '⚡', name: 'Consistent 25', desc: '25 total check-ins', unlocked: totalCheckins >= 25 },
    { icon: '💎', name: 'Century Club', desc: '100 total check-ins', unlocked: totalCheckins >= 100 },
    { icon: '🎯', name: 'Goal Setter', desc: 'Create a goal', unlocked: state.goals.length >= 1 },
    { icon: '🏁', name: 'Goal Finisher', desc: 'Complete a goal', unlocked: completedGoals >= 1 },
    { icon: '🧩', name: 'Milestone Pro', desc: 'Complete 3 milestones', unlocked: completedMilestones >= 3 },
    { icon: '✅', name: 'Task Master', desc: 'Complete 5 daily tasks', unlocked: completedTasks >= 5 },
    { icon: '👑', name: 'Level 5', desc: 'Reach Level 5', unlocked: level >= 5 },
  ];
  els.badgesGrid.innerHTML = '';
  for (const b of badges) {
    const card = document.createElement('div');
    card.className = `badge-card${b.unlocked ? ' unlocked' : ''}`;
    card.innerHTML = `<span class="badge-icon">${b.icon}</span><span class="badge-name">${b.name}</span><span class="badge-desc">${b.desc}</span>`;
    els.badgesGrid.appendChild(card);
  }

  // Rewards Shop
  els.rewardsList.innerHTML = '';
  for (const r of state.rewards) {
    const row = document.createElement('div');
    row.className = 'reward-item';
    const info = document.createElement('div');
    info.className = 'reward-info';
    info.innerHTML = `<strong>${r.icon || '🎁'} ${r.title}</strong><span class="muted">${r.cost} 🪙</span>`;
    const redeemBtn = document.createElement('button');
    redeemBtn.type = 'button';
    redeemBtn.className = 'btn btn-primary btn-sm';
    redeemBtn.disabled = coins < r.cost;
    redeemBtn.textContent = 'Redeem';
    redeemBtn.addEventListener('click', () => redeemReward(r));
    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'habit-action-btn danger';
    delBtn.textContent = '✕';
    delBtn.addEventListener('click', () => deleteReward(r.id));
    row.append(info, redeemBtn, delBtn);
    els.rewardsList.appendChild(row);
  }

  els.redemptionsHistory.innerHTML = '';
  if (state.redemptions.length > 0) {
    const h = document.createElement('strong');
    h.textContent = 'Recent Redemptions:';
    els.redemptionsHistory.appendChild(h);
    for (const item of state.redemptions.slice(0, 5)) {
      const div = document.createElement('div');
      div.textContent = `${item.icon || '🎁'} ${item.title} (-${item.cost} 🪙)`;
      els.redemptionsHistory.appendChild(div);
    }
  }
}

function renderInsightsView() {
  const habits = state.habits.filter((h) => !h.archived);
  const totalHabits = habits.length;
  const todayStr = toLocalDateStr(new Date());

  const last30Dates = [];
  for (let i = 0; i < 30; i++) last30Dates.push(addDays(todayStr, -i));
  const last30Set = new Set(last30Dates);

  let totalCheckins = 0;
  let bestOverallStreak = 0;
  let activeStreaks = 0;
  let last30Possible = totalHabits * 30;
  let last30Completed = 0;

  for (const h of habits) {
    const dates = Array.isArray(h.completedDates) ? h.completedDates : [];
    totalCheckins += dates.length;
    const { current, best } = computeStreaks(dates);
    if (best > bestOverallStreak) bestOverallStreak = best;
    if (current > 0) activeStreaks += 1;
    for (const d of dates) if (last30Set.has(d)) last30Completed += 1;
  }

  let perfectDays = 0;
  if (totalHabits > 0) {
    for (const d of last30Dates) {
      if (habits.filter((h) => (h.completedDates || []).includes(d)).length === totalHabits) perfectDays += 1;
    }
  }

  const rate30 = last30Possible === 0 ? 0 : Math.round((last30Completed / last30Possible) * 100);
  els.kpiTotalHabits.textContent = String(totalHabits);
  els.kpiCompletionRate.textContent = `${rate30}%`;
  els.kpiTotalCheckins.textContent = String(totalCheckins);
  els.kpiBestStreak.textContent = `${bestOverallStreak}d`;
  els.kpiPerfectDays.textContent = String(perfectDays);
  els.kpiActiveStreaks.textContent = String(activeStreaks);

  // 53-week GitHub-style Habits heatmap
  let yearlyCheckins = 0;
  const yearStartStr = addDays(todayStr, -364);
  const dailyCountsMap = new Map();
  for (const h of habits) {
    for (const d of h.completedDates || []) {
      dailyCountsMap.set(d, (dailyCountsMap.get(d) || 0) + 1);
      if (d >= yearStartStr && d <= todayStr) yearlyCheckins += 1;
    }
  }

  els.overallHeatmapDetail.textContent = `${yearlyCheckins} check-in${yearlyCheckins === 1 ? '' : 's'} in the last year`;
  els.overallHeatmap.replaceChildren(
    buildGithubHeatmap({
      weeks: 53,
      compact: false,
      getCellInfo: (dateStr) => {
        const count = dailyCountsMap.get(dateStr) || 0;
        let level = 0;
        if (totalHabits > 0 && count > 0) {
          const ratio = count / totalHabits;
          level = ratio <= 0.25 ? 1 : ratio <= 0.5 ? 2 : ratio <= 0.75 ? 3 : 4;
        }
        return {
          className: `gh-level-${level}`,
          label: `${count} of ${totalHabits} habit${totalHabits === 1 ? '' : 's'} completed on ${formatReadableDate(dateStr)}`,
        };
      },
      onCellClick: (_dateStr, info) => { els.overallHeatmapDetail.textContent = info.label; },
    })
  );

  // Weekday chart
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const dayCounts = Array(7).fill(0);
  const dayTotals = Array(7).fill(0);
  for (const d of last30Dates) {
    const [y, m, day] = d.split('-').map(Number);
    const dow = new Date(y, m - 1, day).getDay();
    dayTotals[dow] += totalHabits;
    for (const h of habits) if ((h.completedDates || []).includes(d)) dayCounts[dow] += 1;
  }
  els.weekdayChart.innerHTML = '';
  for (let dow = 0; dow < 7; dow++) {
    const pct = dayTotals[dow] === 0 ? 0 : Math.round((dayCounts[dow] / dayTotals[dow]) * 100);
    const col = document.createElement('div');
    col.className = 'weekday-col';
    col.innerHTML = `<span class="weekday-pct">${pct}%</span><div class="weekday-bar-wrap"><div class="weekday-bar" style="height:${pct}%"></div></div><span class="weekday-name">${dayNames[dow]}</span>`;
    els.weekdayChart.appendChild(col);
  }

  // Personal Best Records
  let maxDayCheckins = 0;
  for (const c of dailyCountsMap.values()) if (c > maxDayCheckins) maxDayCheckins = c;
  const { level } = getLevelInfo(state.profile.xp || 0);
  const bestRecords = [
    { label: 'Longest Streak', value: `${bestOverallStreak}d` },
    { label: 'Best Single Day', value: `${maxDayCheckins} check-ins` },
    { label: 'Current Level', value: `Lv ${level}` },
  ];
  els.personalBestsGrid.innerHTML = bestRecords
    .map((r) => `<div class="kpi-card"><span class="kpi-label">${r.label}</span><strong class="kpi-value">${r.value}</strong></div>`)
    .join('');

  // Consistency Leaderboard
  const ranked = [...habits]
    .map((h) => {
      const dates = h.completedDates || [];
      const done30 = dates.filter((d) => last30Set.has(d)).length;
      const pct30 = Math.round((done30 / 30) * 100);
      const { current, best } = computeStreaks(dates);
      return { habit: h, pct30, current, best, total: dates.length };
    })
    .sort((a, b) => b.pct30 - a.pct30 || b.current - a.current || b.total - a.total);

  els.consistencyLeaderboard.innerHTML = '';
  if (ranked.length === 0) {
    els.consistencyLeaderboard.innerHTML = '<p class="muted">No habits to rank yet.</p>';
  } else {
    ranked.forEach((item, idx) => {
      const row = document.createElement('div');
      row.className = 'leaderboard-row';
      row.innerHTML = `
        <span class="rank-badge">${idx + 1}</span>
        <div class="challenge-info">
          <strong>${item.habit.icon || '✨'} ${item.habit.name}</strong>
          <span class="muted">🔥 ${item.current}d streak · 🏆 Best ${item.best}d · ${item.total * 10} XP earned</span>
        </div>
        <strong>${item.pct30}%</strong>
      `;
      els.consistencyLeaderboard.appendChild(row);
    });
  }

  // Per-habit breakdown
  els.insightsHabitList.innerHTML = '';
  if (totalHabits === 0) {
    els.insightsHabitList.innerHTML = '<p class="muted">Add habits in the Today tab to see analytics here.</p>';
    return;
  }
  for (const item of ranked) {
    const h = item.habit;
    const row = document.createElement('div');
    row.className = 'insight-habit-row';
    row.style.setProperty('--habit-color', h.color || '#4f46e5');
    row.innerHTML = `
      <div class="insight-habit-top">
        <span class="insight-habit-name">${h.icon || '✨'} ${h.name}</span>
        <span class="insight-habit-rate">${item.pct30}% (30d)</span>
      </div>
      <div class="mini-bar-track"><div class="mini-bar-fill" style="width:${item.pct30}%"></div></div>
      <div class="insight-habit-meta">
        <span>🏷 ${h.category || 'General'}</span>
        <span>🔥 Current: <strong>${item.current}d</strong></span>
        <span>🏆 Best: <strong>${item.best}d</strong></span>
        <span>✓ Total: <strong>${item.total}</strong></span>
      </div>
    `;
    els.insightsHabitList.appendChild(row);
  }
}

function renderArchivedList() {
  const archived = state.habits.filter((h) => h.archived);
  els.archivedList.innerHTML = '';
  if (archived.length === 0) {
    els.archivedList.innerHTML = '<p class="muted">No archived habits.</p>';
    return;
  }
  for (const h of archived) {
    const row = document.createElement('div');
    row.className = 'archived-item';
    const label = document.createElement('span');
    label.textContent = `${h.icon || '✨'} ${h.name}`;
    const restoreBtn = document.createElement('button');
    restoreBtn.type = 'button';
    restoreBtn.className = 'btn btn-ghost btn-sm';
    restoreBtn.textContent = 'Restore';
    restoreBtn.addEventListener('click', () => setHabitArchived(h.id, false));
    row.append(label, restoreBtn);
    els.archivedList.appendChild(row);
  }
}

function renderPickers() {
  els.iconPicker.innerHTML = '';
  for (const icon of ICONS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `picker-option${icon === state.selectedIcon ? ' selected' : ''}`;
    btn.textContent = icon;
    btn.addEventListener('click', () => { state.selectedIcon = icon; renderPickers(); });
    els.iconPicker.appendChild(btn);
  }
  els.colorPicker.innerHTML = '';
  for (const color of COLORS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `color-option${color === state.selectedColor ? ' selected' : ''}`;
    btn.style.backgroundColor = color;
    btn.addEventListener('click', () => { state.selectedColor = color; renderPickers(); });
    els.colorPicker.appendChild(btn);
  }
}

async function refreshCoach(useAi = false, force = false) {
  try {
    const now = new Date();
    const qs = `date=${encodeURIComponent(toLocalDateStr(now))}&hour=${now.getHours()}${useAi ? '&ai=1' : ''}${force ? '&force=1' : ''}`;
    const report = await api(`/api/coach?${qs}`);
    state.coach = report;
    const timeLabel = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    if (report.source === 'gemini') {
      els.coachAnalysisStatus.textContent = report.cached
        ? `Powered by Gemini AI (cached · ${timeLabel})`
        : `Freshly analyzed by Gemini AI at ${timeLabel}`;
    } else if (report.aiError) {
      els.coachAnalysisStatus.textContent = `Gemini note: ${report.aiError} (showing local analysis)`;
    } else {
      els.coachAnalysisStatus.textContent = `Analyzed locally at ${timeLabel}`;
    }
    if (report.usage) loadAiConfig();
    renderTodayCoachBanner();
    if (state.activeTab === 'coach') renderCoachView();
  } catch (err) {
    console.error('Coach refresh failed:', err);
    els.coachAnalysisStatus.textContent = `Analysis error: ${err.message}`;
  }
}

async function loadAiConfig() {
  try {
    const cfg = await api('/api/ai/config');
    state.aiConfigured = Boolean(cfg.configured);
    const u = cfg.usage;
    const usageText = u ? ` · ${u.dailyUsed}/${u.dailyLimit} today` : '';
    els.aiModeBadge.textContent = cfg.configured ? `Gemini (${cfg.model})${usageText}` : 'Local Engine';
    els.aiModelSelect.value = cfg.model || 'gemini-2.5-flash';
    els.aiConfigStatus.textContent = cfg.configured
      ? `Configured (${cfg.maskedKey}) · ${cfg.model} · Free-tier guard: ${u?.rpmLimit || 10} RPM, ${u?.dailyUsed || 0}/${u?.dailyLimit || 200} today`
      : 'Not configured — using local rule engine.';
  } catch {
    // ignore
  }
}

function renderTodayCoachBanner() {
  const c = state.coach;
  if (!c) {
    els.aiTodayBanner.classList.add('hidden');
    return;
  }
  const topPred = (c.predictions || [])[0];
  let html = `<div>🤖 <strong>Coach:</strong> ${c.motivation}</div>`;
  if (topPred) {
    html += `<div class="muted">⚠ <strong>At risk today:</strong> ${topPred.icon} ${topPred.name} (${topPred.risk} risk — ${topPred.reason})</div>`;
  }
  els.aiTodayBanner.innerHTML = html;
  els.aiTodayBanner.classList.remove('hidden');
}

function renderCoachView() {
  const c = state.coach;
  if (!c) {
    els.coachAnalysisStatus.textContent = "Click '✨ Analyze My Data' to analyze your habits, goals & streaks.";
    els.coachMotivationText.textContent = "Not analyzed yet. Click '✨ Analyze My Data' above to generate insights.";
    els.coachWeeklySummary.textContent = 'Run an analysis to view your weekly summary.';
    els.coachWeeklyStats.innerHTML = '';
    els.coachPredictionsList.innerHTML = '<p class="muted">Run an analysis to check at-risk habits.</p>';
    els.coachGoalSuggestions.innerHTML = '<p class="muted">Run an analysis to get goal-based habit suggestions.</p>';
    els.coachSmartRecs.innerHTML = '<p class="muted">Run an analysis to get smart recommendations.</p>';
    els.coachPersonalizedGoals.innerHTML = '<p class="muted">Run an analysis to generate personalized goals.</p>';
    els.coachConsistencyList.innerHTML = '<p class="muted">Run an analysis to diagnose consistency patterns.</p>';
    els.coachScheduleList.innerHTML = '<p class="muted">Run an analysis to get smart schedule recommendations.</p>';
    els.coachAdaptiveList.innerHTML = '<p class="muted">Run an analysis to check goal difficulty.</p>';
    return;
  }

  els.coachMotivationText.textContent = c.motivation;
  els.coachWeeklySummary.textContent = c.weeklyReview.summary;
  els.coachWeeklyStats.innerHTML = `
    <div class="kpi-card"><span class="kpi-label">This Week</span><strong class="kpi-value">${c.weeklyReview.checkinsLast7}</strong></div>
    <div class="kpi-card"><span class="kpi-label">Prior Week</span><strong class="kpi-value">${c.weeklyReview.checkinsPrev7}</strong></div>
    <div class="kpi-card"><span class="kpi-label">Best Day</span><strong class="kpi-value">${c.weeklyReview.bestDay}</strong></div>
  `;

  // Predictions
  els.coachPredictionsList.innerHTML = '';
  if (c.predictions.length === 0) {
    els.coachPredictionsList.innerHTML = '<p class="muted">No habits flagged at risk for today.</p>';
  } else {
    for (const p of c.predictions) {
      const row = document.createElement('div');
      row.className = 'challenge-item';
      row.innerHTML = `<div class="challenge-info"><strong>${p.icon} ${p.name}</strong><span class="muted">${p.reason}</span></div><span class="risk-badge risk-${p.risk}">${p.risk} Risk</span>`;
      els.coachPredictionsList.appendChild(row);
    }
  }

  // Helper for 1-click Add Habit suggestions
  const renderSuggestList = (container, items, emptyMsg) => {
    container.innerHTML = '';
    if (items.length === 0) {
      container.innerHTML = `<p class="muted">${emptyMsg}</p>`;
      return;
    }
    for (const s of items) {
      const row = document.createElement('div');
      row.className = 'challenge-item';
      const info = document.createElement('div');
      info.className = 'challenge-info';
      info.innerHTML = `<strong>${s.icon} ${s.name}</strong><span class="muted">${s.reason}</span>`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-primary btn-sm';
      btn.textContent = '+ Add';
      btn.addEventListener('click', async () => {
        const res = await api('/api/habits', {
          method: 'POST',
          body: JSON.stringify({ name: s.name, icon: s.icon, color: s.color, category: s.category }),
        });
        state.habits.push(res.habit);
        showToast(`Added "${s.name}"`);
        renderMainView();
        await refreshCoach();
      });
      row.append(info, btn);
      container.appendChild(row);
    }
  };

  renderSuggestList(els.coachGoalSuggestions, c.goalSuggestions, 'All suggested goal habits are already added.');
  renderSuggestList(els.coachSmartRecs, c.smartRecommendations, 'No new pattern recommendations right now.');

  // Personalized Goals
  els.coachPersonalizedGoals.innerHTML = '';
  if (c.personalizedGoals.length === 0) {
    els.coachPersonalizedGoals.innerHTML = '<p class="muted">Add habits to generate personalized goal proposals.</p>';
  } else {
    for (const g of c.personalizedGoals) {
      const row = document.createElement('div');
      row.className = 'challenge-item';
      const info = document.createElement('div');
      info.className = 'challenge-info';
      info.innerHTML = `<strong>🎯 ${g.title}</strong><span class="muted">${g.reason}</span>`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-primary btn-sm';
      btn.textContent = '+ Create';
      btn.addEventListener('click', async () => {
        const res = await api('/api/goals', { method: 'POST', body: JSON.stringify(g) });
        state.goals.push(res.goal);
        showToast('Personalized goal created');
        renderMainView();
        await refreshCoach();
      });
      row.append(info, btn);
      els.coachPersonalizedGoals.appendChild(row);
    }
  }

  // Consistency Analysis
  els.coachConsistencyList.innerHTML = '';
  if (c.consistencyAnalysis.length === 0) {
    els.coachConsistencyList.innerHTML = '<p class="muted">All active habits are above 60% consistency—great job!</p>';
  } else {
    for (const item of c.consistencyAnalysis) {
      const row = document.createElement('div');
      row.className = 'challenge-item';
      row.innerHTML = `<div class="challenge-info"><strong>${item.icon} ${item.name} (${item.rate30}%)</strong><span class="muted">${item.diagnosis}</span></div>`;
      els.coachConsistencyList.appendChild(row);
    }
  }

  // Smart Scheduling
  els.coachScheduleList.innerHTML = '';
  if (c.scheduling.length === 0) {
    els.coachScheduleList.innerHTML = '<p class="muted">Add habits to get smart schedule recommendations.</p>';
  } else {
    for (const s of c.scheduling) {
      const row = document.createElement('div');
      row.className = 'challenge-item';
      row.innerHTML = `<div class="challenge-info"><strong>${s.icon} ${s.name}</strong><span class="muted">Best window: ${s.recommendedWindow} · Strongest day: ${s.bestDay}</span></div>`;
      els.coachScheduleList.appendChild(row);
    }
  }

  // Adaptive Difficulty
  els.coachAdaptiveList.innerHTML = '';
  if (c.adaptiveAdjustments.length === 0) {
    els.coachAdaptiveList.innerHTML = '<p class="muted">All your goal targets look realistic and balanced.</p>';
  } else {
    for (const adj of c.adaptiveAdjustments) {
      const row = document.createElement('div');
      row.className = 'challenge-item';
      const info = document.createElement('div');
      info.className = 'challenge-info';
      info.innerHTML = `<strong>⚡ ${adj.title}</strong><span class="muted">${adj.reason}</span>`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-primary btn-sm';
      btn.textContent = `Set to ${adj.suggestedTarget}`;
      btn.addEventListener('click', async () => {
        const res = await api(`/api/goals/${encodeURIComponent(adj.goalId)}`, {
          method: 'PATCH',
          body: JSON.stringify({ targetCount: adj.suggestedTarget }),
        });
        const idx = state.goals.findIndex((g) => g.id === adj.goalId);
        if (idx !== -1) state.goals[idx] = res.goal;
        showToast('Goal target adjusted');
        renderMainView();
        await refreshCoach();
      });
      row.append(info, btn);
      els.coachAdaptiveList.appendChild(row);
    }
  }
}

async function loadAppData() {
  const [habitsData, notesData, goalsData, tasksData, profileData] = await Promise.all([
    api('/api/habits'),
    api('/api/notes'),
    api('/api/goals'),
    api('/api/tasks'),
    api('/api/profile'),
  ]);
  state.habits = habitsData.habits || [];
  state.notes = notesData.notes || {};
  state.goals = goalsData.goals || [];
  state.tasks = tasksData.tasks || [];
  state.profile = profileData.profile || { xp: 0, coins: 0, claimedChallenges: [] };
  state.rewards = profileData.rewards || [];
  state.redemptions = profileData.redemptions || [];
  renderMainView();
  loadAiConfig();
}

async function toggleHabitForDate(habitId, dateStr, anchorEl, cardEl) {
  try {
    const data = await api(`/api/habits/${encodeURIComponent(habitId)}/toggle`, {
      method: 'POST',
      body: JSON.stringify({ date: dateStr }),
    });
    const idx = state.habits.findIndex((h) => h.id === habitId);
    if (idx !== -1 && data.habit) state.habits[idx] = data.habit;
    if (data.profile) state.profile = data.profile;
    if (data.xpDelta > 0) {
      showFloatingXp(anchorEl, data.xpDelta);
      if (cardEl) cardEl.classList.add('just-completed');
    }
    const activeHabits = state.habits.filter((h) => !h.archived);
    if (data.xpDelta > 0 && activeHabits.length > 0 && activeHabits.every((h) => (h.completedDates || []).includes(dateStr))) {
      triggerCelebration('🎉 All habits completed for the day!');
    }
    renderMainView();
  } catch (err) {
    if (err.status === 401) {
      state.authenticated = false;
      renderAuthView();
    }
  }
}

async function toggleTask(taskId, anchorEl) {
  const data = await api(`/api/tasks/${encodeURIComponent(taskId)}/toggle`, { method: 'POST' });
  const idx = state.tasks.findIndex((t) => t.id === taskId);
  if (idx !== -1) state.tasks[idx] = data.task;
  if (data.profile) state.profile = data.profile;
  if (data.xpDelta > 0) showFloatingXp(anchorEl, data.xpDelta);
  renderMainView();
}

async function deleteTask(taskId) {
  await api(`/api/tasks/${encodeURIComponent(taskId)}`, { method: 'DELETE' });
  state.tasks = state.tasks.filter((t) => t.id !== taskId);
  renderMainView();
}

async function toggleMilestone(goalId, milestoneId, anchorEl) {
  const data = await api(`/api/goals/${encodeURIComponent(goalId)}/milestones/${encodeURIComponent(milestoneId)}/toggle`, { method: 'POST' });
  const idx = state.goals.findIndex((g) => g.id === goalId);
  if (idx !== -1) state.goals[idx] = data.goal;
  if (data.profile) state.profile = data.profile;
  if (data.completedNow) {
    showFloatingXp(anchorEl, 30);
    triggerCelebration('🎉 Milestone completed! +30 XP');
  }
  renderMainView();
}

async function deleteMilestone(goalId, milestoneId) {
  const data = await api(`/api/goals/${encodeURIComponent(goalId)}/milestones/${encodeURIComponent(milestoneId)}`, { method: 'DELETE' });
  const idx = state.goals.findIndex((g) => g.id === goalId);
  if (idx !== -1) state.goals[idx] = data.goal;
  renderGoalsView();
}

async function updateGoalStatus(goalId, status) {
  const data = await api(`/api/goals/${encodeURIComponent(goalId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
  const idx = state.goals.findIndex((g) => g.id === goalId);
  if (idx !== -1) state.goals[idx] = data.goal;
  if (data.profile) state.profile = data.profile;
  if (status === 'completed') triggerCelebration('🏆 Goal completed! +100 XP');
  renderMainView();
}

async function deleteGoal(goalId) {
  await api(`/api/goals/${encodeURIComponent(goalId)}`, { method: 'DELETE' });
  state.goals = state.goals.filter((g) => g.id !== goalId);
  renderMainView();
  showToast('Goal deleted');
}

async function claimChallenge(c) {
  const data = await api('/api/challenges/claim', {
    method: 'POST',
    body: JSON.stringify({ challengeId: c.id, xp: c.xp, coins: c.coins }),
  });
  state.profile = data.profile;
  triggerCelebration(`🏅 Challenge claimed! +${c.xp} XP`);
  renderMainView();
}

async function redeemReward(r) {
  try {
    const data = await api(`/api/rewards/${encodeURIComponent(r.id)}/redeem`, { method: 'POST' });
    state.profile = data.profile;
    state.redemptions = data.redemptions;
    triggerCelebration(`🎁 Redeemed: ${r.title}!`);
    renderMainView();
  } catch (err) {
    showToast(err.message);
  }
}

async function deleteReward(rewardId) {
  await api(`/api/rewards/${encodeURIComponent(rewardId)}`, { method: 'DELETE' });
  state.rewards = state.rewards.filter((r) => r.id !== rewardId);
  renderQuestsView();
}

async function moveHabit(habitId, direction) {
  const active = state.habits.filter((h) => !h.archived);
  const idx = active.findIndex((h) => h.id === habitId);
  const targetIdx = idx + direction;
  if (idx === -1 || targetIdx < 0 || targetIdx >= active.length) return;
  [active[idx], active[targetIdx]] = [active[targetIdx], active[idx]];
  const archived = state.habits.filter((h) => h.archived);
  const data = await api('/api/habits/reorder', {
    method: 'POST',
    body: JSON.stringify({ orderedIds: [...active, ...archived].map((h) => h.id) }),
  });
  state.habits = data.habits || state.habits;
  renderMainView();
}

async function setHabitArchived(habitId, archived) {
  const data = await api(`/api/habits/${encodeURIComponent(habitId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ archived }),
  });
  const idx = state.habits.findIndex((h) => h.id === habitId);
  if (idx !== -1 && data.habit) state.habits[idx] = data.habit;
  renderArchivedList();
  renderMainView();
  showToast(archived ? 'Habit archived' : 'Habit restored');
}

function openAddDialog() {
  state.editingHabitId = null;
  els.addHabitTitle.textContent = 'New Habit';
  els.habitSubmitBtn.textContent = 'Add Habit';
  els.habitNameInput.value = '';
  els.habitCategorySelect.value = 'Health';
  state.selectedIcon = ICONS[0];
  state.selectedColor = COLORS[0];
  els.addHabitError.classList.add('hidden');
  renderPickers();
  els.addHabitDialog.showModal();
  els.habitNameInput.focus();
}

function openEditDialog(habit) {
  state.editingHabitId = habit.id;
  els.addHabitTitle.textContent = 'Edit Habit';
  els.habitSubmitBtn.textContent = 'Save Changes';
  els.habitNameInput.value = habit.name;
  els.habitCategorySelect.value = habit.category || 'General';
  state.selectedIcon = habit.icon || ICONS[0];
  state.selectedColor = habit.color || COLORS[0];
  els.addHabitError.classList.add('hidden');
  renderPickers();
  els.addHabitDialog.showModal();
  els.habitNameInput.focus();
}

function openGoalDialog(goal = null) {
  state.editingGoalId = goal ? goal.id : null;
  els.goalDialogTitle.textContent = goal ? 'Edit Goal' : 'New Goal';
  els.goalTitleInput.value = goal ? goal.title : '';
  els.goalDescInput.value = goal ? (goal.description || '') : '';
  els.goalCategorySelect.value = goal ? (goal.category || 'General') : 'Health';
  els.goalDateInput.value = goal ? (goal.targetDate || '') : '';
  els.goalPeriodSelect.value = goal ? (goal.targetPeriod || 'none') : 'none';
  els.goalCountInput.value = goal ? String(goal.targetCount || 0) : '0';
  els.goalError.classList.add('hidden');

  const linkedSet = new Set(goal?.linkedHabitIds || []);
  els.goalHabitsCheckboxes.innerHTML = '';
  const activeHabits = state.habits.filter((h) => !h.archived);
  if (activeHabits.length === 0) {
    els.goalHabitsCheckboxes.innerHTML = '<span class="muted">Create habits first to link them.</span>';
  } else {
    for (const h of activeHabits) {
      const label = document.createElement('label');
      label.className = 'checkbox-pill';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.value = h.id;
      cb.checked = linkedSet.has(h.id);
      label.append(cb, document.createTextNode(`${h.icon || '✨'} ${h.name}`));
      els.goalHabitsCheckboxes.appendChild(label);
    }
  }
  els.goalDialog.showModal();
  els.goalTitleInput.focus();
}

function openDeleteDialog(habit) {
  state.pendingDeleteId = habit.id;
  els.deleteHabitDesc.textContent = `Remove "${habit.name}"? This will permanently delete its tracking history.`;
  els.deleteHabitDialog.showModal();
}

function checkIosInstallBanner() {
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const dismissed = localStorage.getItem('flow_ios_tip_dismissed') === '1';
  if (isIos && !isStandalone && !dismissed) els.iosInstallBanner.classList.remove('hidden');
}

// Event Listeners
els.authForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  els.authError.classList.add('hidden');
  const username = els.authUsername.value.trim();
  const password = els.authPassword.value;
  const endpoint = state.initialized ? '/api/auth/login' : '/api/auth/setup';
  try {
    els.authSubmit.disabled = true;
    const data = await api(endpoint, { method: 'POST', body: JSON.stringify({ username, password }) });
    state.initialized = true;
    state.authenticated = true;
    state.username = data.username;
    els.authPassword.value = '';
    await loadAppData();
  } catch (err) {
    els.authError.textContent = err.message;
    els.authError.classList.remove('hidden');
  } finally {
    els.authSubmit.disabled = false;
  }
});

els.logoutBtn.addEventListener('click', async () => {
  setAvatarMenuOpen(false);
  await api('/api/auth/logout', { method: 'POST' });
  state.authenticated = false;
  state.username = null;
  renderAuthView();
});

els.avatarBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  const isOpen = !els.avatarMenu.classList.contains('hidden');
  setAvatarMenuOpen(!isOpen);
});

document.addEventListener('click', (e) => {
  if (!els.avatarMenu.classList.contains('hidden') && !e.target.closest('.avatar-wrap')) {
    setAvatarMenuOpen(false);
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !els.avatarMenu.classList.contains('hidden')) {
    setAvatarMenuOpen(false);
  }
});

els.xpPill.addEventListener('click', () => switchTab('quests'));
els.tabToday.addEventListener('click', () => switchTab('today'));
els.tabGoals.addEventListener('click', () => switchTab('goals'));
els.tabQuests.addEventListener('click', () => switchTab('quests'));
els.tabCoach.addEventListener('click', () => switchTab('coach'));
els.tabInsights.addEventListener('click', () => switchTab('insights'));

els.addHabitBtn.addEventListener('click', openAddDialog);
els.emptyAddBtn.addEventListener('click', openAddDialog);
els.addGoalBtn.addEventListener('click', () => openGoalDialog(null));
els.emptyAddGoalBtn.addEventListener('click', () => openGoalDialog(null));

els.taskForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const title = els.taskTitleInput.value.trim();
  if (!title) return;
  const data = await api('/api/tasks', {
    method: 'POST',
    body: JSON.stringify({ title, date: state.selectedDate, priority: els.taskPrioritySelect.value }),
  });
  state.tasks.push(data.task);
  els.taskTitleInput.value = '';
  renderDailyTasks();
  showToast('Task added');
});

els.rewardForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const title = els.rewardTitleInput.value.trim();
  const cost = Number(els.rewardCostInput.value) || 50;
  if (!title) return;
  const data = await api('/api/rewards', {
    method: 'POST',
    body: JSON.stringify({ title, cost, icon: '🎁' }),
  });
  state.rewards.push(data.reward);
  els.rewardTitleInput.value = '';
  renderQuestsView();
  showToast('Reward added');
});

els.goalForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  els.goalError.classList.add('hidden');
  const title = els.goalTitleInput.value.trim();
  if (!title) {
    els.goalError.textContent = 'Please enter a goal title.';
    els.goalError.classList.remove('hidden');
    return;
  }
  const linkedHabitIds = [...els.goalHabitsCheckboxes.querySelectorAll('input:checked')].map((cb) => cb.value);
  const payload = {
    title,
    description: els.goalDescInput.value.trim(),
    category: els.goalCategorySelect.value,
    targetDate: els.goalDateInput.value,
    targetPeriod: els.goalPeriodSelect.value,
    targetCount: Number(els.goalCountInput.value) || 0,
    linkedHabitIds,
  };
  try {
    if (state.editingGoalId) {
      const data = await api(`/api/goals/${encodeURIComponent(state.editingGoalId)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      const idx = state.goals.findIndex((g) => g.id === state.editingGoalId);
      if (idx !== -1) state.goals[idx] = data.goal;
      showToast('Goal updated');
    } else {
      const data = await api('/api/goals', { method: 'POST', body: JSON.stringify(payload) });
      state.goals.push(data.goal);
      showToast('Goal created');
    }
    els.goalDialog.close();
    renderMainView();
  } catch (err) {
    els.goalError.textContent = err.message;
    els.goalError.classList.remove('hidden');
  }
});

els.completeAllBtn.addEventListener('click', async () => {
  const active = state.habits.filter((h) => !h.archived);
  const remaining = active.filter((h) => !(h.completedDates || []).includes(state.selectedDate));
  for (const h of remaining) await toggleHabitForDate(h.id, state.selectedDate);
});

els.saveNoteBtn.addEventListener('click', async () => {
  const text = els.dailyNoteInput.value.trim();
  try {
    await api('/api/notes', { method: 'POST', body: JSON.stringify({ date: state.selectedDate, text }) });
    if (text) state.notes[state.selectedDate] = text;
    else delete state.notes[state.selectedDate];
    els.noteStatus.textContent = 'Saved';
    showToast('Daily note saved');
  } catch (err) {
    els.noteStatus.textContent = err.message;
  }
});

els.addHabitForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  els.addHabitError.classList.add('hidden');
  const name = els.habitNameInput.value.trim();
  const category = els.habitCategorySelect.value;
  if (!name) {
    els.addHabitError.textContent = 'Please enter a habit name.';
    els.addHabitError.classList.remove('hidden');
    return;
  }
  try {
    if (state.editingHabitId) {
      const data = await api(`/api/habits/${encodeURIComponent(state.editingHabitId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ name, category, icon: state.selectedIcon, color: state.selectedColor }),
      });
      const idx = state.habits.findIndex((h) => h.id === state.editingHabitId);
      if (idx !== -1 && data.habit) state.habits[idx] = data.habit;
      showToast('Habit updated');
    } else {
      const data = await api('/api/habits', {
        method: 'POST',
        body: JSON.stringify({ name, category, icon: state.selectedIcon, color: state.selectedColor }),
      });
      state.habits.push(data.habit);
      showToast('Habit added');
    }
    els.addHabitDialog.close();
    renderMainView();
  } catch (err) {
    els.addHabitError.textContent = err.message;
    els.addHabitError.classList.remove('hidden');
  }
});

els.confirmDeleteBtn.addEventListener('click', async () => {
  const id = state.pendingDeleteId;
  if (!id) return;
  await api(`/api/habits/${encodeURIComponent(id)}`, { method: 'DELETE' });
  state.habits = state.habits.filter((h) => h.id !== id);
  state.pendingDeleteId = null;
  els.deleteHabitDialog.close();
  renderMainView();
  showToast('Habit removed');
});

els.openSettingsBtn.addEventListener('click', () => {
  setAvatarMenuOpen(false);
  els.currentPasswordInput.value = '';
  els.newPasswordInput.value = '';
  els.passwordMsg.classList.add('hidden');
  els.backupMsg.classList.add('hidden');
  loadAiConfig();
  renderArchivedList();
  els.settingsDialog.showModal();
});

els.refreshAiBtn.addEventListener('click', async () => {
  els.refreshAiBtn.disabled = true;
  els.refreshAiBtn.textContent = 'Analyzing...';
  els.coachAnalysisStatus.textContent = 'Analyzing your habits and goals...';
  await refreshCoach(Boolean(state.aiConfigured), true);
  els.refreshAiBtn.disabled = false;
  els.refreshAiBtn.textContent = '✨ Analyze My Data';
  showToast(state.coach?.source === 'gemini' ? 'Analyzed with Gemini AI' : 'Analyzed with local engine');
});

els.aiConfigForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const apiKey = els.aiKeyInput.value.trim();
  const model = els.aiModelSelect.value;
  await api('/api/ai/config', { method: 'POST', body: JSON.stringify({ apiKey, model }) });
  els.aiKeyInput.value = '';
  await loadAiConfig();
  showToast('AI Agent settings saved');
});

document.querySelectorAll('.theme-btn').forEach((btn) => {
  btn.addEventListener('click', () => applyTheme(btn.dataset.theme));
});

els.exportBtn.addEventListener('click', async () => {
  const data = await api('/api/export');
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `flow-backup-${toLocalDateStr(new Date())}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Backup exported');
});

els.importInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    const res = await api('/api/import', { method: 'POST', body: JSON.stringify(parsed) });
    await loadAppData();
    renderArchivedList();
    els.backupMsg.className = 'success-msg';
    els.backupMsg.textContent = `Imported ${res.habitsCount} habits and ${res.notesCount} notes.`;
    els.backupMsg.classList.remove('hidden');
    showToast('Backup imported');
  } catch (err) {
    els.backupMsg.className = 'error-msg';
    els.backupMsg.textContent = err.message || 'Invalid backup file';
    els.backupMsg.classList.remove('hidden');
  } finally {
    els.importInput.value = '';
  }
});

els.passwordForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  els.passwordMsg.classList.add('hidden');
  try {
    await api('/api/auth/password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword: els.currentPasswordInput.value, newPassword: els.newPasswordInput.value }),
    });
    els.passwordMsg.className = 'success-msg';
    els.passwordMsg.textContent = 'Password updated successfully.';
    els.passwordMsg.classList.remove('hidden');
    els.currentPasswordInput.value = '';
    els.newPasswordInput.value = '';
  } catch (err) {
    els.passwordMsg.className = 'error-msg';
    els.passwordMsg.textContent = err.message;
    els.passwordMsg.classList.remove('hidden');
  }
});

document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const id = btn.getAttribute('data-close-dialog');
    document.getElementById(id)?.close();
  });
});

els.dismissInstallBtn.addEventListener('click', () => {
  localStorage.setItem('flow_ios_tip_dismissed', '1');
  els.iosInstallBanner.classList.add('hidden');
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

async function init() {
  applyTheme(state.theme);
  checkIosInstallBanner();
  try {
    const status = await api('/api/auth/status');
    state.initialized = status.initialized;
    state.authenticated = status.authenticated;
    state.username = status.username;
    if (state.authenticated) await loadAppData();
    else renderAuthView();
  } catch (err) {
    console.error('Failed to initialize:', err);
    renderAuthView();
  }
}

init();

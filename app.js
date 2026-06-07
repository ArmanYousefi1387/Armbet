/**
 * BetManager Pro - Complete App Logic
 * Vanilla JavaScript | PWA | Persian RTL
 */

'use strict';

// ============================================================
// STATE MANAGEMENT
// ============================================================
const STATE = {
  bets: [],
  wallets: [],
  settings: {
    pin: null,
    pinLength: 4,
    bankroll: 0,
    currency: 'toman',
    theme: 'dark',
    riskEnabled: false,
    riskPercent: 5,
    apiKey: '',
    apiEndpoint: '',
    dollarRate: 55000,
  },
  ui: {
    currentPage: 'dashboard',
    betFilter: 'all',
    betSearch: '',
    wizardWallets: [],
    wizardPin: '',
    wizardPinConfirm: '',
    isConfirming: false,
  }
};

// ============================================================
// HELPERS
// ============================================================
const $ = (id) => document.getElementById(id);
const fa = (n) => {
  const farsiDigits = ['۰','۱','۲','۳','۴','۵','۶','۷','۸','۹'];
  return String(n).replace(/[0-9]/g, d => farsiDigits[d]);
};
const fmtNum = (n, decimals = 0) => {
  if (n === null || n === undefined || isNaN(n)) return '۰';
  const num = parseFloat(n);
  return fa(num.toLocaleString('en', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }));
};
const fmtCur = (n, cur) => {
  const s = fmtNum(n);
  return cur === 'dollar' ? `$${s}` : `${s} تومان`;
};
const now = () => new Date().toISOString();
const today = () => new Date().toISOString().split('T')[0];
const genId = () => '_' + Math.random().toString(36).substr(2, 9);

function showToast(msg, type = 'info') {
  const tc = $('toast-container');
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  const icons = { success: '✅', error: '❌', info: 'ℹ️' };
  t.innerHTML = `<span>${icons[type] || 'ℹ️'}</span><span>${msg}</span>`;
  tc.appendChild(t);
  setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 400); }, 3000);
}

// ============================================================
// LOCAL STORAGE
// ============================================================
function saveAll() {
  localStorage.setItem('bm_bets', JSON.stringify(STATE.bets));
  localStorage.setItem('bm_wallets', JSON.stringify(STATE.wallets));
  localStorage.setItem('bm_settings', JSON.stringify(STATE.settings));
}

function loadAll() {
  try {
    STATE.bets = JSON.parse(localStorage.getItem('bm_bets') || '[]');
    STATE.wallets = JSON.parse(localStorage.getItem('bm_wallets') || '[]');
    const s = JSON.parse(localStorage.getItem('bm_settings') || 'null');
    if (s) STATE.settings = { ...STATE.settings, ...s };
  } catch (e) {
    console.error('Load error', e);
  }
}

function isSetupComplete() {
  return !!STATE.settings.pin;
}

// ============================================================
// INIT & ROUTING
// ============================================================
window.addEventListener('load', () => {
  loadAll();

  // Splash
  setTimeout(() => {
    const splash = $('splash-screen');
    splash.classList.add('fade-out');
    setTimeout(() => {
      splash.classList.add('hidden');
      bootApp();
    }, 500);
  }, 2000);
});

function bootApp() {
  applyTheme(STATE.settings.theme);
  if (!isSetupComplete()) {
    showWizard();
  } else {
    showLogin();
  }
}

function showWizard() {
  $('setup-wizard').classList.remove('hidden');
  initPinPad('pin-pad', handleWizardPin, 'pin-display', STATE.settings.pinLength || 4);
  updatePinDots('pin-display', '', parseInt($('pin-length').value) || 4);
  initWalletSetup();
}

function showLogin() {
  $('login-screen').classList.remove('hidden');
  initPinPad('login-pin-pad', handleLoginPin, 'login-pin-display', STATE.settings.pinLength);
  updatePinDots('login-pin-display', '', STATE.settings.pinLength);
}

function showMainApp() {
  $('login-screen').classList.add('hidden');
  $('setup-wizard').classList.add('hidden');
  $('main-app').classList.remove('hidden');
  navigateTo('dashboard');
  updateMenuBalance();
  loadSettingsUI();
}

// ============================================================
// PIN PAD
// ============================================================
function initPinPad(padId, handler, displayId, length) {
  const pad = $(padId);
  if (!pad) return;
  pad.innerHTML = '';
  const keys = ['۱','۲','۳','۴','۵','۶','۷','۸','۹','','۰','⌫'];
  const nums = {'۱':'1','۲':'2','۳':'3','۴':'4','۵':'5','۶':'6','۷':'7','۸':'8','۹':'9','۰':'0'};
  keys.forEach(k => {
    const btn = document.createElement('button');
    btn.className = `pin-key ${k === '' ? 'empty' : ''} ${k === '⌫' ? 'del' : ''}`;
    btn.textContent = k;
    btn.setAttribute('type', 'button');
    btn.addEventListener('click', () => handler(k === '⌫' ? 'del' : (nums[k] || k)));
    pad.appendChild(btn);
  });
  updatePinDots(displayId, '', length);
}

function updatePinDots(displayId, current, length) {
  const el = $(displayId);
  if (!el) return;
  el.innerHTML = '';
  for (let i = 0; i < length; i++) {
    const dot = document.createElement('div');
    dot.className = `pin-dot ${i < current.length ? 'filled' : ''}`;
    el.appendChild(dot);
  }
}

// ============================================================
// WIZARD LOGIC
// ============================================================
let wizPin = '';
let wizPinConfirm = '';
let wizIsConfirming = false;
let wizPinLength = 4;

function handleWizardPin(key) {
  wizPinLength = parseInt($('pin-length').value) || 4;
  const display = wizIsConfirming ? 'pin-confirm-display' : 'pin-display';
  let current = wizIsConfirming ? wizPinConfirm : wizPin;

  if (key === 'del') {
    current = current.slice(0, -1);
  } else if (current.length < wizPinLength) {
    current += key;
  }

  if (wizIsConfirming) {
    wizPinConfirm = current;
    updatePinDots(display, wizPinConfirm, wizPinLength);
    if (wizPinConfirm.length === wizPinLength) {
      if (wizPinConfirm === wizPin) {
        STATE.settings.pin = wizPin;
        STATE.settings.pinLength = wizPinLength;
        showToast('رمز عبور تنظیم شد ✓', 'success');
        setTimeout(() => wizGoNext(1), 600);
      } else {
        showToast('رمزها مطابقت ندارند', 'error');
        wizPin = ''; wizPinConfirm = ''; wizIsConfirming = false;
        $('pin-confirm-area').classList.add('hidden');
        updatePinDots('pin-display', '', wizPinLength);
      }
    }
  } else {
    wizPin = current;
    updatePinDots(display, wizPin, wizPinLength);
    if (wizPin.length === wizPinLength) {
      wizIsConfirming = true;
      $('pin-confirm-area').classList.remove('hidden');
      updatePinDots('pin-confirm-display', '', wizPinLength);
      showToast('حالا رمز را تأیید کنید', 'info');
    }
  }
}

$('pin-length') && $('pin-length').addEventListener('change', () => {
  wizPinLength = parseInt($('pin-length').value) || 4;
  wizPin = ''; wizPinConfirm = ''; wizIsConfirming = false;
  $('pin-confirm-area') && $('pin-confirm-area').classList.add('hidden');
  updatePinDots('pin-display', '', wizPinLength);
  initPinPad('pin-pad', handleWizardPin, 'pin-display', wizPinLength);
});

function wizGoNext(fromStep) {
  const curr = document.querySelector('.wiz-panel.active');
  const next = $(`wiz-step-${fromStep + 1}`);
  if (curr) curr.classList.remove('active');
  if (next) next.classList.add('active');
  document.querySelectorAll('.wiz-step').forEach((s, i) => {
    s.classList.remove('active', 'done');
    if (i + 1 < fromStep + 1) s.classList.add('done');
    if (i + 1 === fromStep + 1) s.classList.add('active');
  });
}

function wizNext(step) {
  if (step === 2) {
    const br = parseFloat($('initial-bankroll').value);
    if (!br || br <= 0) { showToast('مقدار بانکرول را وارد کنید', 'error'); return; }
    STATE.settings.bankroll = br;
    saveAll();
    wizGoNext(2);
  }
  if (step === 3) {
    if (STATE.ui.wizardWallets.length === 0) {
      // Add default wallets
      addDefaultWallet('کیف اصلی');
    }
    saveAll();
    wizGoNext(3);
  }
}

function initWalletSetup() {
  const defaultWallets = ['کیف اصلی', 'فوتبال', 'والیبال'];
  defaultWallets.forEach(n => addDefaultWallet(n));
}

function addDefaultWallet(name) {
  if (STATE.wallets.find(w => w.name === name)) return;
  const wallet = { id: genId(), name, balance: 0, currency: 'toman', createdAt: now() };
  STATE.wallets.push(wallet);
  STATE.ui.wizardWallets.push(wallet);
  renderWalletSetupList();
}

function addWalletSetup() {
  const name = $('new-wallet-name').value.trim();
  if (!name) return;
  if (STATE.wallets.find(w => w.name === name)) { showToast('این کیف پول قبلاً ثبت شده', 'error'); return; }
  const wallet = { id: genId(), name, balance: 0, currency: 'toman', createdAt: now() };
  STATE.wallets.push(wallet);
  STATE.ui.wizardWallets.push(wallet);
  $('new-wallet-name').value = '';
  renderWalletSetupList();
}
window.addWalletSetup = addWalletSetup;

function renderWalletSetupList() {
  const el = $('wallet-list-setup');
  if (!el) return;
  el.innerHTML = STATE.wallets.map(w => `
    <div class="wallet-setup-item">
      <span>👛 ${w.name}</span>
      <button class="remove-wallet-btn" onclick="removeWalletSetup('${w.id}')">×</button>
    </div>
  `).join('');
}
window.renderWalletSetupList = renderWalletSetupList;

window.removeWalletSetup = function(id) {
  STATE.wallets = STATE.wallets.filter(w => w.id !== id);
  STATE.ui.wizardWallets = STATE.ui.wizardWallets.filter(w => w.id !== id);
  renderWalletSetupList();
};

function selectTheme(t) {
  STATE.settings.theme = t;
  applyTheme(t);
  document.querySelectorAll('.theme-card').forEach(c => {
    const isActive = c.classList.contains(`${t}-card`);
    c.classList.toggle('active', isActive);
    const check = c.querySelector('.theme-check');
    if (check) check.classList.toggle('hidden', !isActive);
  });
}
window.selectTheme = selectTheme;

function finishSetup() {
  saveAll();
  showToast('خوش آمدید! 🎉', 'success');
  showMainApp();
}
window.finishSetup = finishSetup;

// ============================================================
// LOGIN LOGIC
// ============================================================
let loginPin = '';

function handleLoginPin(key) {
  const len = STATE.settings.pinLength;
  if (key === 'del') {
    loginPin = loginPin.slice(0, -1);
  } else if (loginPin.length < len) {
    loginPin += key;
  }
  updatePinDots('login-pin-display', loginPin, len);
  $('pin-error').classList.add('hidden');

  if (loginPin.length === len) {
    if (loginPin === STATE.settings.pin) {
      showMainApp();
      loginPin = '';
    } else {
      $('pin-error').classList.remove('hidden');
      loginPin = '';
      updatePinDots('login-pin-display', '', len);
    }
  }
}

function lockApp() {
  $('main-app').classList.add('hidden');
  closeMenu();
  loginPin = '';
  showLogin();
}
window.lockApp = lockApp;

// ============================================================
// NAVIGATION
// ============================================================
function navigateTo(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const el = $(`page-${page}`);
  if (el) el.classList.add('active');
  STATE.ui.currentPage = page;

  document.querySelectorAll('.menu-items li').forEach(li => li.classList.remove('active'));
  const menuItem = $(`menu-${page}`);
  if (menuItem) menuItem.classList.add('active');

  const icons = { dashboard: '📊', football: '⚽', volleyball: '🏐', bets: '📋', wallets: '👛', analytics: '📈', reports: '🖨️', settings: '⚙️' };
  const titles = { dashboard: 'داشبورد', football: 'فوتبال', volleyball: 'والیبال', bets: 'شرط‌بندی‌ها', wallets: 'کیف پول‌ها', analytics: 'آمار', reports: 'گزارش‌ها', settings: 'تنظیمات' };
  $('header-sport-icon').textContent = icons[page] || '⚽';
  $('header-title-text').textContent = titles[page] || page;

  closeMenu();
  refreshPage(page);
}
window.navigateTo = navigateTo;

function refreshPage(page) {
  switch (page) {
    case 'dashboard': refreshDashboard(); break;
    case 'football': renderSportBets('football'); break;
    case 'volleyball': renderSportBets('volleyball'); break;
    case 'bets': renderAllBets(); break;
    case 'wallets': renderWallets(); break;
    case 'analytics': refreshAnalytics(); break;
    case 'settings': loadSettingsUI(); break;
  }
}

// ============================================================
// MENU
// ============================================================
function toggleMenu() {
  $('side-menu').classList.toggle('open');
  $('side-overlay').classList.toggle('hidden');
}
function closeMenu() {
  $('side-menu').classList.remove('open');
  $('side-overlay').classList.add('hidden');
}
window.toggleMenu = toggleMenu;
window.closeMenu = closeMenu;

function updateMenuBalance() {
  const bal = calcTotalCapital();
  $('menu-balance') && ($('menu-balance').textContent = fmtCur(bal, STATE.settings.currency));
}

// ============================================================
// STATISTICS ENGINE
// ============================================================
function calcStats(betsArr) {
  const resolved = betsArr.filter(b => b.status === 'won' || b.status === 'lost');
  const won = betsArr.filter(b => b.status === 'won');
  const lost = betsArr.filter(b => b.status === 'lost');
  const pending = betsArr.filter(b => b.status === 'pending');
  const cancelled = betsArr.filter(b => b.status === 'cancelled');

  const totalStake = resolved.reduce((s, b) => s + (b.amount || 0), 0);
  const grossProfit = won.reduce((s, b) => s + ((b.amount * b.odds) - b.amount - (b.commission || 0)), 0);
  const grossLoss = lost.reduce((s, b) => s + (b.amount || 0), 0);
  const netProfit = grossProfit - grossLoss;
  const roi = totalStake > 0 ? (netProfit / totalStake) * 100 : 0;
  const winRate = resolved.length > 0 ? (won.length / resolved.length) * 100 : 0;

  const avgOdds = betsArr.length > 0 ? betsArr.reduce((s, b) => s + (parseFloat(b.odds) || 0), 0) / betsArr.length : 0;
  const avgStake = betsArr.length > 0 ? betsArr.reduce((s, b) => s + (b.amount || 0), 0) / betsArr.length : 0;

  const biggestWin = won.length > 0 ? Math.max(...won.map(b => (b.amount * b.odds) - b.amount)) : 0;
  const biggestLoss = lost.length > 0 ? Math.max(...lost.map(b => b.amount)) : 0;

  // Streaks
  let winStreak = 0, lossStreak = 0, curWin = 0, curLoss = 0;
  resolved.forEach(b => {
    if (b.status === 'won') { curWin++; curLoss = 0; if (curWin > winStreak) winStreak = curWin; }
    else { curLoss++; curWin = 0; if (curLoss > lossStreak) lossStreak = curLoss; }
  });

  return {
    total: betsArr.length, won: won.length, lost: lost.length,
    pending: pending.length, cancelled: cancelled.length,
    totalStake, grossProfit, grossLoss, netProfit,
    roi, winRate, avgOdds, avgStake, biggestWin, biggestLoss,
    winStreak, lossStreak
  };
}

function calcTotalCapital() {
  // Base bankroll + net profit
  const stats = calcStats(STATE.bets);
  return STATE.settings.bankroll + stats.netProfit;
}

function calcActiveValue() {
  return STATE.bets.filter(b => b.status === 'pending').reduce((s, b) => s + (b.amount || 0), 0);
}

function calcTimeProfits() {
  const now = new Date();
  const todayStr = today();
  const weekAgo = new Date(now - 7 * 86400000);
  const monthAgo = new Date(now - 30 * 86400000);
  const yearAgo = new Date(now - 365 * 86400000);

  function profitFor(bets) {
    const won = bets.filter(b => b.status === 'won');
    const lost = bets.filter(b => b.status === 'lost');
    return won.reduce((s, b) => s + ((b.amount * b.odds) - b.amount - (b.commission || 0)), 0)
      - lost.reduce((s, b) => s + (b.amount || 0), 0);
  }

  const todayBets = STATE.bets.filter(b => b.matchDate === todayStr || b.createdAt?.startsWith(todayStr));
  const weekBets = STATE.bets.filter(b => new Date(b.createdAt) >= weekAgo);
  const monthBets = STATE.bets.filter(b => new Date(b.createdAt) >= monthAgo);
  const yearBets = STATE.bets.filter(b => new Date(b.createdAt) >= yearAgo);

  return {
    today: profitFor(todayBets),
    week: profitFor(weekBets),
    month: profitFor(monthBets),
    year: profitFor(yearBets),
  };
}

// ============================================================
// DASHBOARD
// ============================================================
function refreshDashboard() {
  const stats = calcStats(STATE.bets);
  const capital = calcTotalCapital();
  const activeVal = calcActiveValue();
  const times = calcTimeProfits();

  $('dash-total-capital').textContent = fmtNum(capital);
  $('dash-currency').textContent = STATE.settings.currency === 'dollar' ? 'دلار' : 'تومان';

  const netInd = $('dash-net-profit-indicator');
  netInd.textContent = (stats.netProfit >= 0 ? '+' : '') + fmtNum(stats.netProfit) + ' سود خالص';
  netInd.className = `balance-change ${stats.netProfit >= 0 ? 'positive' : 'negative'}`;

  $('dash-roi').textContent = fmtNum(stats.roi, 1) + '٪';
  $('dash-win-rate').textContent = fmtNum(stats.winRate, 1) + '٪';
  $('dash-total-bets').textContent = fa(stats.total);
  $('dash-pending').textContent = fa(stats.pending);

  $('dash-remaining').textContent = fmtNum(capital - activeVal);
  $('dash-active-value').textContent = fmtNum(activeVal);
  $('dash-total-profit').textContent = fmtNum(stats.grossProfit);
  $('dash-total-loss').textContent = fmtNum(stats.grossLoss);

  $('dash-today').textContent = (times.today >= 0 ? '+' : '') + fmtNum(times.today);
  $('dash-week').textContent = (times.week >= 0 ? '+' : '') + fmtNum(times.week);
  $('dash-month').textContent = (times.month >= 0 ? '+' : '') + fmtNum(times.month);
  $('dash-year').textContent = (times.year >= 0 ? '+' : '') + fmtNum(times.year);

  $('dash-won').textContent = fa(stats.won);
  $('dash-lost').textContent = fa(stats.lost);
  $('dash-pending2').textContent = fa(stats.pending);
  $('dash-cancelled').textContent = fa(stats.cancelled);

  renderRecentBets();
  drawMonthlyChart();
  drawCapitalChart();
  updateMenuBalance();

  // Color time values
  ['dash-today','dash-week','dash-month','dash-year'].forEach((id, i) => {
    const val = [times.today, times.week, times.month, times.year][i];
    const el = $(id);
    if (el) el.style.color = val >= 0 ? 'var(--green)' : 'var(--red)';
  });
}

function renderRecentBets() {
  const list = $('recent-bets-list');
  if (!list) return;
  const recent = [...STATE.bets].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 5);
  if (recent.length === 0) {
    list.innerHTML = emptyState('هنوز شرط‌بندی‌ای ثبت نشده', 'اولین شرط خود را اضافه کنید');
    return;
  }
  list.innerHTML = recent.map(b => betCardHTML(b)).join('');
}

// ============================================================
// SPORT PAGES
// ============================================================
function renderSportBets(sport) {
  const sportBets = STATE.bets.filter(b => b.sport === sport);
  const stats = calcStats(sportBets);

  $(`${sport}-total`).textContent = fa(stats.total);
  $(`${sport}-won`).textContent = fa(stats.won);
  $(`${sport}-roi`).textContent = fmtNum(stats.roi, 1) + '٪';

  const page = $(`page-${sport}`);
  const list = $(`${sport}-bets-list`);
  if (!list) return;

  const filterBtn = page.querySelector('.filter-btn.active');
  const filter = filterBtn ? filterBtn.getAttribute('data-filter') : 'all';
  const filtered = filter === 'all' ? sportBets : sportBets.filter(b => b.status === filter);

  if (filtered.length === 0) {
    list.innerHTML = emptyState(`هنوز شرط ${sport === 'football' ? 'فوتبال' : 'والیبال'} ندارید`, 'با کلیک روی + شرط جدید اضافه کنید');
    return;
  }
  list.innerHTML = filtered.map(b => betCardHTML(b)).join('');
}

window.filterBets = function(sport, filter, btn) {
  const page = $(`page-${sport}`);
  page.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderSportBets(sport);
};

// ============================================================
// ALL BETS PAGE
// ============================================================
function renderAllBets() {
  const list = $('all-bets-list');
  if (!list) return;
  let bets = [...STATE.bets];

  // Apply filter
  const filter = STATE.ui.betFilter;
  const search = STATE.ui.betSearch.toLowerCase();

  if (filter === 'football') bets = bets.filter(b => b.sport === 'football');
  else if (filter === 'volleyball') bets = bets.filter(b => b.sport === 'volleyball');
  else if (['won','lost','pending','cancelled'].includes(filter)) bets = bets.filter(b => b.status === filter);
  else if (filter === 'today') bets = bets.filter(b => b.matchDate === today() || b.createdAt?.startsWith(today()));
  else if (filter === 'week') { const w = new Date(Date.now() - 7*86400000); bets = bets.filter(b => new Date(b.createdAt) >= w); }
  else if (filter === 'month') { const m = new Date(Date.now() - 30*86400000); bets = bets.filter(b => new Date(b.createdAt) >= m); }

  if (search) {
    bets = bets.filter(b =>
      b.match?.toLowerCase().includes(search) ||
      b.selection?.toLowerCase().includes(search) ||
      b.notes?.toLowerCase().includes(search)
    );
  }

  bets.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  if (bets.length === 0) {
    list.innerHTML = emptyState('شرط‌بندی یافت نشد', 'فیلترها را تغییر دهید');
    return;
  }
  list.innerHTML = bets.map(b => betCardHTML(b)).join('');
}

window.applyBetFilter = function(filter, btn) {
  document.querySelectorAll('#page-bets .filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  STATE.ui.betFilter = filter;
  renderAllBets();
};

window.searchBets = function() {
  STATE.ui.betSearch = $('search-input').value;
  renderAllBets();
};

// ============================================================
// BET CARD HTML
// ============================================================
function betCardHTML(b) {
  const sportEmoji = b.sport === 'football' ? '⚽' : '🏐';
  const statusLabels = { won: 'برنده', lost: 'بازنده', pending: 'انتظار', cancelled: 'لغو' };
  const profit = b.status === 'won' ? (b.amount * b.odds) - b.amount - (b.commission || 0) : b.status === 'lost' ? -b.amount : 0;
  const profitClass = profit > 0 ? 'positive' : profit < 0 ? 'negative' : '';
  const profitStr = b.status === 'pending' ? fmtNum(b.amount * b.odds - b.amount) : (profit >= 0 ? '+' : '') + fmtNum(profit);

  return `
  <div class="bet-card ${b.status}" onclick="showBetDetail('${b.id}')">
    <div class="bet-card-top">
      <div>
        <div class="bet-match-name">${b.match || 'مسابقه ناشناس'}</div>
        <div class="bet-selection">${b.type === 'parlay' ? `ترکیبی (${(b.legs||[]).length} مسابقه)` : (b.selection || '')}</div>
      </div>
      <span class="bet-status-badge ${b.status}">${statusLabels[b.status] || b.status}</span>
    </div>
    <div class="bet-card-bottom">
      <div class="bet-info-row">
        <span class="bet-sport-tag">${sportEmoji} ${b.sport === 'football' ? 'فوتبال' : 'والیبال'}</span>
        <span class="bet-odds">×${b.odds}</span>
        <span class="bet-date">${b.matchDate || ''}</span>
      </div>
      <div>
        <div class="bet-amount">${fmtNum(b.amount)}</div>
        <div class="bet-profit ${profitClass}">${b.status !== 'pending' ? profitStr : '⏳ ' + profitStr}</div>
      </div>
    </div>
    <div class="bet-card-actions" onclick="event.stopPropagation()">
      ${b.status === 'pending' ? `
        <button class="bet-action-btn won-btn" onclick="updateBetStatus('${b.id}','won')">✅ برنده</button>
        <button class="bet-action-btn lost-btn" onclick="updateBetStatus('${b.id}','lost')">❌ بازنده</button>
        <button class="bet-action-btn" onclick="updateBetStatus('${b.id}','cancelled')">🚫 لغو</button>
      ` : `
        <button class="bet-action-btn" onclick="updateBetStatus('${b.id}','pending')">↩️ بازگردانی</button>
      `}
      <button class="bet-action-btn" onclick="editBet('${b.id}')">✏️ ویرایش</button>
      <button class="bet-action-btn del-btn" onclick="deleteBet('${b.id}')">🗑️</button>
    </div>
  </div>`;
}

function emptyState(title, sub) {
  return `<div class="empty-state"><div class="empty-state-icon">📭</div><h4>${title}</h4><p>${sub}</p></div>`;
}

// ============================================================
// BET DETAIL
// ============================================================
window.showBetDetail = function(id) {
  const b = STATE.bets.find(x => x.id === id);
  if (!b) return;
  const statusLabels = { won: '✅ برنده', lost: '❌ بازنده', pending: '⏳ در انتظار', cancelled: '🚫 لغو شده' };
  const profit = b.status === 'won' ? (b.amount * b.odds) - b.amount - (b.commission || 0) : b.status === 'lost' ? -b.amount : 0;
  const wallet = STATE.wallets.find(w => w.id === b.walletId);

  $('bet-detail-content').innerHTML = `
    <div class="detail-row"><span class="detail-label">مسابقه</span><span class="detail-value">${b.match}</span></div>
    <div class="detail-row"><span class="detail-label">ورزش</span><span class="detail-value">${b.sport === 'football' ? '⚽ فوتبال' : '🏐 والیبال'}</span></div>
    <div class="detail-row"><span class="detail-label">گزینه</span><span class="detail-value">${b.selection || '-'}</span></div>
    <div class="detail-row"><span class="detail-label">ضریب</span><span class="detail-value">${b.odds}</span></div>
    <div class="detail-row"><span class="detail-label">مبلغ</span><span class="detail-value">${fmtNum(b.amount)}</span></div>
    <div class="detail-row"><span class="detail-label">کمیسیون</span><span class="detail-value">${fmtNum(b.commission || 0)}</span></div>
    <div class="detail-row"><span class="detail-label">سود احتمالی</span><span class="detail-value" style="color:var(--green)">${fmtNum((b.amount * b.odds) - b.amount)}</span></div>
    ${b.status !== 'pending' ? `<div class="detail-row"><span class="detail-label">سود/ضرر واقعی</span><span class="detail-value" style="color:${profit>=0?'var(--green)':'var(--red)'}">${(profit>=0?'+':'')+fmtNum(profit)}</span></div>` : ''}
    <div class="detail-row"><span class="detail-label">وضعیت</span><span class="detail-value">${statusLabels[b.status]}</span></div>
    <div class="detail-row"><span class="detail-label">کیف پول</span><span class="detail-value">${wallet ? wallet.name : '-'}</span></div>
    <div class="detail-row"><span class="detail-label">ارز</span><span class="detail-value">${b.currency === 'dollar' ? 'دلار' : 'تومان'}</span></div>
    <div class="detail-row"><span class="detail-label">تاریخ مسابقه</span><span class="detail-value">${b.matchDate || '-'}</span></div>
    <div class="detail-row"><span class="detail-label">ثبت شده</span><span class="detail-value">${b.createdAt?.split('T')[0] || '-'}</span></div>
    <div class="detail-row"><span class="detail-label">آخرین ویرایش</span><span class="detail-value">${b.updatedAt?.split('T')[0] || '-'}</span></div>
    ${b.notes ? `<div class="detail-row"><span class="detail-label">یادداشت</span><span class="detail-value">${b.notes}</span></div>` : ''}
    <div class="detail-actions">
      ${b.status === 'pending' ? `
        <button class="btn-primary" onclick="updateBetStatus('${b.id}','won');closeBetDetailModal()">✅ برنده</button>
        <button class="btn-secondary" onclick="updateBetStatus('${b.id}','lost');closeBetDetailModal()">❌ بازنده</button>
      ` : `
        <button class="btn-secondary" onclick="updateBetStatus('${b.id}','pending');closeBetDetailModal()">↩️ بازگردانی</button>
      `}
      <button class="btn-secondary" onclick="closeBetDetailModal();editBet('${b.id}')">✏️ ویرایش</button>
    </div>
  `;
  $('bet-detail-modal').classList.remove('hidden');
};

window.closeBetDetailModal = function() {
  $('bet-detail-modal').classList.add('hidden');
};

// ============================================================
// ADD / EDIT BET MODAL
// ============================================================
let parlayLegs = [];

window.openAddBet = function(sport) {
  resetBetForm();
  if (sport) $('bet-sport').value = sport;
  $('bet-edit-id').value = '';
  $('bet-modal-title').textContent = 'افزودن شرط‌بندی';
  $('bet-date').value = today();
  populateWalletSelect();
  $('bet-modal').classList.remove('hidden');
};

function resetBetForm() {
  ['bet-match','bet-selection','bet-odds','bet-amount','bet-notes','bet-commission','bet-edit-id'].forEach(id => {
    const el = $(id); if (el) el.value = '';
  });
  $('bet-type').value = 'single';
  $('bet-currency').value = STATE.settings.currency;
  $('risk-warning').classList.add('hidden');
  $('dollar-conv-area').classList.add('hidden');
  $('potential-win-display').textContent = '۰';
  parlayLegs = [];
  onBetTypeChange();
}

window.closeBetModal = function() {
  $('bet-modal').classList.add('hidden');
};

window.onBetTypeChange = function() {
  const type = $('bet-type').value;
  $('single-bet-fields').style.display = type === 'single' ? 'block' : 'none';
  $('parlay-fields').style.display = type === 'parlay' ? 'block' : 'none';
  if (type === 'parlay' && parlayLegs.length === 0) { parlayLegs = []; addParlayLeg(); addParlayLeg(); }
  renderParlayLegs();
};

window.onSportChange = function() {/* Future: could filter matches */};

window.addParlayLeg = function() {
  parlayLegs.push({ match: '', selection: '', odds: '' });
  renderParlayLegs();
};

function renderParlayLegs() {
  const c = $('parlay-legs-container');
  if (!c) return;
  c.innerHTML = parlayLegs.map((leg, i) => `
    <div class="parlay-leg">
      <div class="parlay-leg-header">
        <span class="parlay-leg-num">مسابقه ${fa(i+1)}</span>
        <button class="parlay-leg-remove" onclick="removeParlayLeg(${i})">×</button>
      </div>
      <div class="parlay-leg-inputs">
        <input class="input-field" placeholder="نام مسابقه" value="${leg.match}" oninput="parlayLegs[${i}].match=this.value" />
        <input class="input-field" placeholder="گزینه" value="${leg.selection}" oninput="parlayLegs[${i}].selection=this.value" />
        <input class="input-field" type="number" placeholder="ضریب" value="${leg.odds}" oninput="parlayLegs[${i}].odds=this.value;calcCombinedOdds()" />
      </div>
    </div>
  `).join('');
  calcCombinedOdds();
}

window.removeParlayLeg = function(i) {
  parlayLegs.splice(i, 1);
  renderParlayLegs();
};

function calcCombinedOdds() {
  const combined = parlayLegs.reduce((acc, l) => acc * (parseFloat(l.odds) || 1), 1);
  $('combined-odds') && ($('combined-odds').textContent = fmtNum(combined, 2));
  calcParlayWin();
}

window.calcParlayWin = function() {
  const amount = parseFloat($('parlay-amount').value) || 0;
  const combined = parlayLegs.reduce((acc, l) => acc * (parseFloat(l.odds) || 1), 1);
  const win = amount * combined - amount;
  $('potential-win-display') && ($('potential-win-display').textContent = fmtNum(win));
};

window.calcPotentialWin = function() {
  const odds = parseFloat($('bet-odds').value) || 0;
  const amount = parseFloat($('bet-amount').value) || 0;
  const comm = parseFloat($('bet-commission').value) || 0;
  const win = (amount * odds) - amount - comm;
  $('potential-win-display') && ($('potential-win-display').textContent = fmtNum(Math.max(0, win)));
  checkRisk(amount);
};

function checkRisk(amount) {
  if (!STATE.settings.riskEnabled) return;
  const capital = calcTotalCapital();
  const maxRisk = (capital * STATE.settings.riskPercent) / 100;
  const warn = $('risk-warning');
  if (amount > maxRisk) {
    $('risk-warning-text').textContent = `⚠️ مبلغ از حد ریسک مجاز (${fmtNum(maxRisk)} تومان) تجاوز می‌کند!`;
    warn.classList.remove('hidden');
  } else {
    warn.classList.add('hidden');
  }
}

window.onBetCurrencyChange = function() {
  const cur = $('bet-currency').value;
  $('dollar-conv-area').classList.toggle('hidden', cur !== 'dollar');
};

window.calcDollarConv = function() {
  const rate = parseFloat($('dollar-rate').value) || STATE.settings.dollarRate;
  const amount = parseFloat($('bet-amount').value) || 0;
  const toman = amount * rate;
  $('dollar-conv-result').textContent = `معادل: ${fmtNum(toman)} تومان`;
};

function populateWalletSelect() {
  const sel = $('bet-wallet');
  if (!sel) return;
  sel.innerHTML = STATE.wallets.map(w => `<option value="${w.id}">${w.name}</option>`).join('');
}

window.saveBet = function() {
  const type = $('bet-type').value;
  const editId = $('bet-edit-id').value;

  let betData = {
    id: editId || genId(),
    sport: $('bet-sport').value,
    type,
    currency: $('bet-currency').value,
    walletId: $('bet-wallet').value,
    matchDate: $('bet-date').value,
    notes: $('bet-notes').value,
    commission: parseFloat($('bet-commission').value) || 0,
    status: 'pending',
    createdAt: editId ? (STATE.bets.find(b => b.id === editId)?.createdAt || now()) : now(),
    updatedAt: now(),
  };

  if (type === 'single') {
    const match = $('bet-match').value.trim();
    const selection = $('bet-selection').value.trim();
    const odds = parseFloat($('bet-odds').value);
    const amount = parseFloat($('bet-amount').value);
    if (!match) { showToast('نام مسابقه را وارد کنید', 'error'); return; }
    if (!odds || odds < 1) { showToast('ضریب باید بیشتر از ۱ باشد', 'error'); return; }
    if (!amount || amount <= 0) { showToast('مبلغ را وارد کنید', 'error'); return; }
    Object.assign(betData, { match, selection, odds, amount });
    // Dollar conversion
    if (betData.currency === 'dollar') {
      const rate = parseFloat($('dollar-rate').value) || STATE.settings.dollarRate;
      betData.dollarRate = rate;
      betData.amountToman = amount * rate;
    }
  } else {
    const amount = parseFloat($('parlay-amount').value);
    if (!amount || amount <= 0) { showToast('مبلغ کل را وارد کنید', 'error'); return; }
    if (parlayLegs.length < 2) { showToast('حداقل ۲ مسابقه لازم است', 'error'); return; }
    const combined = parlayLegs.reduce((acc, l) => acc * (parseFloat(l.odds) || 1), 1);
    const firstMatch = parlayLegs[0]?.match || 'ترکیبی';
    Object.assign(betData, { match: firstMatch, legs: [...parlayLegs], odds: parseFloat(combined.toFixed(2)), amount });
  }

  if (editId) {
    const idx = STATE.bets.findIndex(b => b.id === editId);
    if (idx !== -1) {
      betData.status = STATE.bets[idx].status; // preserve status on edit
      STATE.bets[idx] = betData;
    }
  } else {
    STATE.bets.push(betData);
  }

  saveAll();
  closeBetModal();
  showToast(editId ? 'شرط‌بندی ویرایش شد' : 'شرط‌بندی ثبت شد ✓', 'success');
  refreshPage(STATE.ui.currentPage);
};

window.editBet = function(id) {
  const b = STATE.bets.find(x => x.id === id);
  if (!b) return;
  openAddBet();
  $('bet-edit-id').value = b.id;
  $('bet-modal-title').textContent = 'ویرایش شرط‌بندی';
  $('bet-sport').value = b.sport;
  $('bet-type').value = b.type || 'single';
  $('bet-currency').value = b.currency || 'toman';
  $('bet-date').value = b.matchDate || today();
  $('bet-notes').value = b.notes || '';
  $('bet-commission').value = b.commission || '';
  if (b.type === 'parlay') {
    parlayLegs = [...(b.legs || [])];
    onBetTypeChange();
    $('parlay-amount').value = b.amount;
  } else {
    $('bet-match').value = b.match || '';
    $('bet-selection').value = b.selection || '';
    $('bet-odds').value = b.odds || '';
    $('bet-amount').value = b.amount || '';
  }
  populateWalletSelect();
  $('bet-wallet').value = b.walletId || '';
  calcPotentialWin();
};

window.updateBetStatus = function(id, status) {
  const bet = STATE.bets.find(b => b.id === id);
  if (!bet) return;
  bet.status = status;
  bet.updatedAt = now();

  // Update wallet balance on win
  if (status === 'won') {
    const profit = (bet.amount * bet.odds) - bet.amount - (bet.commission || 0);
    const wallet = STATE.wallets.find(w => w.id === bet.walletId);
    if (wallet) wallet.balance += profit;
  }
  if (status === 'lost') {
    const wallet = STATE.wallets.find(w => w.id === bet.walletId);
    if (wallet) wallet.balance -= bet.amount;
  }

  saveAll();
  const msgs = { won: '🎉 برنده شدید!', lost: 'شرط را باختید', pending: 'بازگردانی شد', cancelled: 'لغو شد' };
  showToast(msgs[status] || 'بروزرسانی شد', status === 'won' ? 'success' : 'info');
  refreshPage(STATE.ui.currentPage);
};

window.deleteBet = function(id) {
  if (!confirm('آیا مطمئنید؟')) return;
  STATE.bets = STATE.bets.filter(b => b.id !== id);
  saveAll();
  showToast('شرط‌بندی حذف شد', 'info');
  refreshPage(STATE.ui.currentPage);
};

// ============================================================
// WALLETS
// ============================================================
function renderWallets() {
  const list = $('wallets-list');
  if (!list) return;
  if (STATE.wallets.length === 0) {
    list.innerHTML = emptyState('کیف پولی ندارید', 'با کلیک روی دکمه بالا کیف پول اضافه کنید');
    return;
  }
  list.innerHTML = STATE.wallets.map(w => walletCardHTML(w)).join('');
}

function walletCardHTML(w) {
  const walletBets = STATE.bets.filter(b => b.walletId === w.id);
  const stats = calcStats(walletBets);
  return `
  <div class="wallet-card">
    <div class="wallet-card-top">
      <div class="wallet-name">👛 ${w.name}</div>
      <span class="wallet-currency-tag">${w.currency === 'dollar' ? 'دلار' : 'تومان'}</span>
    </div>
    <div class="wallet-balance-main">${fmtNum(w.balance)}</div>
    <div class="wallet-balance-sub">${w.currency === 'dollar' ? 'دلار' : 'تومان'}</div>
    <div class="wallet-stats">
      <div class="wallet-stat"><div class="wallet-stat-value" style="color:var(--green)">${fmtNum(stats.grossProfit)}</div><div class="wallet-stat-label">سود</div></div>
      <div class="wallet-stat"><div class="wallet-stat-value" style="color:var(--red)">${fmtNum(stats.grossLoss)}</div><div class="wallet-stat-label">ضرر</div></div>
      <div class="wallet-stat"><div class="wallet-stat-value" style="color:var(--accent)">${fmtNum(stats.roi,1)}٪</div><div class="wallet-stat-label">ROI</div></div>
    </div>
    <div class="wallet-actions">
      <button class="wallet-btn" onclick="addWalletFunds('${w.id}')">+ واریز</button>
      <button class="wallet-btn" onclick="editWallet('${w.id}')">✏️ ویرایش</button>
      <button class="wallet-btn del-btn" onclick="deleteWallet('${w.id}')">🗑️</button>
    </div>
  </div>`;
}

window.openAddWalletModal = function() {
  $('wallet-name-input').value = '';
  $('wallet-balance-input').value = '';
  $('wallet-edit-id').value = '';
  $('wallet-modal').classList.remove('hidden');
};
window.closeWalletModal = function() {
  $('wallet-modal').classList.add('hidden');
};

window.saveWallet = function() {
  const name = $('wallet-name-input').value.trim();
  const bal = parseFloat($('wallet-balance-input').value) || 0;
  const cur = $('wallet-currency-input').value;
  const editId = $('wallet-edit-id').value;
  if (!name) { showToast('نام کیف پول را وارد کنید', 'error'); return; }
  if (editId) {
    const w = STATE.wallets.find(x => x.id === editId);
    if (w) { w.name = name; w.balance = bal; w.currency = cur; }
  } else {
    STATE.wallets.push({ id: genId(), name, balance: bal, currency: cur, createdAt: now() });
  }
  saveAll();
  closeWalletModal();
  renderWallets();
  showToast('کیف پول ذخیره شد ✓', 'success');
};

window.editWallet = function(id) {
  const w = STATE.wallets.find(x => x.id === id);
  if (!w) return;
  $('wallet-name-input').value = w.name;
  $('wallet-balance-input').value = w.balance;
  $('wallet-currency-input').value = w.currency;
  $('wallet-edit-id').value = w.id;
  $('wallet-modal').classList.remove('hidden');
};

window.deleteWallet = function(id) {
  if (!confirm('آیا مطمئنید؟ شرط‌های مرتبط بدون کیف پول می‌مانند.')) return;
  STATE.wallets = STATE.wallets.filter(w => w.id !== id);
  saveAll();
  renderWallets();
  showToast('کیف پول حذف شد', 'info');
};

window.addWalletFunds = function(id) {
  const amount = parseFloat(prompt('مقدار واریز:'));
  if (!amount || amount <= 0) return;
  const w = STATE.wallets.find(x => x.id === id);
  if (w) { w.balance += amount; saveAll(); renderWallets(); showToast('واریز انجام شد ✓', 'success'); }
};

window.openTransferModal = function() {
  const sel1 = $('transfer-from');
  const sel2 = $('transfer-to');
  const opts = STATE.wallets.map(w => `<option value="${w.id}">${w.name}</option>`).join('');
  sel1.innerHTML = opts;
  sel2.innerHTML = opts;
  $('transfer-amount').value = '';
  $('transfer-modal').classList.remove('hidden');
};
window.closeTransferModal = function() {
  $('transfer-modal').classList.add('hidden');
};

window.executeTransfer = function() {
  const fromId = $('transfer-from').value;
  const toId = $('transfer-to').value;
  const amount = parseFloat($('transfer-amount').value);
  if (fromId === toId) { showToast('کیف‌های مبدا و مقصد یکی هستند', 'error'); return; }
  if (!amount || amount <= 0) { showToast('مبلغ را وارد کنید', 'error'); return; }
  const from = STATE.wallets.find(w => w.id === fromId);
  const to = STATE.wallets.find(w => w.id === toId);
  if (!from || !to) return;
  if (from.balance < amount) { showToast('موجودی کافی نیست', 'error'); return; }
  from.balance -= amount;
  to.balance += amount;
  saveAll();
  closeTransferModal();
  renderWallets();
  showToast(`انتقال ${fmtNum(amount)} انجام شد ✓`, 'success');
};

// ============================================================
// ANALYTICS
// ============================================================
function refreshAnalytics() {
  const stats = calcStats(STATE.bets);
  const footballStats = calcStats(STATE.bets.filter(b => b.sport === 'football'));
  const volleyballStats = calcStats(STATE.bets.filter(b => b.sport === 'volleyball'));

  $('an-roi').textContent = fmtNum(stats.roi, 1) + '٪';
  $('an-winrate').textContent = fmtNum(stats.winRate, 1) + '٪';
  $('an-avg-odds').textContent = fmtNum(stats.avgOdds, 2);
  $('an-avg-stake').textContent = fmtNum(stats.avgStake);
  $('an-biggest-win').textContent = fmtNum(stats.biggestWin);
  $('an-biggest-loss').textContent = fmtNum(stats.biggestLoss);
  $('an-win-streak').textContent = fa(stats.winStreak);
  $('an-loss-streak').textContent = fa(stats.lossStreak);
  $('an-gross-profit').textContent = fmtNum(stats.grossProfit);
  $('an-gross-loss').textContent = fmtNum(stats.grossLoss);

  $('sp-football-bets').textContent = fa(footballStats.total);
  $('sp-football-won').textContent = fa(footballStats.won);
  $('sp-football-roi').textContent = fmtNum(footballStats.roi, 1) + '٪';
  $('sp-volleyball-bets').textContent = fa(volleyballStats.total);
  $('sp-volleyball-won').textContent = fa(volleyballStats.won);
  $('sp-volleyball-roi').textContent = fmtNum(volleyballStats.roi, 1) + '٪';

  drawWinLossChart();
}

// ============================================================
// CHARTS (Canvas)
// ============================================================
function drawMonthlyChart() {
  const canvas = $('monthly-chart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  canvas.width = canvas.offsetWidth;
  canvas.height = 200;
  const W = canvas.width, H = canvas.height;

  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(); d.setMonth(d.getMonth() - i);
    months.push({ label: d.toLocaleString('fa-IR', { month: 'short' }), year: d.getFullYear(), month: d.getMonth() });
  }

  const data = months.map(m => {
    const bets = STATE.bets.filter(b => {
      const d = new Date(b.createdAt);
      return d.getMonth() === m.month && d.getFullYear() === m.year;
    });
    const s = calcStats(bets);
    return s.netProfit;
  });

  const maxVal = Math.max(...data.map(Math.abs), 1);
  const pad = { top: 20, bottom: 40, left: 10, right: 10 };
  const bw = (W - pad.left - pad.right) / months.length;
  const midY = H / 2;

  ctx.clearRect(0, 0, W, H);

  // Grid lines
  ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--border').trim() || 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 1;
  [0.25, 0.5, 0.75].forEach(f => {
    ctx.beginPath(); ctx.moveTo(pad.left, pad.top + (H - pad.top - pad.bottom) * f); ctx.lineTo(W - pad.right, pad.top + (H - pad.top - pad.bottom) * f); ctx.stroke();
  });

  // Bars
  const chartH = H - pad.top - pad.bottom;
  data.forEach((val, i) => {
    const x = pad.left + i * bw + bw * 0.15;
    const bWidth = bw * 0.7;
    const barH = Math.abs(val) / maxVal * (chartH / 2 - 4);
    const color = val >= 0 ? 'rgba(48,217,128,0.8)' : 'rgba(255,77,106,0.8)';
    ctx.fillStyle = color;
    if (val >= 0) {
      ctx.beginPath();
      ctx.roundRect(x, midY - barH, bWidth, barH, [4, 4, 0, 0]);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.roundRect(x, midY, bWidth, barH, [0, 0, 4, 4]);
      ctx.fill();
    }
    // Label
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--text-muted').trim() || '#4a5a7a';
    ctx.font = `10px Vazirmatn`;
    ctx.textAlign = 'center';
    ctx.fillText(months[i].label, x + bWidth / 2, H - 8);
  });

  // Center line
  ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--border-light').trim() || 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(pad.left, midY); ctx.lineTo(W - pad.right, midY); ctx.stroke();
}

function drawCapitalChart() {
  const canvas = $('capital-chart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  canvas.width = canvas.offsetWidth;
  canvas.height = 180;
  const W = canvas.width, H = canvas.height;
  const pad = { top: 20, bottom: 30, left: 10, right: 10 };

  const sortedBets = [...STATE.bets].filter(b => b.status === 'won' || b.status === 'lost').sort((a, b) => new Date(a.updatedAt || a.createdAt) - new Date(b.updatedAt || b.createdAt));

  let capital = STATE.settings.bankroll;
  const points = [{ x: 0, y: capital }];
  sortedBets.forEach(b => {
    if (b.status === 'won') capital += (b.amount * b.odds) - b.amount - (b.commission || 0);
    else if (b.status === 'lost') capital -= b.amount;
    points.push({ x: points.length, y: capital });
  });

  if (points.length < 2) {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--text-muted').trim();
    ctx.font = '12px Vazirmatn';
    ctx.textAlign = 'center';
    ctx.fillText('داده‌ای برای نمایش وجود ندارد', W / 2, H / 2);
    return;
  }

  const minY = Math.min(...points.map(p => p.y));
  const maxY = Math.max(...points.map(p => p.y));
  const rangeY = maxY - minY || 1;
  const chartW = W - pad.left - pad.right;
  const chartH = H - pad.top - pad.bottom;

  const toCanvas = (p, i) => ({
    x: pad.left + (i / (points.length - 1)) * chartW,
    y: pad.top + chartH - ((p.y - minY) / rangeY) * chartH
  });

  ctx.clearRect(0, 0, W, H);

  // Gradient fill
  const first = toCanvas(points[0], 0);
  const last = toCanvas(points[points.length - 1], points.length - 1);
  const isPositive = last.y < first.y;
  const grad = ctx.createLinearGradient(0, pad.top, 0, H - pad.bottom);
  grad.addColorStop(0, isPositive ? 'rgba(48,217,128,0.25)' : 'rgba(255,77,106,0.25)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');

  ctx.beginPath();
  ctx.moveTo(first.x, H - pad.bottom);
  points.forEach((p, i) => { const c = toCanvas(p, i); ctx.lineTo(c.x, c.y); });
  ctx.lineTo(last.x, H - pad.bottom);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Line
  ctx.beginPath();
  points.forEach((p, i) => {
    const c = toCanvas(p, i);
    i === 0 ? ctx.moveTo(c.x, c.y) : ctx.lineTo(c.x, c.y);
  });
  ctx.strokeStyle = isPositive ? 'rgba(48,217,128,1)' : 'rgba(255,77,106,1)';
  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function drawWinLossChart() {
  const canvas = $('winloss-chart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  canvas.width = canvas.offsetWidth;
  canvas.height = 220;
  const W = canvas.width, H = canvas.height;
  const cx = W / 2, cy = H / 2 - 10;
  const r = Math.min(W, H) * 0.35;

  const stats = calcStats(STATE.bets);
  const won = stats.won;
  const lost = stats.lost;
  const pending = stats.pending;
  const total = won + lost + pending || 1;

  ctx.clearRect(0, 0, W, H);

  const slices = [
    { value: won, color: 'rgba(48,217,128,0.9)', label: `برنده: ${fa(won)}` },
    { value: lost, color: 'rgba(255,77,106,0.9)', label: `بازنده: ${fa(lost)}` },
    { value: pending, color: 'rgba(255,209,102,0.9)', label: `انتظار: ${fa(pending)}` },
  ].filter(s => s.value > 0);

  if (slices.length === 0) {
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--text-muted').trim();
    ctx.font = '12px Vazirmatn';
    ctx.textAlign = 'center';
    ctx.fillText('هنوز داده‌ای ندارید', W / 2, H / 2);
    return;
  }

  let startAngle = -Math.PI / 2;
  slices.forEach(s => {
    const angle = (s.value / total) * 2 * Math.PI;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, startAngle, startAngle + angle);
    ctx.closePath();
    ctx.fillStyle = s.color;
    ctx.fill();
    startAngle += angle;
  });

  // Center hole
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.55, 0, 2 * Math.PI);
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--bg-card').trim() || '#131829';
  ctx.fill();

  // Center text
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--text-primary').trim();
  ctx.font = `bold ${r * 0.3}px Vazirmatn`;
  ctx.textAlign = 'center';
  ctx.fillText(fa(total), cx, cy + 4);
  ctx.font = `${r * 0.16}px Vazirmatn`;
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--text-secondary').trim();
  ctx.fillText('کل', cx, cy + r * 0.25);

  // Legend
  let lx = 10, ly = H - 30;
  slices.forEach(s => {
    ctx.beginPath(); ctx.arc(lx + 7, ly, 6, 0, 2 * Math.PI); ctx.fillStyle = s.color; ctx.fill();
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--text-secondary').trim();
    ctx.font = '11px Vazirmatn';
    ctx.textAlign = 'right';
    const textX = lx + 16 + ctx.measureText(s.label).width;
    ctx.fillText(s.label, textX, ly + 4);
    lx = textX + 20;
  });
}

// ============================================================
// REPORTS
// ============================================================
window.generateReport = function(type) {
  let bets = [...STATE.bets];
  let title = 'گزارش کامل';

  if (type === 'monthly') { const m = new Date(Date.now() - 30*86400000); bets = bets.filter(b => new Date(b.createdAt) >= m); title = 'گزارش ماهانه'; }
  else if (type === 'football') { bets = bets.filter(b => b.sport === 'football'); title = 'گزارش فوتبال'; }
  else if (type === 'volleyball') { bets = bets.filter(b => b.sport === 'volleyball'); title = 'گزارش والیبال'; }

  const stats = calcStats(bets);
  const statusLabels = { won: 'برنده', lost: 'بازنده', pending: 'انتظار', cancelled: 'لغو' };

  const html = `
    <div style="font-family:Vazirmatn,sans-serif;direction:rtl;text-align:right">
      <h2 style="color:var(--accent);margin-bottom:16px">${title}</h2>
      <p style="color:var(--text-secondary);margin-bottom:20px">تاریخ: ${new Date().toLocaleDateString('fa-IR')}</p>
      
      <h3 style="margin-bottom:12px;border-bottom:1px solid var(--border);padding-bottom:8px">خلاصه</h3>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:20px">
        <div>کل شرط‌ها: <strong>${fa(stats.total)}</strong></div>
        <div>برنده: <strong style="color:var(--green)">${fa(stats.won)}</strong></div>
        <div>بازنده: <strong style="color:var(--red)">${fa(stats.lost)}</strong></div>
        <div>ROI: <strong>${fmtNum(stats.roi,1)}٪</strong></div>
        <div>نرخ برد: <strong>${fmtNum(stats.winRate,1)}٪</strong></div>
        <div>سود خالص: <strong style="color:${stats.netProfit>=0?'var(--green)':'var(--red)'}">${fmtNum(stats.netProfit)}</strong></div>
      </div>

      <h3 style="margin-bottom:12px;border-bottom:1px solid var(--border);padding-bottom:8px">لیست شرط‌بندی‌ها</h3>
      <table style="width:100%;border-collapse:collapse;font-size:13px">
        <thead><tr style="background:var(--bg-card2)">
          <th style="padding:8px;text-align:right">مسابقه</th>
          <th style="padding:8px">ضریب</th>
          <th style="padding:8px">مبلغ</th>
          <th style="padding:8px">وضعیت</th>
          <th style="padding:8px">تاریخ</th>
        </tr></thead>
        <tbody>
          ${bets.sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt)).map(b => `
            <tr style="border-bottom:1px solid var(--border)">
              <td style="padding:8px">${b.match || '-'}</td>
              <td style="padding:8px;text-align:center">${b.odds}</td>
              <td style="padding:8px;text-align:center">${fmtNum(b.amount)}</td>
              <td style="padding:8px;text-align:center">${statusLabels[b.status]}</td>
              <td style="padding:8px;text-align:center">${b.matchDate || '-'}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;

  $('report-content').innerHTML = html;
  $('report-preview').classList.remove('hidden');
};

window.printReport = function() {
  $('print-area').innerHTML = $('report-content').innerHTML;
  window.print();
};

window.closeReport = function() {
  $('report-preview').classList.add('hidden');
};

// ============================================================
// SETTINGS
// ============================================================
function loadSettingsUI() {
  const toggle = $('theme-toggle-settings');
  if (toggle) toggle.checked = STATE.settings.theme === 'dark';

  const riskToggle = $('risk-toggle');
  if (riskToggle) riskToggle.checked = STATE.settings.riskEnabled;

  const riskPctItem = $('risk-percent-item');
  if (riskPctItem) riskPctItem.style.display = STATE.settings.riskEnabled ? 'flex' : 'none';

  const riskPct = $('risk-percent-input');
  if (riskPct) riskPct.value = STATE.settings.riskPercent;

  $('settings-bankroll-display') && ($('settings-bankroll-display').textContent = fmtNum(STATE.settings.bankroll));
  $('settings-currency-display') && ($('settings-currency-display').textContent = STATE.settings.currency === 'dollar' ? 'دلار' : 'تومان');
}

window.toggleThemeFromSettings = function(el) {
  STATE.settings.theme = el.checked ? 'dark' : 'light';
  applyTheme(STATE.settings.theme);
  saveAll();
};

function applyTheme(theme) {
  document.body.classList.toggle('dark-mode', theme === 'dark');
  document.body.classList.toggle('light-mode', theme !== 'dark');
  // Update charts after theme change
  setTimeout(() => {
    if (STATE.ui.currentPage === 'dashboard') { drawMonthlyChart(); drawCapitalChart(); }
    if (STATE.ui.currentPage === 'analytics') drawWinLossChart();
  }, 50);
}

window.toggleTheme = function() {
  STATE.settings.theme = STATE.settings.theme === 'dark' ? 'light' : 'dark';
  applyTheme(STATE.settings.theme);
  saveAll();
};

window.toggleRisk = function(el) {
  STATE.settings.riskEnabled = el.checked;
  const item = $('risk-percent-item');
  if (item) item.style.display = el.checked ? 'flex' : 'none';
  saveAll();
};

window.saveRiskSettings = function() {
  STATE.settings.riskPercent = parseFloat($('risk-percent-input').value) || 5;
  saveAll();
};

window.openChangePinModal = function() { $('pin-modal').classList.remove('hidden'); };
window.closePinModal = function() { $('pin-modal').classList.add('hidden'); };

window.changePin = function() {
  const curr = $('current-pin-input').value;
  const nw = $('new-pin-input').value;
  const conf = $('confirm-pin-input').value;
  if (curr !== STATE.settings.pin) { showToast('رمز فعلی اشتباه است', 'error'); return; }
  if (nw !== conf) { showToast('رمزهای جدید مطابقت ندارند', 'error'); return; }
  if (!/^\d+$/.test(nw) || nw.length < 4) { showToast('رمز باید عددی و حداقل ۴ رقم باشد', 'error'); return; }
  STATE.settings.pin = nw;
  STATE.settings.pinLength = nw.length;
  saveAll();
  closePinModal();
  showToast('رمز عبور تغییر کرد ✓', 'success');
};

window.openBankrollModal = function() {
  $('bankroll-edit-input').value = STATE.settings.bankroll;
  $('bankroll-modal').classList.remove('hidden');
};
window.closeBankrollModal = function() { $('bankroll-modal').classList.add('hidden'); };
window.saveBankroll = function() {
  const val = parseFloat($('bankroll-edit-input').value);
  if (!val || val <= 0) { showToast('مقدار صحیح وارد کنید', 'error'); return; }
  STATE.settings.bankroll = val;
  saveAll();
  closeBankrollModal();
  loadSettingsUI();
  showToast('بانکرول بروزرسانی شد ✓', 'success');
};

window.openCurrencyModal = function() {
  const cur = prompt('ارز پیش‌فرض: toman یا dollar');
  if (cur === 'toman' || cur === 'dollar') {
    STATE.settings.currency = cur;
    saveAll();
    loadSettingsUI();
    showToast('ارز تغییر کرد ✓', 'success');
  }
};

window.openApiModal = function() {
  $('api-key-input').value = STATE.settings.apiKey || '';
  $('api-endpoint-input').value = STATE.settings.apiEndpoint || '';
  $('api-modal').classList.remove('hidden');
};
window.closeApiModal = function() { $('api-modal').classList.add('hidden'); };
window.saveApiSettings = function() {
  STATE.settings.apiKey = $('api-key-input').value;
  STATE.settings.apiEndpoint = $('api-endpoint-input').value;
  saveAll();
  closeApiModal();
  showToast('تنظیمات API ذخیره شد ✓', 'success');
};

window.exportData = function() {
  const data = { bets: STATE.bets, wallets: STATE.wallets, settings: { ...STATE.settings, pin: '***' } };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `betmanager-backup-${today()}.json`;
  a.click();
  showToast('فایل دانلود شد ✓', 'success');
};

window.confirmResetApp = function() {
  if (!confirm('⚠️ تمام داده‌ها پاک می‌شوند! مطمئنید؟')) return;
  if (!confirm('آخرین تأیید: همه چیز پاک می‌شود!')) return;
  localStorage.clear();
  location.reload();
};

window.showNotifications = function() {
  showToast('اعلانی وجود ندارد', 'info');
};

// ============================================================
// WIZARD NEXT (step 1 is handled separately via pin pad)
// ============================================================
window.wizNext = wizNext;

// ============================================================
// HANDLE WIZARD STEP 1 → NEXT automatically on PIN confirm
// ============================================================

// ============================================================
// WINDOW RESIZE (redraw charts)
// ============================================================
window.addEventListener('resize', () => {
  if (STATE.ui.currentPage === 'dashboard') { drawMonthlyChart(); drawCapitalChart(); }
  if (STATE.ui.currentPage === 'analytics') drawWinLossChart();
});

// ============================================================
// PREVENT ZOOM ON DOUBLE TAP (iOS)
// ============================================================
let lastTap = 0;
document.addEventListener('touchend', e => {
  const now2 = Date.now();
  if (now2 - lastTap < 300) e.preventDefault();
  lastTap = now2;
}, { passive: false });

// ============================================================
// SERVICE WORKER REGISTRATION
// ============================================================
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').then(() => {
      console.log('SW registered');
    }).catch(e => console.log('SW error', e));
  });
}

// ============================================================
// ROUNDRECT POLYFILL
// ============================================================
if (!CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function(x, y, w, h, r) {
    if (w < 2 * r) r = w / 2;
    if (h < 2 * r) r = h / 2;
    const radii = Array.isArray(r) ? r : [r, r, r, r];
    this.beginPath();
    this.moveTo(x + radii[0], y);
    this.lineTo(x + w - radii[1], y);
    this.quadraticCurveTo(x + w, y, x + w, y + radii[1]);
    this.lineTo(x + w, y + h - radii[2]);
    this.quadraticCurveTo(x + w, y + h, x + w - radii[2], y + h);
    this.lineTo(x + radii[3], y + h);
    this.quadraticCurveTo(x, y + h, x, y + h - radii[3]);
    this.lineTo(x, y + radii[0]);
    this.quadraticCurveTo(x, y, x + radii[0], y);
    this.closePath();
    return this;
  };
}

console.log('BetManager Pro v1.0 loaded 🚀');
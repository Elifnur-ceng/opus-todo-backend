/* ════════════════════════════════════════════════════
   OPUS TODO — script.js  (Backend versiyonu)
   API_BASE değişkenini kendi sunucunuzun adresine göre ayarlayın
   ════════════════════════════════════════════════════ */

'use strict';

// ── Konfigürasyon ──────────────────────────────────────────────────────────
// Geliştirme: 'http://localhost:5000'
// Production: 'https://senin-sunucun.com' (Railway/Render vs.)
const API_BASE = window.location.origin; // Aynı sunucudan servis ediliyorsa bu çalışır

// ── CONSTANTS ─────────────────────────────────────────────────────────────

const CATS = [
  { id: 'personal',  name: 'Kişisel',   emoji: '🏠', color: '#6C63FF' },
  { id: 'work',      name: 'İş',        emoji: '💼', color: '#3BB5FF' },
  { id: 'health',    name: 'Sağlık',    emoji: '🏃', color: '#43D9A2' },
  { id: 'shopping',  name: 'Alışveriş', emoji: '🛒', color: '#FFBB5C' },
  { id: 'coding',    name: 'Kodlama',   emoji: '⌨️', color: '#A78BFA' },
  { id: 'finance',   name: 'Finans',    emoji: '💰', color: '#FF6584' },
  { id: 'education', name: 'Eğitim',    emoji: '📚', color: '#5CC4C9' },
  { id: 'fitness',   name: 'Fitness',   emoji: '🏋️', color: '#FF8B5C' },
];

const MONTHS = ['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran',
                'Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
const DAYS   = ['Pt','Sa','Çr','Pe','Cu','Ct','Pz'];

const CAL_PROVIDERS = {
  'gmail.com':      { name: 'Google Calendar',  icon: '📅', url: 'https://calendar.google.com',       type: 'google'  },
  'googlemail.com': { name: 'Google Calendar',  icon: '📅', url: 'https://calendar.google.com',       type: 'google'  },
  'outlook.com':    { name: 'Outlook Takvim',   icon: '📆', url: 'https://outlook.live.com/calendar', type: 'outlook' },
  'hotmail.com':    { name: 'Outlook Takvim',   icon: '📆', url: 'https://outlook.live.com/calendar', type: 'outlook' },
  'live.com':       { name: 'Outlook Takvim',   icon: '📆', url: 'https://outlook.live.com/calendar', type: 'outlook' },
  'msn.com':        { name: 'Outlook Takvim',   icon: '📆', url: 'https://outlook.live.com/calendar', type: 'outlook' },
  'icloud.com':     { name: 'iCloud Takvim',    icon: '🍎', url: 'https://www.icloud.com/calendar',   type: 'other'   },
  'yandex.com':     { name: 'Yandex Takvim',    icon: '📅', url: 'https://calendar.yandex.com',       type: 'other'   },
};

// ── STATE ─────────────────────────────────────────────────────────────────

let currentUser = null;  // { id, name, email }
let token       = null;  // JWT token
let tasks       = [];
let currentCat  = null;
let calYear     = new Date().getFullYear();
let calMonth    = new Date().getMonth();
let period      = 'week';
let detectedCal = null;

// ════════════════════════════════════════════════════════════════════════════
//  API SERVICE  — Tüm backend iletişimi buradan geçer
//  localStorage'dan gerçek API'ye geçiş için sadece bu bölümü değiştirdik
// ════════════════════════════════════════════════════════════════════════════

const Api = {

  // Ortak fetch helper — token ekler, hataları yönetir
  async _req(method, path, body = null) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const opts = { method, headers };
    if (body) opts.body = JSON.stringify(body);

    const res  = await fetch(`${API_BASE}${path}`, opts);
    const data = await res.json();
    return data; // { ok, ... }
  },

  // ── Auth ──────────────────────────────────────────────────────────────

  async register(name, email, password) {
    return this._req('POST', '/api/auth/register', { name, email, password });
  },

  async login(email, password) {
    return this._req('POST', '/api/auth/login', { email, password });
  },

  // ── Tasks ─────────────────────────────────────────────────────────────

  async getTasks() {
    return this._req('GET', '/api/tasks');
  },

  async addTask(text, cat, date) {
    return this._req('POST', '/api/tasks', { text, cat, date });
  },

  async updateTask(id, fields) {
    return this._req('PUT', `/api/tasks/${id}`, fields);
  },

  async deleteTask(id) {
    return this._req('DELETE', `/api/tasks/${id}`);
  },

  // ── Session (localStorage'da sadece token tutulur) ─────────────────────

  saveSession(tok, user) {
    localStorage.setItem('opus-token', tok);
    localStorage.setItem('opus-user',  JSON.stringify(user));
  },

  loadSession() {
    const tok  = localStorage.getItem('opus-token');
    const user = localStorage.getItem('opus-user');
    if (tok && user) return { token: tok, user: JSON.parse(user) };
    return null;
  },

  clearSession() {
    localStorage.removeItem('opus-token');
    localStorage.removeItem('opus-user');
  },
};

// ── DATE HELPERS ──────────────────────────────────────────────────────────

const todayStr = () => {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`;
};

const isOverdue = t => t.date && !t.done && t.date < todayStr();

function detectCalProvider(email) {
  const domain = (email.split('@')[1] || '').toLowerCase();
  return CAL_PROVIDERS[domain] || null;
}

// ── SCREEN NAV ────────────────────────────────────────────────────────────

function showScreen(name) {
  document.querySelectorAll('.screen').forEach(s => {
    s.classList.remove('active');
    s.classList.add('hidden');
  });
  document.getElementById('screen-' + name).classList.remove('hidden');
  document.getElementById('screen-' + name).classList.add('active');

  const hideFab = ['analytics', 'calendar', 'auth'].includes(name);
  document.getElementById('fab').style.display = hideFab ? 'none' : 'flex';

  if (name === 'home')      renderHome();
  if (name === 'analytics') renderAnalytics();
  if (name === 'calendar')  renderCalendar();
}

function showCatTasks(catId) {
  currentCat = catId;
  const cat  = CATS.find(c => c.id === catId);
  document.getElementById('tasks-title').textContent = cat.name;
  document.getElementById('tasks-icon').textContent  = cat.emoji;
  renderTaskList();
  showScreen('tasks');
}

// ── AUTH: REGISTER ────────────────────────────────────────────────────────

document.getElementById('reg-email').addEventListener('input', function () {
  const provider = detectCalProvider(this.value.trim().toLowerCase());
  const hint = document.getElementById('cal-detect');
  if (provider && this.value.includes('@')) {
    document.getElementById('cal-detect-icon').textContent = provider.icon;
    document.getElementById('cal-detect-text').textContent =
      `${provider.name} hesabın tespit edildi`;
    hint.style.display = 'flex';
  } else {
    hint.style.display = 'none';
  }
});

document.getElementById('reg-password').addEventListener('input', function () {
  const val = this.value;
  let score = 0;
  if (val.length >= 6)              score++;
  if (val.length >= 10)             score++;
  if (/[A-Z]/.test(val))           score++;
  if (/[0-9]/.test(val))           score++;
  if (/[^A-Za-z0-9]/.test(val))    score++;
  const levels = [
    { w: '0%',   bg: 'transparent', txt: '' },
    { w: '25%',  bg: '#FF4D4D',     txt: 'Çok zayıf'  },
    { w: '50%',  bg: '#FFBB5C',     txt: 'Zayıf'      },
    { w: '70%',  bg: '#43D9A2',     txt: 'İyi'        },
    { w: '90%',  bg: '#3BB5FF',     txt: 'Güçlü'      },
    { w: '100%', bg: '#6C63FF',     txt: 'Çok güçlü'  },
  ];
  const lvl = levels[Math.min(score, 5)];
  const bar = document.getElementById('pw-strength-bar');
  bar.style.width      = lvl.w;
  bar.style.background = lvl.bg;
  document.getElementById('pw-strength-label').textContent = lvl.txt;
});

async function handleRegister() {
  const name     = document.getElementById('reg-name').value.trim();
  const email    = document.getElementById('reg-email').value.trim().toLowerCase();
  const password = document.getElementById('reg-password').value;

  if (!name)                         return showAuthError('reg-error', 'Adınızı girin.');
  if (!email || !email.includes('@')) return showAuthError('reg-error', 'Geçerli bir e-posta girin.');
  if (password.length < 6)           return showAuthError('reg-error', 'Şifre en az 6 karakter olmalı.');

  const btn = document.getElementById('reg-btn');
  setLoading(btn, true, 'Kaydediliyor...');

  const result = await Api.register(name, email, password);

  setLoading(btn, false, 'Kayıt Ol');

  if (!result.ok) return showAuthError('reg-error', result.error);

  showAuthError('reg-error', '');
  await loginSuccess(result.token, result.user);
}

// ── AUTH: LOGIN ───────────────────────────────────────────────────────────

async function handleLogin() {
  const email    = document.getElementById('login-email').value.trim().toLowerCase();
  const password = document.getElementById('login-password').value;

  if (!email)    return showAuthError('login-error', 'E-postanızı girin.');
  if (!password) return showAuthError('login-error', 'Şifrenizi girin.');

  const btn = document.getElementById('login-btn');
  setLoading(btn, true, 'Giriş yapılıyor...');

  const result = await Api.login(email, password);

  setLoading(btn, false, 'Giriş Yap');

  if (!result.ok) return showAuthError('login-error', result.error);

  showAuthError('login-error', '');
  await loginSuccess(result.token, result.user);
}

async function loginSuccess(tok, user) {
  token       = tok;
  currentUser = user;
  detectedCal = detectCalProvider(user.email);

  Api.saveSession(tok, user);

  // Görevleri backend'den çek
  const res = await Api.getTasks();
  tasks = res.ok ? res.tasks : [];

  // id alanını normalize et (_id → id)
  tasks = tasks.map(t => ({ ...t, id: t._id || t.id }));

  bootApp();
}

function handleLogout() {
  if (!confirm('Çıkış yapmak istediğinizden emin misiniz?')) return;
  token = null; currentUser = null; detectedCal = null; tasks = [];
  Api.clearSession();
  ['login-email','login-password','reg-name','reg-email','reg-password']
    .forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  document.getElementById('cal-detect').style.display = 'none';
  switchAuthTab('login');
  goToAuthScreen();
}

// ── BOOT ──────────────────────────────────────────────────────────────────

function bootApp() {
  const h       = new Date().getHours();
  const greet   = h < 12 ? 'Günaydın,' : h < 17 ? 'İyi günler,' : 'İyi akşamlar,';
  document.getElementById('hero-greeting').textContent = greet;
  document.getElementById('hero-name').textContent     = currentUser.name.split(' ')[0];
  showScreen('home');
}

// ── HOME ──────────────────────────────────────────────────────────────────

function renderHome() {
  const total   = tasks.length;
  const done    = tasks.filter(t => t.done).length;
  const overdue = tasks.filter(isOverdue).length;
  const pending = Math.max(0, total - done - overdue);
  const score   = total ? Math.round(done / total * 100) : 0;

  document.getElementById('home-total').textContent   = total;
  document.getElementById('home-done').textContent    = done;
  document.getElementById('home-pending').textContent = pending;
  document.getElementById('home-overdue').textContent = overdue;
  document.getElementById('home-score').textContent   = score + '%';

  const grid = document.getElementById('cat-list');
  grid.innerHTML = '';

  CATS.forEach((cat, idx) => {
    const ct  = tasks.filter(t => t.cat === cat.id);
    const cd  = ct.filter(t => t.done).length;
    const co  = ct.filter(isOverdue).length;
    const pct = ct.length ? Math.round(cd / ct.length * 100) : 0;

    const card = document.createElement('div');
    card.className = 'cat-card';
    card.style.cssText = `--cat-color:${cat.color}; animation-delay:${idx * 0.05}s`;
    card.addEventListener('click', () => showCatTasks(cat.id));

    card.innerHTML = `
      <div class="cat-emoji">${cat.emoji}</div>
      <div class="cat-info">
        <div class="cat-name">
          ${cat.name}
          ${co > 0 ? `<span class="overdue-badge">${co} gecikmiş</span>` : ''}
        </div>
        <div class="cat-meta">${ct.length} görev &middot; ${cd} tamamlandı</div>
        <div class="cat-progress">
          <div class="cat-progress-fill" style="width:${pct}%;background:${cat.color}"></div>
        </div>
      </div>
      <svg class="cat-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M9 18l6-6-6-6"/>
      </svg>`;
    grid.appendChild(card);
  });
}

// ── TASK LIST ─────────────────────────────────────────────────────────────

function renderTaskList() {
  const today = todayStr();
  const ct    = tasks
    .filter(t => t.cat === currentCat)
    .sort((a, b) => {
      if (isOverdue(a) && !isOverdue(b)) return -1;
      if (!isOverdue(a) && isOverdue(b)) return  1;
      return (a.date || '').localeCompare(b.date || '');
    });

  const list  = document.getElementById('task-list');
  const empty = document.getElementById('task-empty');
  const count = document.getElementById('tasks-count');

  count.textContent   = `${ct.length} görev · ${ct.filter(t => t.done).length} tamamlandı`;
  list.innerHTML      = '';
  empty.style.display = ct.length ? 'none' : 'block';

  ct.forEach((task, idx) => {
    const over    = isOverdue(task);
    const isToday = task.date === today && !task.done;

    const el = document.createElement('div');
    el.className  = `task-item${task.done ? ' completed' : ''}${over ? ' overdue' : ''}`;
    el.style.animationDelay = (idx * 0.04) + 's';

    let dateHTML = '';
    if (task.date) {
      const cls = over ? 'overdue' : isToday ? 'today' : '';
      const pfx = over ? '⚠ ' : isToday ? '📅 ' : '';
      dateHTML  = `<span class="task-date ${cls}">${pfx}${task.date.slice(5).replace('-','.')}</span>`;
    }

    let tagHTML = '';
    if (over)    tagHTML = '<span class="task-tag tag-overdue">Gecikmiş</span>';
    if (isToday) tagHTML = '<span class="task-tag tag-today">Bugün</span>';

    el.innerHTML = `
      <div class="task-check ${task.done ? 'checked' : ''}" data-id="${task.id}">
        <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>
      </div>
      <div class="task-body">
        <div class="task-text">${escHtml(task.text)}</div>
        <div class="task-meta">${dateHTML}${tagHTML}</div>
      </div>
      <button class="task-del" data-id="${task.id}" title="Sil">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
          <path stroke-linecap="round" stroke-linejoin="round"
            d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16
               19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456
               0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11
               0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32
               0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0"/>
        </svg>
      </button>`;

    list.appendChild(el);
  });

  list.querySelectorAll('.task-check').forEach(btn =>
    btn.addEventListener('click', () => toggleTask(btn.dataset.id))
  );
  list.querySelectorAll('.task-del').forEach(btn =>
    btn.addEventListener('click', () => deleteTask(btn.dataset.id))
  );
}

async function toggleTask(id) {
  const task = tasks.find(t => t.id === id || t._id === id);
  if (!task) return;
  const result = await Api.updateTask(id, { done: !task.done });
  if (result.ok) {
    task.done = !task.done;
    renderTaskList();
    renderHome();
  }
}

async function deleteTask(id) {
  const result = await Api.deleteTask(id);
  if (result.ok) {
    tasks = tasks.filter(t => t.id !== id && t._id !== id);
    renderTaskList();
    renderHome();
  }
}

// ── MODAL ─────────────────────────────────────────────────────────────────

function openModal() {
  const sel = document.getElementById('cat-select');
  sel.innerHTML = CATS.map(c =>
    `<option value="${c.id}" ${c.id === currentCat ? 'selected' : ''}>${c.emoji} ${c.name}</option>`
  ).join('');
  document.getElementById('modal-overlay').classList.add('open');
  setTimeout(() => document.getElementById('task-input').focus(), 350);
}

function closeModal() {
  document.getElementById('modal-overlay').classList.remove('open');
  document.getElementById('task-input').value = '';
  document.getElementById('task-date').value  = '';
}

async function submitTask() {
  const text = document.getElementById('task-input').value.trim();
  if (!text) { document.getElementById('task-input').focus(); return; }
  const cat  = document.getElementById('cat-select').value;
  const date = document.getElementById('task-date').value;

  const result = await Api.addTask(text, cat, date);
  if (result.ok) {
    const newTask = { ...result.task, id: result.task._id };
    tasks.unshift(newTask);
    closeModal();
    renderHome();
    if (currentCat === cat) renderTaskList();
  }
}

// ── ANALYTICS ─────────────────────────────────────────────────────────────

function setPeriod(p, btn) {
  period = p;
  document.querySelectorAll('.period-tab').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderAnalytics();
}

function drawScoreRing(pct) {
  const canvas = document.getElementById('score-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const cx = 28, cy = 28, r = 22, start = -Math.PI / 2;
  ctx.clearRect(0, 0, 56, 56);
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(108,99,255,0.15)'; ctx.lineWidth = 5; ctx.stroke();
  if (pct > 0) {
    ctx.beginPath(); ctx.arc(cx, cy, r, start, start + (pct / 100) * Math.PI * 2);
    ctx.strokeStyle = '#6C63FF'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.stroke();
  }
}

function drawDonut() {
  const canvas = document.getElementById('donut-canvas');
  if (!canvas) return;
  const ctx  = canvas.getContext('2d');
  const vals = CATS.map(c => tasks.filter(t => t.cat === c.id).length);
  const sum  = vals.reduce((a, b) => a + b, 0) || 1;
  ctx.clearRect(0, 0, 100, 100);
  let ang = -Math.PI / 2;
  vals.forEach((v, i) => {
    if (!v) return;
    const sl = (v / sum) * Math.PI * 2;
    ctx.beginPath(); ctx.moveTo(50, 50); ctx.arc(50, 50, 42, ang, ang + sl);
    ctx.closePath(); ctx.fillStyle = CATS[i].color; ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    ang += sl;
  });
  ctx.beginPath(); ctx.arc(50, 50, 26, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();

  document.getElementById('donut-legend').innerHTML = CATS.map((c, i) => `
    <div class="legend-row">
      <span class="legend-dot"  style="background:${c.color}"></span>
      <span class="legend-name">${c.name}</span>
      <span class="legend-val">${vals[i]}</span>
    </div>`).join('');
}

function renderAnalytics() {
  const done  = tasks.filter(t => t.done).length;
  const total = tasks.length;
  const late  = tasks.filter(isOverdue).length;
  const score = total ? Math.round(done / total * 100) : 0;

  document.getElementById('an-done').textContent  = done;
  document.getElementById('an-score').textContent = score + '%';
  document.getElementById('an-total').textContent = total;
  document.getElementById('an-late').textContent  = late;
  drawScoreRing(score);

  const isWeek = period === 'week';
  document.getElementById('bar-title').textContent = isWeek
    ? 'Bu hafta günlük tamamlanan' : 'Bu ay haftalık tamamlanan';

  const labels = isWeek ? ['Pt','Sa','Çr','Pe','Cu','Ct','Pz'] : ['H1','H2','H3','H4','H5'];
  const data   = isWeek ? [1,3,2,4,1,0,0] : [4,7,5,9,3];
  const maxV   = Math.max(...data, 1);
  document.getElementById('bar-chart').innerHTML = labels.map((l, i) => `
    <div class="bar-col">
      <div class="bar-fill" style="height:${Math.round(data[i]/maxV*76)}px;background:${data[i]>0?'var(--accent)':'#e8e8f4'}"></div>
      <div class="bar-lbl">${l}</div>
    </div>`).join('');

  drawDonut();

  const ovTasks = tasks.filter(isOverdue).sort((a,b) => a.date.localeCompare(b.date));
  const listEl  = document.getElementById('overdue-list');
  if (!ovTasks.length) {
    listEl.innerHTML = '<p class="no-overdue">✅ Geciken görev yok!</p>';
    return;
  }
  listEl.innerHTML = ovTasks.map(task => {
    const diff = Math.floor((new Date() - new Date(task.date)) / 86_400_000);
    const cat  = CATS.find(c => c.id === task.cat);
    return `<div class="overdue-item">
      <div class="overdue-dot"></div>
      <div class="overdue-info">
        <h4>${escHtml(task.text)}</h4>
        <p>${diff} gün önce bitmesi gerekiyordu · ${task.date.slice(5).replace('-','.')}</p>
      </div>
      <span class="overdue-cat-chip" style="background:${cat.color}22;color:${cat.color}">${cat.emoji}</span>
    </div>`;
  }).join('');
}

// ── CALENDAR ──────────────────────────────────────────────────────────────

function renderCalendar() {
  const calSub = document.getElementById('cal-sub-count');
  calSub.textContent = detectedCal
    ? `${detectedCal.icon} ${detectedCal.name} hesabın bağlı`
    : 'Planla & senkronize et';

  const wrap      = document.getElementById('sync-primary-wrap');
  const googleBtn = document.getElementById('sync-google-btn');
  const outlookBtn= document.getElementById('sync-outlook-btn');

  if (detectedCal) {
    const isGoogle  = detectedCal.type === 'google';
    const isOutlook = detectedCal.type === 'outlook';
    const cls       = isGoogle ? 'google-primary' : isOutlook ? 'outlook-primary' : '';
    wrap.innerHTML = `
      <button class="sync-primary-btn ${cls}" onclick="syncCal('${detectedCal.type}')">
        <div class="sync-primary-icon">${detectedCal.icon}</div>
        <div class="sync-primary-info">
          <strong>${detectedCal.name}</strong>
          <small>${currentUser.email}</small>
        </div>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="flex-shrink:0;opacity:.6">
          <path stroke-linecap="round" stroke-linejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25"/>
        </svg>
      </button>`;
    googleBtn.classList.toggle('active-provider',  isGoogle);
    outlookBtn.classList.toggle('active-provider', isOutlook);
  } else {
    wrap.innerHTML = '';
    googleBtn.classList.remove('active-provider');
    outlookBtn.classList.remove('active-provider');
  }

  document.getElementById('cal-month-label').textContent = `${MONTHS[calMonth]} ${calYear}`;

  const grid     = document.getElementById('cal-grid');
  const today    = todayStr();
  grid.innerHTML = DAYS.map(d => `<div class="cal-hdr">${d}</div>`).join('');

  const firstDay    = new Date(calYear, calMonth, 1).getDay();
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const offset      = firstDay === 0 ? 6 : firstDay - 1;
  const prevDays    = new Date(calYear, calMonth, 0).getDate();
  const byDate      = {};
  tasks.forEach(t => { if (t.date) (byDate[t.date] = byDate[t.date] || []).push(t); });

  for (let i = offset - 1; i >= 0; i--) {
    const d = document.createElement('div');
    d.className = 'cal-day other-month'; d.textContent = prevDays - i;
    grid.appendChild(d);
  }
  for (let day = 1; day <= daysInMonth; day++) {
    const ds = `${calYear}-${String(calMonth+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
    const d  = document.createElement('div');
    d.className = 'cal-day'; d.textContent = day;
    if (ds === today) d.classList.add('cal-today');
    const dt = byDate[ds] || [];
    if (dt.some(t => !t.done && ds < today)) d.classList.add('cal-overdue');
    else if (dt.length) d.classList.add('cal-has-task');
    grid.appendChild(d);
  }
  const rem = 42 - (offset + daysInMonth);
  for (let i = 1; i <= rem && rem < 7; i++) {
    const d = document.createElement('div');
    d.className = 'cal-day other-month'; d.textContent = i;
    grid.appendChild(d);
  }

  const future = tasks
    .filter(t => t.date && !t.done && t.date >= today)
    .sort((a,b) => a.date.localeCompare(b.date))
    .slice(0, 5);
  const ul = document.getElementById('upcoming-list');
  ul.innerHTML = future.length
    ? future.map(task => {
        const dt  = new Date(task.date);
        const cat = CATS.find(c => c.id === task.cat);
        return `<div class="upcoming-item">
          <div class="upcoming-date">
            <span class="ud-day">${dt.getDate()}</span>
            <span class="ud-mon">${MONTHS[dt.getMonth()].slice(0,3)}</span>
          </div>
          <div class="upcoming-info">
            <h4>${escHtml(task.text)}</h4>
            <p>${cat.emoji} ${cat.name}</p>
          </div>
        </div>`;
      }).join('')
    : '<p class="no-upcoming">Tarihli yaklaşan görev yok.</p>';
}

function changeMonth(dir) {
  calMonth += dir;
  if (calMonth < 0)  { calMonth = 11; calYear--; }
  if (calMonth > 11) { calMonth = 0;  calYear++; }
  renderCalendar();
}

function syncCal(type) {
  const urls = {
    google:  'https://calendar.google.com',
    outlook: 'https://outlook.live.com/calendar',
  };
  const p = detectedCal && detectedCal.type === type ? detectedCal : { name: type, url: urls[type] };
  if (confirm(`${p.name} açılacak. Devam?`)) window.open(p.url, '_blank');
}

// ── AUTH HELPERS ──────────────────────────────────────────────────────────

function switchAuthTab(tab) {
  document.getElementById('tab-login').classList.toggle('active',    tab === 'login');
  document.getElementById('tab-register').classList.toggle('active', tab === 'register');
  document.getElementById('form-login').classList.toggle('hidden',    tab !== 'login');
  document.getElementById('form-register').classList.toggle('hidden', tab !== 'register');
  showAuthError('login-error', '');
  showAuthError('reg-error', '');
}

function goToAuthScreen() {
  document.querySelectorAll('.screen').forEach(s => {
    s.classList.remove('active');
    s.classList.add('hidden');
  });
  const auth = document.getElementById('screen-auth');
  auth.classList.remove('hidden');
  auth.classList.add('active');
  document.getElementById('fab').style.display = 'none';
}

function showAuthError(id, msg) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = msg;
  el.classList.toggle('visible', !!msg);
}

function togglePw(inputId, btn) {
  const el = document.getElementById(inputId);
  if (!el) return;
  el.type = el.type === 'password' ? 'text' : 'password';
  btn.style.opacity = el.type === 'text' ? '1' : '0.5';
}

function setLoading(btn, loading, label) {
  btn.textContent = label;
  btn.disabled    = loading;
}

// ── UTILS ─────────────────────────────────────────────────────────────────

function escHtml(str) {
  return str
    .replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ── EVENT LISTENERS ───────────────────────────────────────────────────────

document.getElementById('cal-prev').addEventListener('click', () => changeMonth(-1));
document.getElementById('cal-next').addEventListener('click', () => changeMonth(1));
document.getElementById('task-input').addEventListener('keydown', e => { if (e.key === 'Enter') submitTask(); });
document.getElementById('login-password').addEventListener('keydown', e => { if (e.key === 'Enter') handleLogin(); });
document.getElementById('reg-password').addEventListener('keydown',   e => { if (e.key === 'Enter') handleRegister(); });

// ── INIT ──────────────────────────────────────────────────────────────────

(async function init() {
  const session = Api.loadSession();
  if (session) {
    // Önceki oturum var — token'ı geri yükle ve kullanıcıyı doğrula
    token = session.token;
    const res = await Api.getTasks();
    if (res.ok) {
      currentUser = session.user;
      detectedCal = detectCalProvider(session.user.email);
      tasks = res.tasks.map(t => ({ ...t, id: t._id || t.id }));
      bootApp();
      return;
    }
    // Token süresi dolmuş — yeniden giriş
    Api.clearSession();
  }
  goToAuthScreen();
})();

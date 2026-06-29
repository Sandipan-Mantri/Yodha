/* ═══════════════════════════════════════════════════════
   YODHA — WARRIOR'S DAILY SYSTEM  |  app.js
   Shared data, auth helpers, sound engine, utilities.
   Load this on EVERY page.
═══════════════════════════════════════════════════════ */

/* ── CONSTANTS ── */
const AVATARS = [
  '🧑','👨','👩','🧔','👩‍🦱','🧑‍💻','👨‍💼','👩‍💼',
  '🥷','🧙','🧝','🦸','🦹','👑','🔥','💀',
  '🐉','⚔️','🛡️','🗡️','🏹','🌙','☀️','⚡'
];

function makeRoutineId() {
  return 'r_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function to12Hour(time24 = '09:00') {
  const [hh, mm] = String(time24).split(':').map(Number);
  if (Number.isNaN(hh) || Number.isNaN(mm)) return '09:00 AM';
  const suffix = hh >= 12 ? 'PM' : 'AM';
  const hour12 = hh % 12 || 12;
  return `${hour12}:${String(mm).padStart(2, '0')} ${suffix}`;
}

function to24Hour(time12 = '9:00 AM') {
  if (/^\d{2}:\d{2}$/.test(String(time12).trim())) return String(time12).trim();
  const parsed = parseTime(time12);
  return `${String(parsed.getHours()).padStart(2, '0')}:${String(parsed.getMinutes()).padStart(2, '0')}`;
}

function normalizeRoutineItem(item = {}, fallbackId = makeRoutineId()) {
  const start = item.start24 || to24Hour(item.start || '09:00 AM');
  const end   = item.end24   || to24Hour(item.end   || '10:00 AM');
  return {
    id: item.id || fallbackId,
    icon: (item.icon || '🗓️').trim() || '🗓️',
    title: (item.title || 'Routine Block').trim(),
    start24: start,
    end24: end,
    start: to12Hour(start),
    end: to12Hour(end),
    xp: Number(item.xp) || 40,
    note: (item.note || 'Stay consistent and keep moving.').trim(),
  };
}

function sortRoutineItems(items = []) {
  return [...items].sort((a, b) => {
    const diff = a.start24.localeCompare(b.start24);
    return diff !== 0 ? diff : a.end24.localeCompare(b.end24);
  });
}

const PUNISHMENT_TIERS = [
  {
    minRank: 0,
    maxRank: 1,
    items: [
      { label: 'Drink 2 glasses of water', seconds: 120, intensity: 'Light', proof: 'Type WATER after finishing.' },
      { label: 'Do not use your phone', seconds: 600, intensity: 'Light', proof: 'Stay on this screen for 10 minutes.' },
      { label: 'No internet for a short reset', seconds: 900, intensity: 'Light', proof: 'Disconnect and return after the timer.' },
      { label: 'Stay away from Instagram', seconds: 1800, intensity: 'Light', proof: 'Keep the timer running without leaving this tab.' },
    ],
  },
  {
    minRank: 2,
    maxRank: 3,
    items: [
      { label: 'Drink water and avoid your phone', seconds: 1200, intensity: 'Medium', proof: 'Hydrate, then keep the app open for 20 minutes.' },
      { label: 'No internet break', seconds: 1800, intensity: 'Medium', proof: 'Stay offline for 30 minutes.' },
      { label: 'Uninstall Instagram for 1 hour', seconds: 3600, intensity: 'Medium', proof: 'Remove it now, then finish the timer.' },
      { label: 'Uninstall Facebook for 1 hour', seconds: 3600, intensity: 'Medium', proof: 'Remove it now, then finish the timer.' },
    ],
  },
  {
    minRank: 4,
    maxRank: 5,
    items: [
      { label: 'No phone, no internet reset', seconds: 3600, intensity: 'High', proof: 'Keep this page focused for a full hour.' },
      { label: 'Uninstall Instagram for 1 hour', seconds: 3600, intensity: 'High', proof: 'Uninstall it, then complete the hour timer.' },
      { label: 'Uninstall Facebook for 1 hour', seconds: 3600, intensity: 'High', proof: 'Uninstall it, then complete the hour timer.' },
      { label: 'Water break plus distraction detox', seconds: 2700, intensity: 'High', proof: 'Drink water first, then stay off distractions for 45 minutes.' },
    ],
  },
  {
    minRank: 6,
    maxRank: 7,
    items: [
      { label: 'No phone for 2 hours', seconds: 7200, intensity: 'Elite', proof: 'Keep this challenge open and do not leave the tab.' },
      { label: 'No internet for 2 hours', seconds: 7200, intensity: 'Elite', proof: 'Disconnect fully and return only when done.' },
      { label: 'Uninstall Instagram and Facebook for 1 hour', seconds: 3600, intensity: 'Elite', proof: 'Remove both apps, then finish the timer.' },
      { label: 'Hydrate and full distraction detox', seconds: 5400, intensity: 'Elite', proof: 'Drink water first, then stay on-task for 90 minutes.' },
    ],
  },
];

const QUOTES = [
  '"A warrior is not born. A warrior is forged."',
  '"The body achieves what the mind believes."',
  '"Rise. Every. Single. Day."',
  '"Discipline is the bridge between goals and achievement."',
  '"Pain is temporary. Glory is forever."',
  '"The oath you made to yourself — keep it."',
  '"Yodha does not sleep until the mission is complete."',
  '"Your daily actions define your destiny."',
  '"Suffer the pain of discipline, or suffer the pain of regret."',
  '"A true warrior fears nothing and earns everything."',
];

const RANKS      = ['E','D','C','B','A','S','SS','SSS'];
const RANK_XP    = [0, 500, 1200, 2500, 5000, 9000, 15000, 25000];
const RANK_TITLES= [
  'ROOKIE WARRIOR','IRON GUARD','BRONZE KNIGHT','SILVER BLADE',
  'GOLD VANGUARD','SHADOW STRIKER','CRIMSON WARLORD','ETERNAL YODHA'
];
const RANK_COLORS= [
  '#8a9bb0','#b87333','#cd7f32','#c0c0c0',
  '#d4a017','#8b5cf6','#c0392b','#d4a017'
];

/* ── AUTH STORAGE ──
   'yodhaUsers'  → { username: { ph, avatar, joinDate, gameData, bio } }
   'yodhaActive' → current logged-in username
*/
const STORE_USERS  = 'yodhaUsers';
const STORE_ACTIVE = 'yodhaActive';

function readStore(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : fallback;
  } catch (err) {
    console.warn(`Failed to read ${key} from storage. Resetting it.`, err);
    localStorage.removeItem(key);
    return fallback;
  }
}

function getUsers() {
  return readStore(STORE_USERS, {});
}

function saveUsers(users) {
  localStorage.setItem(STORE_USERS, JSON.stringify(users || {}));
}

function normalizeUsername(name = '') {
  return name.trim().replace(/\s+/g, ' ');
}

function findUserRecord(name) {
  const normalized = normalizeUsername(name);
  if (!normalized) return null;

  const users = getUsers();
  if (users[normalized]) {
    return { key: normalized, user: users[normalized], users };
  }

  const lowered = normalized.toLowerCase();
  for (const key of Object.keys(users)) {
    if (key.toLowerCase() === lowered) {
      return { key, user: users[key], users };
    }
  }
  return null;
}

function getActiveUser() {
  return localStorage.getItem(STORE_ACTIVE) || null;
}

function setActiveUser(username) {
  localStorage.setItem(STORE_ACTIVE, normalizeUsername(username));
}

function clearActiveUser() {
  localStorage.removeItem(STORE_ACTIVE);
}

function simpleHash(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h) ^ str.charCodeAt(i);
  return (h >>> 0).toString(36);
}

function freshGameData() {
  return {
    status: {}, missedFired: {},
    totalXp: 0, level: 1, streak: 0, lastDate: null,
    todayXp: 0, penalties: 0, questsDone: 0, daysActive: 0,
    history: {},
    skipHistory: [],
    routine: [],
    routineEffectiveDate: null,
    totalDaysActive: 0,
    weeklyXp: {},
  };
}

/* ── TIME HELPERS ── */
function parseTime(str) {
  const [tp, per] = str.split(' ');
  let [h, m] = tp.split(':').map(Number);
  if (per === 'PM' && h !== 12) h += 12;
  if (per === 'AM' && h === 12) h = 0;
  const d = new Date(); d.setHours(h, m, 0, 0); return d;
}
function nowTime() { return new Date(); }
function timeToMinutes(time24 = '00:00') {
  const [h, m] = String(time24).split(':').map(Number);
  return (h * 60) + m;
}
function isOvernightRoutine(item) {
  return timeToMinutes(item.end24) <= timeToMinutes(item.start24);
}
function getRoutineWindow(item, ref = new Date()) {
  const start = parseTime(item.start);
  const end = parseTime(item.end);
  if (!isOvernightRoutine(item)) return { start, end };
  if (ref < end) {
    start.setDate(start.getDate() - 1);
  } else {
    end.setDate(end.getDate() + 1);
  }
  return { start, end };
}
function fmtCountdown(ms) {
  const t = Math.floor(ms / 1000);
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2,'0')}m`;
  if (m > 0) return `${String(m).padStart(2,'0')}m ${String(s).padStart(2,'0')}s`;
  return `${String(s).padStart(2,'0')}s`;
}

/* ── RANK HELPERS ── */
function getRankIdx(totalXp) {
  let ri = 0;
  for (let i = RANK_XP.length - 1; i >= 0; i--) {
    if (totalXp >= RANK_XP[i]) { ri = i; break; }
  }
  return ri;
}

function getPunishmentForRank(rankIdx) {
  const tier = PUNISHMENT_TIERS.find(t => rankIdx >= t.minRank && rankIdx <= t.maxRank) || PUNISHMENT_TIERS[0];
  const selected = tier.items[Math.floor(Math.random() * tier.items.length)];
  return { ...selected, rankIdx };
}

/* ── SOUND ENGINE ── */
const Sound = {
  ctx: null,
  init() {
    if (this.ctx) return;
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch(e) {}
  },
  play(type) {
    this.init();
    if (!this.ctx) return;
    const notes = {
      complete: [523, 659, 784, 1047],
      punch:    [200, 150],
      error:    [220, 180, 140],
      levelup:  [523, 659, 784, 1047, 1319, 1568],
      punish:   [300, 200, 150, 100],
      click:    [800],
      unlock:   [440, 554, 659],
    };
    const seq = notes[type] || [440];
    seq.forEach((freq, i) => {
      const osc  = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain); gain.connect(this.ctx.destination);
      osc.type = type === 'complete' || type === 'levelup' ? 'sine' : 'square';
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime + i * 0.08);
      gain.gain.setValueAtTime(0.15, this.ctx.currentTime + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + i * 0.08 + 0.15);
      osc.start(this.ctx.currentTime + i * 0.08);
      osc.stop(this.ctx.currentTime + i * 0.08 + 0.2);
    });
  }
};

/* ── UI HELPERS ── */
function showToast(msg, color = '') {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.className = 'toast' + (color ? ` ${color}` : '');
  t.classList.add('show');
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove('show'), 3000);
}

function showAchievement(ico, name) {
  const el = document.getElementById('achPopup');
  if (!el) return;
  document.getElementById('achIco').textContent = ico;
  document.getElementById('achName').textContent = name;
  el.classList.add('show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), 4000);
}

function openOverlay(id)  { document.getElementById(id).classList.add('on'); }
function closeOverlay(id) { document.getElementById(id).classList.remove('on'); }

/* ── AVATAR GRID BUILDER ── */
function buildAvatarGrid(containerId, currentAv, onSelect) {
  const g = document.getElementById(containerId);
  if (!g) return;
  g.innerHTML = '';
  AVATARS.forEach(av => {
    const el = document.createElement('div');
    el.className = 'av-opt' + (av === currentAv ? ' sel' : '');
    el.textContent = av;
    el.onclick = () => {
      g.querySelectorAll('.av-opt').forEach(x => x.classList.remove('sel'));
      el.classList.add('sel');
      Sound.play('click');
      if (onSelect) onSelect(av);
    };
    g.appendChild(el);
  });
}

/* ── PARTICLES ── */
function spawnParticles() {
  const container = document.getElementById('particles');
  if (!container) return;
  for (let i = 0; i < 18; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    p.style.cssText = `
      left: ${Math.random()*100}%;
      animation-duration: ${8 + Math.random()*12}s;
      animation-delay: ${Math.random()*10}s;
      background: ${['#d4a017','#00c9b1','#6c3fc4','#c0392b'][Math.floor(Math.random()*4)]};
      width: ${1+Math.random()*2}px; height: ${1+Math.random()*2}px;
    `;
    container.appendChild(p);
  }
}

/* ── AUTH GUARD (call on protected pages) ── */
function requireAuth(redirectTo = 'login.html') {
  const u = getActiveUser();
  if (!u || !getUsers()[u]) {
    window.location.href = redirectTo;
    return null;
  }
  return u;
}

/* ── AUTO-LOGIN CHECK (call on login page) ── */
function checkAlreadyLoggedIn(redirectTo = 'index.html') {
  const u = getActiveUser();
  if (u && getUsers()[u]) {
    window.location.href = redirectTo;
  }
}

/* ── PASSWORD TOGGLE ── */
function togglePassword(inputId, btnEl) {
  const inp = document.getElementById(inputId);
  if (!inp) return;
  if (inp.type === 'password') {
    inp.type = 'text';
    btnEl.textContent = '🙈';
  } else {
    inp.type = 'password';
    btnEl.textContent = '👁️';
  }
  Sound.play('click');
}

/* ── WEEK KEY ── */
function getWeekKey(date = new Date()) {
  const d = new Date(date);
  d.setHours(0,0,0,0);
  d.setDate(d.getDate() - d.getDay());
  return d.toISOString().slice(0,10);
}

/* Run on DOM ready */
document.addEventListener('DOMContentLoaded', spawnParticles);

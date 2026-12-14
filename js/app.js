import { AV_COLORS, ROLL, START_CREDITS, STORAGE_KEY, THEME_KEY, seedState } from './constants.js';
import {
  bookSession,
  completeSession,
  createOffer,
  executeCancel,
  formatTime,
  getAverageRating,
  getBalance,
  getMember,
  previewCancel,
  rateSession,
} from './engine.js';
import { deskView, esc, initials, leadersView, marketView, offerCardHTML, sessionsView, walletView } from './views.js';

const $ = (s) => document.querySelector(s);
const defaultForm = () => ({ title: '', cat: 'Language', lv: 'Beginner', d: '60', c: '3' });

let state = loadState();
let view = 'market';
let filters = { q: '', cat: '', lvl: '', sort: '' };
const expanded = new Set();
let pendingSlots = [];
let offerForm = defaultForm();
let toastTimer;
let lastTrigger = null;

function applyTheme(t) {
  document.documentElement.setAttribute('data-theme', t);
  localStorage.setItem(THEME_KEY, t);
  const btn = $('#theme-btn');
  if (btn) btn.textContent = t === 'dark' ? 'Light' : 'Dark';
}

function loadState() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (parsed?.offers && parsed?.ledger && parsed?.bookings && parsed?.members) return parsed;
  } catch {}
  return seedState();
}

const saveState = () => {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
};

function toast(msg, ok) {
  const el = $('#toast');
  el.textContent = (ok ? '✓ ' : '⚠ ') + msg;
  el.className = (ok ? 'ok' : 'er') + ' show';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = ''; }, 5500);
}

function openModal(html, trigger = null) {
  lastTrigger = trigger || document.activeElement;
  const dlg = $('#dlg');
  dlg.innerHTML = html;
  dlg.showModal();
  const focusable = dlg.querySelector('button.p, button');
  if (focusable) focusable.focus();
}

function closeModal() {
  const dlg = $('#dlg');
  if (dlg.open) dlg.close();
  if (lastTrigger?.focus) lastTrigger.focus();
  lastTrigger = null;
}

function renderList() {
  const q = filters.q.trim().toLowerCase();
  const items = state.offers.filter(
    (o) =>
      (!q || o.title.toLowerCase().includes(q) || getMember(state, o.m).n.toLowerCase().includes(q)) &&
      (!filters.cat || o.cat === filters.cat) &&
      (!filters.lvl || o.lv === filters.lvl),
  );
  const sorters = {
    cl: (a, b) => a.c - b.c,
    ch: (a, b) => b.c - a.c,
    rh: (a, b) => getAverageRating(b) - getAverageRating(a),
    rl: (a, b) => getAverageRating(a) - getAverageRating(b),
  };
  if (sorters[filters.sort]) items.sort(sorters[filters.sort]);
  $('#res-meta').textContent = `Showing ${items.length} of ${state.offers.length} skill offers`;
  $('#list').innerHTML = items.length
    ? items.map((o) => offerCardHTML(state, o, expanded)).join('')
    : '<p class="empty" style="grid-column:1/-1">No offers match your search and filters. Try clearing one.</p>';
}

function render() {
  $('#roll').textContent = 'Roll No: ' + ROLL;
  document.title = 'SkillSwap · ' + ROLL;
  const cur = getMember(state, state.me);
  $('#hdr-av').textContent = initials(cur.n);
  $('#hdr-av').style.background = AV_COLORS[state.me];
  $('#me').innerHTML = state.members
    .map((m) => `<option value="${m.id}"${m.id === state.me ? ' selected' : ''}>${esc(m.n)} · ${getBalance(state, m.id)} cr</option>`)
    .join('');
  $('#nav').innerHTML = [
    ['market', 'Marketplace'],
    ['wallet', 'Credit Wallet'],
    ['sess', 'My Sessions'],
    ['desk', 'Mentor Desk'],
    ['leaders', 'Leaderboard'],
  ]
    .map(([v, label]) => `<button data-v="${v}" class="${v === view ? 'on' : ''}">${label}</button>`)
    .join('');

  const viewMap = {
    market: () => marketView(state, filters),
    wallet: () => walletView(state),
    sess: () => sessionsView(state),
    desk: () => deskView(state, offerForm, pendingSlots),
    leaders: () => leadersView(state),
  };
  $('#app').innerHTML = viewMap[view]();
  if (view === 'market') renderList();
}

function exportCSV() {
  let running = START_CREDITS;
  const rows = state.ledger
    .filter((l) => l.m === state.me)
    .sort((a, b) => a.t - b.t)
    .map((l) => ({ ...l, after: (running += l.amt) }));
  const csv = [['Date', 'Type', 'Amount', 'Booking ID', 'Skill', 'Balance After'].join(',')]
    .concat(rows.map((l) => [`"${formatTime(l.t)}"`, l.type, l.amt, l.b, `"${l.n.replace(/"/g, '""')}"`, l.after].join(',')))
    .join('\n');
  const a = document.createElement('a');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.href = url;
  a.download = `skillswap-ledger-${state.me}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('Ledger exported as CSV.', true);
}

function handleAction(act, d, trigger) {
  if (act === 'tog') { expanded.has(d.o) ? expanded.delete(d.o) : expanded.add(d.o); renderList(); return; }
  if (act === 'cat') { filters.cat = d.cat; render(); return; }
  if (act === 'focus') { filters = { q: d.o, cat: '', lvl: '', sort: filters.sort }; render(); return; }
  if (act === 'csv') { exportCSV(); return; }
  if (act === 'theme') { applyTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'); return; }
  if (act === 'close') { closeModal(); return; }
  if (act === 'rmsl') { pendingSlots.splice(+d.i, 1); render(); return; }

  if (act === 'book') {
    const res = bookSession(state, d.o, d.s);
    if (!res.ok) return toast(res.error, false);
    saveState(); render();
    openModal(`<h3>Booking Confirmed ✓</h3>
      <p class="mu" style="margin-bottom:10px">Your seat is reserved and credits have been updated.</p>
      <p>Booking ID: <b>${res.booking.id}</b></p>
      <p><b>${esc(res.offer.title)}</b> with ${esc(getMember(state, res.offer.m).n)}<br>${formatTime(res.booking.t)} · ${res.offer.d} min</p>
      <p>${res.offer.c} credit(s) deducted. New balance: <b>${getBalance(state, state.me)} credits</b>.</p>
      <div style="display:flex;justify-content:flex-end;margin-top:14px"><button class="b p" data-act="close">Done</button></div>`, trigger);
  } else if (act === 'cancel') {
    const res = previewCancel(state, d.b);
    if (!res.ok) return toast(res.error, false);
    openModal(`<h3>Cancel ${res.booking.id}?</h3>
      <p>${res.full ? 'More than 2 hours before start: <b>100% full refund</b>' : 'Less than 2 hours before start: <b>50% refund (rounded down)</b>'}.</p>
      <p>You will receive <b>${res.refund}</b> of ${res.booking.c} credit(s), and the slot will reopen.</p>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px">
        <button class="b" data-act="close">Keep Booking</button>
        <button class="b p" data-act="do-cancel" data-b="${res.booking.id}">Confirm Cancel</button>
      </div>`, trigger);
  } else if (act === 'do-cancel') {
    const res = executeCancel(state, d.b);
    if (!res.ok) return toast(res.error, false);
    closeModal(); saveState(); render();
    toast(`Cancelled ${res.booking.id}. ${res.refund} credit(s) refunded${res.full ? ' (full)' : ' (50%, rounded down)'}. Slot reopened.`, true);
  } else if (act === 'complete') {
    const res = completeSession(state, d.b);
    if (!res.ok) return toast(res.error, false);
    saveState(); render();
    toast(`${res.booking.id} completed. You earned ${res.booking.c} credit(s).`, true);
  } else if (act === 'rate') {
    const res = rateSession(state, d.b, +$('#r-' + d.b).value);
    if (!res.ok) return toast(res.error, false);
    saveState(); render();
    toast(`Thanks! "${res.offer.title}" now averages ★ ${getAverageRating(res.offer).toFixed(1)}.`, true);
  } else if (act === 'addsl') {
    const val = $('#sl').value, t = new Date(val).getTime();
    if (!val || Number.isNaN(t)) return toast('Pick a date and time for the slot first.', false);
    if (t <= Date.now()) return toast('A slot must start in the future.', false);
    if (pendingSlots.includes(t)) return toast('That slot is already added.', false);
    pendingSlots.push(t); render();
  } else if (act === 'mk') {
    const res = createOffer(state, offerForm, pendingSlots);
    if (!res.ok) return toast(res.error, false);
    pendingSlots = []; offerForm = defaultForm(); saveState(); render();
    toast(`Offer "${res.offer.title}" published with ${res.offer.slots.length} slot(s).`, true);
  } else if (act === 'reset') {
    openModal(`<h3>Reset Demo Data?</h3>
      <p class="mu">This restores all 5 members, 13 offers, bookings, and ledgers to the starting state.</p>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:16px">
        <button class="b" data-act="close">Cancel</button>
        <button class="b p" data-act="do-reset">Reset</button>
      </div>`, trigger);
  } else if (act === 'do-reset') {
    state = seedState(); offerForm = defaultForm(); pendingSlots = []; expanded.clear();
    closeModal(); saveState(); render(); toast('Demo data reset.', true);
  }
}

document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-act],[data-v]');
  if (!t) return;
  if (t.dataset.v) { view = t.dataset.v; render(); return; }
  handleAction(t.dataset.act, t.dataset, t);
});

document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'q') filters.q = t.value;
  else if (t.id === 'lvl') filters.lvl = t.value;
  else if (t.id === 'srt') filters.sort = t.value;
  else if (t.closest('#of') && t.name) offerForm[t.name] = t.value;
  else return;
  if (view === 'market') renderList();
});

$('#dlg').addEventListener('close', () => {
  if (lastTrigger?.focus) lastTrigger.focus();
  lastTrigger = null;
});

$('#me').addEventListener('change', (e) => {
  state.me = e.target.value;
  saveState();
  render();
});

applyTheme(localStorage.getItem(THEME_KEY) || 'light');
if (!getMember(state, state.me)) state.me = 'm1';
saveState();
render();

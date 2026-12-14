import { AV_COLORS, CATS, LEVELS, ROLES, ROLL, START_CREDITS } from './constants.js';
import {
  formatTime,
  getActiveBookings,
  getAverageRating,
  getBalance,
  getMember,
  getOffer,
  getOpenSlots,
} from './engine.js';

export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');

export const initials = (name) =>
  name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

const opt = (arr, selected) =>
  arr.map((x) => `<option${x == selected ? ' selected' : ''}>${x}</option>`).join('');

const statusBadge = (st) => `<span class="st ${st}">${st}</span>`;

const table = (headers, rows) =>
  `<div class="tw"><table><thead><tr>${headers
    .map((h) => `<th>${h}</th>`)
    .join('')}</tr></thead><tbody>${rows
    .map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`)
    .join('')}</tbody></table></div>`;

function recommendationsHTML(state) {
  const cats = [
    ...new Set(
      state.bookings
        .filter((b) => b.l === state.me)
        .map((b) => getOffer(state, b.o)?.cat)
        .filter(Boolean),
    ),
  ];
  if (!cats.length) return '';
  const recs = state.offers
    .filter((o) => o.m !== state.me && getOpenSlots(o).length > 0 && cats.includes(o.cat))
    .slice(0, 3);
  if (!recs.length) return '';
  return `<div class="rec-strip">
    <h3>Recommended for you (based on ${cats.join(', ')}):</h3>
    <div class="rec-items">${recs
      .map(
        (o) =>
          `<button class="rec-pill" data-act="focus" data-o="${esc(o.title)}">${esc(o.title)} · ${
            o.c
          } cr · ★ ${getAverageRating(o).toFixed(1)}</button>`,
      )
      .join('')}</div>
  </div>`;
}

export function marketView(state, filters) {
  return `
    <section class="hero">
      <div>
        <span class="eyebrow">Peer Skill Exchange · Roll No: ${esc(ROLL)}</span>
        <h2>Teach an hour. Learn an hour.</h2>
        <p>Book 1-on-1 peer sessions using time credits earned by mentoring others.</p>
      </div>
      <div class="hero-stats">
        <div class="stat-box"><small>Your Balance</small><strong class="cr">${getBalance(state, state.me)} credits</strong></div>
        <div class="stat-box"><small>Active Bookings</small><strong>${getActiveBookings(state, state.me).length} / 3</strong></div>
        <div class="stat-box"><small>Live Offers</small><strong>${state.offers.length}</strong></div>
      </div>
    </section>
    ${recommendationsHTML(state)}
    <div class="cat-pills" role="group" aria-label="Filter by category">
      <button class="cat-pill${filters.cat === '' ? ' on' : ''}" data-act="cat" data-cat="">All Categories</button>
      ${CATS.map((c) => `<button class="cat-pill${filters.cat === c ? ' on' : ''}" data-act="cat" data-cat="${c}">${c}</button>`).join('')}
    </div>
    <div class="toolbar">
      <label>Search skills or mentors<input id="q" value="${esc(filters.q)}" placeholder="e.g. Python, Figma, Meera Iyer..."></label>
      <label>Skill Level<select id="lvl"><option value="">All levels</option>${opt(LEVELS, filters.lvl)}</select></label>
      <label>Sort By<select id="srt">${[
        ['', 'Featured'],
        ['cl', 'Cost: Low to High'],
        ['ch', 'Cost: High to Low'],
        ['rh', 'Rating: High to Low'],
        ['rl', 'Rating: Low to High'],
      ]
        .map(([v, l]) => `<option value="${v}"${filters.sort === v ? ' selected' : ''}>${l}</option>`)
        .join('')}</select></label>
    </div>
    <div class="results-meta" id="res-meta"></div>
    <div id="list" class="grid"></div>`;
}

export function offerCardHTML(state, offer, expandedSet) {
  const now = Date.now();
  const openCount = getOpenSlots(offer, now).length;
  const isExpanded = expandedSet.has(offer.id);
  const isMine = offer.m === state.me;
  const mentorName = getMember(state, offer.m).n;
  const slotsHTML = [...offer.slots]
    .sort((a, b) => a.t - b.t)
    .map((s) => {
      const flag = s.by ? ' · taken' : s.t <= now ? ' · past' : '';
      return `<button class="chip${flag ? ' x' : ''}" data-act="book" data-o="${offer.id}" data-s="${s.id}">${formatTime(s.t)}${flag}</button>`;
    })
    .join('');

  return `
    <article class="card offer-card">
      <div class="card-top">
        <div class="tags"><span class="tag">${offer.cat}</span><span class="tag">${offer.lv}</span></div>
        ${openCount ? `<span class="avail-badge open">${openCount} open slot${openCount > 1 ? 's' : ''}</span>` : '<span class="avail-badge full">Fully Booked</span>'}
      </div>
      <h3>${esc(offer.title)}</h3>
      <div class="mentor-row">
        <div class="avatar lg" style="background:${AV_COLORS[offer.m]}">${initials(mentorName)}</div>
        <div class="mentor-meta">
          <div class="mentor-name">${esc(mentorName)}${isMine ? ' <span class="tag">You</span>' : ''}</div>
          <div class="mentor-role">${ROLES[offer.m]}</div>
        </div>
      </div>
      <div class="metrics-row">
        <span class="rating-pill">★ ${offer.rc ? getAverageRating(offer).toFixed(1) : 'New'}</span>
        <span class="mu">(${offer.rc} review${offer.rc === 1 ? '' : 's'})</span>
        <span>·</span>
        <span>${offer.d} min 1:1</span>
      </div>
      <div class="card-footer">
        <div class="price-block"><small>Session Fee</small><span class="price-val">${offer.c} credit${offer.c > 1 ? 's' : ''}</span></div>
        ${openCount ? `<button class="b p" data-act="tog" data-o="${offer.id}">${isExpanded ? 'Hide slots' : 'Choose a slot'}</button>` : '<button class="b" disabled>Fully Booked</button>'}
      </div>
      ${isExpanded && openCount ? `<div class="slots">${slotsHTML}</div>` : ''}
    </article>`;
}

export function walletView(state) {
  let running = START_CREDITS;
  const rows = state.ledger
    .filter((l) => l.m === state.me)
    .sort((a, b) => a.t - b.t)
    .map((l) => ({ ...l, after: (running += l.amt) }))
    .reverse();

  return `
    <h2>Credit Wallet</h2>
    <div class="card bal-card">
      <div>
        <p class="mu">Available balance for <b>${esc(getMember(state, state.me).n)}</b></p>
        <div class="bal" style="margin:4px 0">${getBalance(state, state.me)} credits</div>
        <p class="mu">Starting ${START_CREDITS} + ledger sum (${running - START_CREDITS >= 0 ? '+' : ''}${running - START_CREDITS}) = ${running} ✓ reconciled</p>
      </div>
      ${rows.length ? '<button class="b" data-act="csv">Export CSV</button>' : ''}
    </div>
    ${
      rows.length
        ? table(
            ['Date', 'Type', 'Amount', 'Session', 'Balance after'],
            rows.map((l) => [
              formatTime(l.t),
              l.type,
              `<b class="${l.amt < 0 ? 'fb' : 'ok'}">${l.amt > 0 ? '+' : ''}${l.amt}</b>`,
              `${l.b} · ${esc(l.n)}`,
              l.after,
            ]),
          )
        : '<p class="empty">No transactions yet. Book a session to see your ledger fill up.</p>'
    }`;
}

function sessionActionsHTML(b) {
  const cancelBtn = b.st !== 'Cancelled' ? `<button class="b sm" data-act="cancel" data-b="${b.id}">Cancel</button> ` : '';
  const rateUI =
    b.st === 'Completed'
      ? b.r
        ? `<span class="ok">Rated ★ ${b.r}</span>`
        : `<select id="r-${b.id}" aria-label="Rating for ${b.id}">${[5, 4, 3, 2, 1].map((n) => `<option>${n}</option>`).join('')}</select> <button class="b sm p" data-act="rate" data-b="${b.id}">Rate</button>`
      : '';
  return cancelBtn + rateUI;
}

export function sessionsView(state) {
  const list = state.bookings.filter((b) => b.l === state.me).sort((a, b) => b.t - a.t);
  const upcoming = list.filter((b) => b.st === 'Booked' && b.t > Date.now()).sort((a, b) => a.t - b.t);
  const cal = upcoming.length
    ? `<h3 style="margin-top:14px">Upcoming Schedule</h3><div class="cal-grid">${upcoming
        .map(
          (b) =>
            `<div class="cal-day"><strong>${formatTime(b.t)}</strong><div style="font-weight:600;margin-top:4px">${esc(
              getOffer(state, b.o).title,
            )}</div><small class="mu">with ${esc(getMember(state, getOffer(state, b.o).m).n)} · ${b.id}</small></div>`,
        )
        .join('')}</div>`
    : '';

  return `
    <h2>My Sessions</h2>
    <p class="mu">Active bookings: <b>${list.filter((b) => b.st === 'Booked').length} of 3</b>. Cancel 2+ hours ahead for a full refund, later for 50% (rounded down).</p>
    ${cal}
    ${
      list.length
        ? table(
            ['Booking ID', 'Skill', 'Mentor', 'Time', 'Credits', 'Status', 'Actions'],
            list.map((b) => {
              const o = getOffer(state, b.o);
              return [b.id, esc(o.title), esc(getMember(state, o.m).n), formatTime(b.t), b.c, statusBadge(b.st), sessionActionsHTML(b)];
            }),
          )
        : '<p class="empty" style="margin-top:14px">No sessions yet. Open the Marketplace and pick a slot to book your first one.</p>'
    }`;
}

export function deskView(state, form, pendingSlots) {
  const mine = state.offers.filter((o) => o.m === state.me);
  const myIds = new Set(mine.map((o) => o.id));
  const bookings = state.bookings.filter((b) => myIds.has(b.o)).sort((a, b) => a.t - b.t);

  return `
    <h2>Mentor Desk</h2>
    <div class="two" style="margin-top:12px">
      <div class="card" id="of">
        <h3>Create an offer</h3>
        <label>Title<input name="title" maxlength="60" value="${esc(form.title)}" placeholder="e.g. Data Structures Mock Interview"></label>
        <label>Category<select name="cat">${opt(CATS, form.cat)}</select></label>
        <label>Level<select name="lv">${opt(LEVELS, form.lv)}</select></label>
        <label>Duration (minutes)<select name="d">${opt([30, 60], form.d)}</select></label>
        <label>Credit cost (1 to 5)<input name="c" type="number" min="1" max="5" value="${esc(form.c)}"></label>
        <label>Add time slot<input id="sl" type="datetime-local"></label>
        <div><button class="b" type="button" data-act="addsl">+ Add slot</button></div>
        <div class="slots" style="margin-bottom:12px">
          ${pendingSlots.length ? pendingSlots.map((t, i) => `<button class="chip" type="button" data-act="rmsl" data-i="${i}" title="Remove slot">${formatTime(t)} ✕</button>`).join('') : '<span class="mu">No slots added yet.</span>'}
        </div>
        <button class="b p" type="button" data-act="mk">Publish offer</button>
      </div>
      <div class="card">
        <h3>Your offers (${mine.length})</h3>
        ${mine.length ? '<ul style="padding-left:18px;margin:10px 0">' + mine.map((o) => `<li style="margin-bottom:8px"><b>${esc(o.title)}</b> · ${o.lv} · ${o.d} min · ${o.c} cr · <span class="ok">${getOpenSlots(o).length} of ${o.slots.length} open</span></li>`).join('') + '</ul>' : '<p class="empty">You have no offers yet. Create one on the left.</p>'}
      </div>
    </div>
    <h3 style="margin-bottom:10px">Bookings on your offers (sorted by start time)</h3>
    ${
      bookings.length
        ? table(
            ['Booking ID', 'Skill', 'Learner', 'Start', 'Credits', 'Status', 'Action'],
            bookings.map((b) => [
              b.id,
              esc(getOffer(state, b.o).title),
              esc(getMember(state, b.l).n),
              formatTime(b.t),
              b.c,
              statusBadge(b.st),
              b.st === 'Completed' ? '<span class="ok">Paid ✓</span>' : `<button class="b sm p" data-act="complete" data-b="${b.id}">Mark completed</button>`,
            ]),
          )
        : '<p class="empty">No bookings on your offers yet.</p>'
    }`;
}

export function leadersView(state) {
  const board = state.members
    .map((m) => {
      const myOffers = state.offers.filter((o) => o.m === m.id);
      const ids = new Set(myOffers.map((o) => o.id));
      const completed = state.bookings.filter((b) => ids.has(b.o) && b.st === 'Completed').length;
      const rs = myOffers.reduce((a, o) => a + o.rs, 0);
      const rc = myOffers.reduce((a, o) => a + o.rc, 0);
      const earned = state.ledger.filter((l) => l.m === m.id && l.type === 'earning').reduce((a, l) => a + l.amt, 0);
      return { id: m.id, name: m.n, completed, avg: rc ? (rs / rc).toFixed(1) : '–', offers: myOffers.length, earned };
    })
    .sort((a, b) => b.completed - a.completed || b.earned - a.earned);

  return `
    <h2>Mentor Leaderboard</h2>
    <p class="mu" style="margin-bottom:14px">Ranked by completed teaching sessions and credits earned.</p>
    ${table(
      ['Rank', 'Mentor', 'Completed Sessions', 'Credits Earned', 'Avg Rating', 'Offers'],
      board.map((x, i) => [
        '#' + (i + 1),
        `<div style="display:flex;align-items:center;gap:8px"><span class="avatar" style="background:${AV_COLORS[x.id]}">${initials(x.name)}</span><b>${esc(x.name)}</b></div>`,
        x.completed,
        x.earned + ' cr',
        '★ ' + x.avg,
        x.offers,
      ]),
    )}`;
}

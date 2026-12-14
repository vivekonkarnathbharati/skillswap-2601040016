import { CATS, HOUR_MS, LEVELS, MAX_ACTIVE_BOOKINGS, START_CREDITS } from './constants.js';

export const getMember = (state, id) => state.members.find((m) => m.id === id);
export const getOffer = (state, id) => state.offers.find((o) => o.id === id);
export const getAverageRating = (offer) => (offer.rc ? offer.rs / offer.rc : 0);

export function getBalance(state, memberId) {
  return START_CREDITS + state.ledger
    .filter((l) => l.m === memberId)
    .reduce((sum, l) => sum + l.amt, 0);
}

export function getActiveBookings(state, memberId) {
  return state.bookings.filter((b) => b.l === memberId && b.st === 'Booked');
}

export function getOpenSlots(offer, now = Date.now()) {
  return offer.slots.filter((s) => !s.by && s.t > now);
}

export function formatTime(ts) {
  return new Date(ts).toLocaleString([], {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function bookSession(state, offerId, slotId, now = Date.now()) {
  const offer = getOffer(state, offerId);
  const slot = offer?.slots.find((s) => s.id === slotId);
  if (!offer || !slot) return { ok: false, error: 'Offer or time slot not found.' };
  if (offer.m === state.me) return { ok: false, error: 'You cannot book your own offer.' };
  if (slot.by) return { ok: false, error: 'This slot is already taken. Please choose another slot.' };
  if (slot.t <= now) return { ok: false, error: 'This slot is in the past and cannot be booked.' };

  const active = getActiveBookings(state, state.me);
  if (active.length >= MAX_ACTIVE_BOOKINGS) {
    return {
      ok: false,
      error: 'Booking limit reached: you already have 3 active bookings. Cancel or complete one first.',
    };
  }

  const end = slot.t + offer.d * 6e4;
  const clash = active.find((b) => b.t < end && slot.t < b.e);
  if (clash) {
    const clashTitle = getOffer(state, clash.o)?.title || clash.o;
    return {
      ok: false,
      error: `Time clash: this overlaps your session "${clashTitle}" (${formatTime(clash.t)}).`,
    };
  }

  const currentBal = getBalance(state, state.me);
  if (currentBal < offer.c) {
    return {
      ok: false,
      error: `Not enough credits: this costs ${offer.c} but you have ${currentBal}.`,
    };
  }

  const booking = {
    id: 'BK-' + state.seq++,
    o: offerId,
    s: slotId,
    l: state.me,
    t: slot.t,
    e: end,
    c: offer.c,
    st: 'Booked',
    r: 0,
  };
  slot.by = booking.id;
  state.bookings.push(booking);
  state.ledger.push({
    m: state.me,
    type: 'booking',
    amt: -offer.c,
    t: now,
    b: booking.id,
    n: offer.title,
  });
  return { ok: true, booking, offer };
}

export function previewCancel(state, bookingId, now = Date.now()) {
  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking || booking.l !== state.me) {
    return { ok: false, error: 'Booking not found for this member.' };
  }
  if (booking.st !== 'Booked') {
    return { ok: false, error: `Only Booked sessions can be cancelled. This one is ${booking.st}.` };
  }
  const remaining = booking.t - now;
  if (remaining <= 0) {
    return { ok: false, error: 'This session has already started, so it can no longer be cancelled.' };
  }
  const full = remaining >= 2 * HOUR_MS;
  const refund = full ? booking.c : Math.floor(booking.c / 2);
  return { ok: true, booking, full, refund };
}

export function executeCancel(state, bookingId, now = Date.now()) {
  const check = previewCancel(state, bookingId, now);
  if (!check.ok) return check;
  const { booking, full, refund } = check;
  const offer = getOffer(state, booking.o);
  booking.st = 'Cancelled';
  const slot = offer.slots.find((s) => s.id === booking.s);
  if (slot) slot.by = null;
  state.ledger.push({
    m: booking.l,
    type: 'refund',
    amt: refund,
    t: now,
    b: booking.id,
    n: offer.title,
  });
  return { ok: true, booking, full, refund };
}

export function completeSession(state, bookingId, now = Date.now()) {
  const booking = state.bookings.find((b) => b.id === bookingId);
  const offer = booking && getOffer(state, booking.o);
  if (!booking || !offer || offer.m !== state.me) {
    return { ok: false, error: 'Only the mentor of this offer can complete it.' };
  }
  if (booking.st === 'Cancelled') {
    return { ok: false, error: 'A cancelled session cannot be marked as completed.' };
  }
  if (booking.st === 'Completed') {
    return { ok: false, error: 'This session is already completed.' };
  }
  if (now < booking.t) {
    return {
      ok: false,
      error: `Too early: this session starts ${formatTime(booking.t)}. You can complete it only after it starts.`,
    };
  }
  booking.st = 'Completed';
  state.ledger.push({
    m: state.me,
    type: 'earning',
    amt: booking.c,
    t: now,
    b: booking.id,
    n: offer.title,
  });
  return { ok: true, booking };
}

export function rateSession(state, bookingId, stars) {
  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking || booking.l !== state.me) {
    return { ok: false, error: 'Booking not found for this member.' };
  }
  if (booking.st !== 'Completed') {
    return { ok: false, error: 'You can rate only Completed sessions.' };
  }
  if (booking.r) {
    return { ok: false, error: 'You have already rated this session. One rating per session.' };
  }
  if (!(stars >= 1 && stars <= 5)) {
    return { ok: false, error: 'Choose a rating from 1 to 5.' };
  }
  const offer = getOffer(state, booking.o);
  offer.rs += stars;
  offer.rc += 1;
  booking.r = stars;
  return { ok: true, offer };
}

export function createOffer(state, form, pendingSlots) {
  const title = form.title.trim();
  const cost = Number(form.c);
  const duration = Number(form.d);
  if (title.length < 3) return { ok: false, error: 'Enter a title of at least 3 characters.' };
  if (!CATS.includes(form.cat) || !LEVELS.includes(form.lv)) {
    return { ok: false, error: 'Choose a valid category and level.' };
  }
  if (![30, 60].includes(duration)) return { ok: false, error: 'Duration must be 30 or 60 minutes.' };
  if (!Number.isInteger(cost) || cost < 1 || cost > 5) {
    return { ok: false, error: 'Credit cost must be a whole number from 1 to 5.' };
  }
  if (!pendingSlots.length) {
    return { ok: false, error: 'Add at least one time slot before publishing.' };
  }
  const sorted = [...pendingSlots].sort((a, b) => a - b);
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] < sorted[i - 1] + duration * 6e4) {
      return { ok: false, error: `Two slots overlap. Keep slots at least ${duration} minutes apart.` };
    }
  }
  const offer = {
    id: 'o' + (state.offers.length + 1),
    title,
    m: state.me,
    cat: form.cat,
    lv: form.lv,
    d: duration,
    c: cost,
    rs: 0,
    rc: 0,
    slots: sorted.map((t) => ({ id: 's' + ++state.sq, t, by: null })),
  };
  state.offers.push(offer);
  return { ok: true, offer };
}

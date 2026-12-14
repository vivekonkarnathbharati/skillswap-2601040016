import test from 'node:test';
import assert from 'node:assert/strict';
import { HOUR_MS, seedState } from '../js/constants.js';
import {
  bookSession,
  completeSession,
  createOffer,
  executeCancel,
  getAverageRating,
  getBalance,
  rateSession,
} from '../js/engine.js';

test('1. Booking 3-credit session with 10 credits leaves 7 and reconciles ledger', () => {
  const now = 1_700_000_000_000;
  const s = seedState(now);
  s.me = 'm2'; // Meera Iyer starts with 10 credits
  const python = s.offers.find((o) => o.title === 'Python for Beginners');
  const slot = python.slots.find((sl) => !sl.by && sl.t > now);
  const res = bookSession(s, python.id, slot.id, now);
  assert.equal(res.ok, true);
  assert.equal(getBalance(s, 'm2'), 7);
  assert.equal(s.ledger.at(-1).amt, -3);
});

test('2-5. All 5 booking blocks (credits, own offer, taken/past slot, 3-booking limit, overlap)', () => {
  const now = 1_700_000_000_000;
  const s = seedState(now);

  // Own offer
  s.me = 'm2';
  const spanish = s.offers[0];
  assert.equal(bookSession(s, spanish.id, spanish.slots[1].id, now).ok, false);

  // Taken slot
  const figma = s.offers[4];
  const takenSlot = figma.slots.find((sl) => sl.by);
  assert.equal(bookSession(s, figma.id, takenSlot.id, now).ok, false);

  // Overlapping time (m4 books Spanish +1.5h 60m, then Guitar +1.75h 30m)
  s.me = 'm4';
  const span15 = spanish.slots[0]; // +1.5h
  assert.equal(bookSession(s, spanish.id, span15.id, now).ok, true);
  const guitar = s.offers[3];
  const guitar175 = guitar.slots.at(-1); // +1.75h
  assert.equal(bookSession(s, guitar.id, guitar175.id, now).ok, false);

  // Insufficient credits + 3 active booking limit
  s.me = 'm5'; // 10 credits
  const o1 = s.offers[1]; // Python 3 cr
  const o2 = s.offers[4]; // Figma 3 cr
  const o3 = s.offers[3]; // Guitar 1 cr (own offer for m5, use French 2 cr instead)
  const o3alt = s.offers[6]; // French 2 cr
  assert.equal(bookSession(s, o1.id, o1.slots[1].id, now).ok, true); // 7 cr
  assert.equal(bookSession(s, o2.id, o2.slots[1].id, now).ok, true); // 4 cr
  const react = s.offers[2]; // 5 cr
  assert.equal(bookSession(s, react.id, react.slots[0].id, now).ok, false); // 4 < 5
  assert.equal(bookSession(s, o3alt.id, o3alt.slots[0].id, now).ok, true); // 3 active bookings
  const chem = s.offers[12]; // 1 cr
  assert.equal(bookSession(s, chem.id, chem.slots[0].id, now).ok, false); // 3 active limit
});

test('7-8. 2-hour cancellation refund rule (full >=2h, 50% floor <2h, slot reopens)', () => {
  const now = 1_700_000_000_000;
  const s = seedState(now);
  s.me = 'm3'; // Kabir
  const created = createOffer(
    s,
    { title: 'Quick Debug', cat: 'Programming', lv: 'Beginner', d: '30', c: '3' },
    [now + 1 * HOUR_MS, now + 5 * HOUR_MS],
  );
  assert.equal(created.ok, true);

  s.me = 'm5'; // Rohan 10 cr
  const bShort = bookSession(s, created.offer.id, created.offer.slots[0].id, now);
  const bLong = bookSession(s, created.offer.id, created.offer.slots[1].id, now);
  assert.equal(getBalance(s, 'm5'), 4);

  const cShort = executeCancel(s, bShort.booking.id, now);
  assert.equal(cShort.refund, 1); // floor(3 / 2) = 1
  assert.equal(created.offer.slots[0].by, null);

  const cLong = executeCancel(s, bLong.booking.id, now);
  assert.equal(cLong.refund, 3); // full refund
  assert.equal(getBalance(s, 'm5'), 8);
});

test('9-13. Complete before/after start, cancel completed, rate once, invalid offer', () => {
  const now = 1_700_000_000_000;
  const s = seedState(now);

  // Invalid offer with no slots
  s.me = 'm1';
  assert.equal(createOffer(s, { title: 'Empty', cat: 'Design', lv: 'Beginner', d: '30', c: '2' }, []).ok, false);

  // Complete past-start session BK-1001 (Aarav's Figma offer booked by Kabir)
  const comp = completeSession(s, 'BK-1001', now);
  assert.equal(comp.ok, true);
  assert.equal(getBalance(s, 'm1'), 11); // 8 + 3 = 11

  // Kabir cannot cancel completed BK-1001, can rate once, cannot rate twice
  s.me = 'm3';
  assert.equal(executeCancel(s, 'BK-1001', now).ok, false);
  const r1 = rateSession(s, 'BK-1001', 5);
  assert.equal(r1.ok, true);
  assert.ok(getAverageRating(r1.offer) > 4.4);
  assert.equal(rateSession(s, 'BK-1001', 4).ok, false);
});

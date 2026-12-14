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
  const ownRes = bookSession(s, spanish.id, spanish.slots[1].id, now);
  assert.equal(ownRes.ok, false);
  assert.match(ownRes.error, /own offer/i);

  // Taken slot
  const figma = s.offers[4];
  const takenSlot = figma.slots.find((sl) => sl.by);
  const takenRes = bookSession(s, figma.id, takenSlot.id, now);
  assert.equal(takenRes.ok, false);
  assert.match(takenRes.error, /already taken/i);

  // Past free slot (French Pronunciation seeded with addPastSlot(6, -3), mentored by m2)
  s.me = 'm1';
  const french = s.offers[6];
  const pastFreeSlot = french.slots.find((sl) => !sl.by && sl.t <= now);
  assert.ok(pastFreeSlot, 'Seed state should include an unbooked past slot on French Pronunciation');
  const pastRes = bookSession(s, french.id, pastFreeSlot.id, now);
  assert.equal(pastRes.ok, false);
  assert.match(pastRes.error, /in the past/i);

  // Overlapping time (m4 books Spanish +1.5h 60m, then Guitar +1.75h 30m)
  s.me = 'm4';
  const span15 = spanish.slots[0]; // +1.5h
  assert.equal(bookSession(s, spanish.id, span15.id, now).ok, true);
  const guitar = s.offers[3];
  const guitar175 = guitar.slots.at(-1); // +1.75h
  const overlapRes = bookSession(s, guitar.id, guitar175.id, now);
  assert.equal(overlapRes.ok, false);
  assert.match(overlapRes.error, /overlaps/i);

  // Insufficient credits + 3 active booking limit
  s.me = 'm5'; // 10 credits
  const o1 = s.offers[1]; // Python 3 cr
  const o2 = s.offers[4]; // Figma 3 cr
  const o3alt = s.offers[6]; // French 2 cr
  assert.equal(bookSession(s, o1.id, o1.slots[1].id, now).ok, true); // 7 cr
  assert.equal(bookSession(s, o2.id, o2.slots[1].id, now).ok, true); // 4 cr
  const react = s.offers[2]; // 5 cr
  const lowBalRes = bookSession(s, react.id, react.slots[0].id, now);
  assert.equal(lowBalRes.ok, false); // 4 < 5
  assert.match(lowBalRes.error, /Not enough credits/i);

  assert.equal(bookSession(s, o3alt.id, o3alt.slots[0].id, now).ok, true); // 3 active bookings
  const chem = s.offers[12]; // 1 cr
  const limitRes = bookSession(s, chem.id, chem.slots[0].id, now);
  assert.equal(limitRes.ok, false); // 3 active limit
  assert.match(limitRes.error, /Booking limit reached/i);
});

test('7-8. 2-hour cancellation refund rule (full >=2h, 50% floor <2h, slot reopens, started block)', () => {
  const now = 1_700_000_000_000;
  const s = seedState(now);

  // Cannot cancel already-started booking (BK-1000 started -2h ago for m1)
  s.me = 'm1';
  const startedCancel = executeCancel(s, 'BK-1000', now);
  assert.equal(startedCancel.ok, false);
  assert.match(startedCancel.error, /already started/i);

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
  assert.equal(cShort.ok, true);
  assert.equal(cShort.refund, 1); // floor(3 / 2) = 1
  assert.equal(created.offer.slots[0].by, null);

  const cLong = executeCancel(s, bLong.booking.id, now);
  assert.equal(cLong.ok, true);
  assert.equal(cLong.refund, 3); // full refund
  assert.equal(getBalance(s, 'm5'), 8);
});

test('9-13. Complete before/after start, cancel completed, rate once, invalid offer', () => {
  const now = 1_700_000_000_000;
  const s = seedState(now);

  // Invalid offer with no slots & overlapping slots
  s.me = 'm1';
  const emptyOffer = createOffer(s, { title: 'Empty', cat: 'Design', lv: 'Beginner', d: '30', c: '2' }, []);
  assert.equal(emptyOffer.ok, false);
  assert.match(emptyOffer.error, /at least one time slot/i);

  const overlapOffer = createOffer(
    s,
    { title: 'Overlap', cat: 'Design', lv: 'Beginner', d: '60', c: '2' },
    [now + 2 * HOUR_MS, now + 2.5 * HOUR_MS],
  );
  assert.equal(overlapOffer.ok, false);
  assert.match(overlapOffer.error, /overlap/i);

  // Complete before start MUST fail (BK-1002 is m4's future booking on m1's Japanese offer)
  const earlyComp = completeSession(s, 'BK-1002', now);
  assert.equal(earlyComp.ok, false);
  assert.match(earlyComp.error, /Too early|after it starts/i);

  // Complete past-start session BK-1001 (Aarav's Figma offer booked by Kabir)
  const comp = completeSession(s, 'BK-1001', now);
  assert.equal(comp.ok, true);
  assert.equal(getBalance(s, 'm1'), 11); // 8 + 3 = 11

  // Kabir cannot cancel completed BK-1001, can rate once, cannot rate twice
  s.me = 'm3';
  const cancelComp = executeCancel(s, 'BK-1001', now);
  assert.equal(cancelComp.ok, false);
  assert.match(cancelComp.error, /Only Booked sessions/i);

  const r1 = rateSession(s, 'BK-1001', 5);
  assert.equal(r1.ok, true);
  assert.ok(getAverageRating(r1.offer) > 4.4);
  const r2 = rateSession(s, 'BK-1001', 4);
  assert.equal(r2.ok, false);
  assert.match(r2.error, /already rated/i);
});

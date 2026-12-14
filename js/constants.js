export const ROLL = '2601040016';
export const STORAGE_KEY = 'skillswap_v2_' + ROLL;
export const THEME_KEY = 'skillswap_theme';
export const START_CREDITS = 10;
export const HOUR_MS = 36e5;
export const MAX_ACTIVE_BOOKINGS = 3;
export const CATS = ['Language', 'Programming', 'Music', 'Design', 'Academics'];
export const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];

export const AV_COLORS = {
  m1: 'linear-gradient(135deg,#0f766e,#0ea5e9)',
  m2: 'linear-gradient(135deg,#7c3aed,#ec4899)',
  m3: 'linear-gradient(135deg,#2563eb,#06b6d4)',
  m4: 'linear-gradient(135deg,#d97706,#ef4444)',
  m5: 'linear-gradient(135deg,#059669,#84cc16)',
};

export const ROLES = {
  m1: 'Product Designer · Piano & Japanese',
  m2: 'Polyglot Coach · Spanish & French',
  m3: 'CS Tutor · Python, Calculus & Speaking',
  m4: 'Full-Stack Mentor · React, SQL & Chem',
  m5: 'Creative Lead · Guitar & Branding',
};

const SEED_OFFERS = [
  ['Conversational Spanish', 2, 'Language', 0, 60, 2, 18, 4],
  ['Python for Beginners', 3, 'Programming', 0, 60, 3, 23, 5],
  ['React Hooks Deep Dive', 4, 'Programming', 2, 60, 5, 19, 4],
  ['Guitar Chords Basics', 5, 'Music', 0, 30, 1, 9, 2],
  ['Figma UI Design', 1, 'Design', 1, 60, 3, 22, 5],
  ['Calculus Problem Solving', 3, 'Academics', 1, 60, 4, 14, 3],
  ['French Pronunciation', 2, 'Language', 1, 30, 2, 17, 4],
  ['SQL Query Mastery', 4, 'Programming', 1, 60, 4, 24, 5],
  ['Piano Sight Reading', 1, 'Music', 2, 60, 5, 9, 2],
  ['Logo & Branding Basics', 5, 'Design', 0, 30, 2, 12, 3],
  ['Organic Chemistry Tips', 4, 'Academics', 2, 60, 5, 4, 1],
  ['Japanese Hiragana Starter', 1, 'Language', 0, 30, 1, 14, 3],
  ['Public Speaking Confidence', 3, 'Academics', 0, 30, 1, 13, 3],
];

export function seedState(now = Date.now()) {
  const mk = (h) => Math.round((now + h * HOUR_MS) / 6e4) * 6e4;
  let k = 0;
  const members = ['Aarav Mehta', 'Meera Iyer', 'Kabir Shah', 'Isha Rao', 'Rohan Das'].map(
    (n, i) => ({ id: 'm' + (i + 1), n }),
  );

  const offers = SEED_OFFERS.map((d, i) => {
    const hs =
      i === 0
        ? [1.5, 6, 30, 55, 100]
        : i === 1
          ? [4, 27, 52, 77, 140]
          : i === 11
            ? [20]
            : [0, 1, 2, 3].map((j) => ((i * 17 + j * 37) % 160) + 2);
    if (i === 2) hs.push(4.5);
    if (i === 3) hs.push(1.75);
    return {
      id: 'o' + (i + 1),
      title: d[0],
      m: 'm' + d[1],
      cat: d[2],
      lv: LEVELS[d[3]],
      d: d[4],
      c: d[5],
      rs: d[6],
      rc: d[7],
      slots: hs.map((h) => ({ id: 's' + ++k, t: mk(h), by: null })),
    };
  });

  const bookings = [];
  const ledger = [];
  const addSeedBooking = (oi, learnerIdx, slot) => {
    const o = offers[oi];
    const id = 'BK-' + (1000 + bookings.length);
    slot.by = id;
    bookings.push({
      id,
      o: o.id,
      s: slot.id,
      l: 'm' + learnerIdx,
      t: slot.t,
      e: slot.t + o.d * 6e4,
      c: o.c,
      st: 'Booked',
      r: 0,
    });
    ledger.push({
      m: 'm' + learnerIdx,
      type: 'booking',
      amt: -o.c,
      t: now - 3 * HOUR_MS,
      b: id,
      n: o.title,
    });
  };
  const addPastSlot = (oi, h) => {
    const s = { id: 's' + ++k, t: mk(h), by: null };
    offers[oi].slots.push(s);
    return s;
  };

  addSeedBooking(0, 1, addPastSlot(0, -2));
  addSeedBooking(4, 3, addPastSlot(4, -1));
  addSeedBooking(11, 4, offers[11].slots[0]);
  addPastSlot(6, -3); // Free past slot on French Pronunciation to demo past-slot block

  return {
    members,
    offers,
    bookings,
    ledger,
    seq: 1000 + bookings.length,
    sq: k,
    me: 'm1',
  };
}

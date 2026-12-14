# SkillSwap — Peer Skill Exchange & Time-Credit Platform

**Roll Number:** `2601040016`

A responsive, zero-dependency web application where students teach what they know, learn what they need, and pay each other in time credits instead of money.

## Implemented Features
- **Skill Marketplace:** 13 seeded offers across 5 categories (`Language`, `Programming`, `Music`, `Design`, `Academics`) and 3 levels (`Beginner`, `Intermediate`, `Advanced`), with combined search (title/mentor), category & level filters, cost/rating sorting, `Fully Booked` handling, and self-booking prevention.
- **Credit Wallet:** Starts every member at 10 credits, computes live balance as `10 + sum(ledger entries)` so wallet and ledger never disagree, and includes CSV ledger export.
- **Session Booking & Validation:** Enforces all 5 booking blocks (insufficient credits, taken/past slot, max 3 active bookings, overlapping time, self-booking) with unique `BK-xxxx` booking IDs.
- **My Sessions:** Tracks `Booked`, `Completed`, and `Cancelled` sessions; enforces the 2-hour cancellation refund rule (100% $\ge$ 2h, `Math.floor(cost / 2)` $<$ 2h); reopens cancelled slots; supports one-time 1–5 rating on completed sessions; includes an upcoming schedule view.
- **Mentor Desk:** Create offers with validation (title, category, level, duration, 1–5 credits, non-overlapping future slots), view bookings sorted by start time, and mark `Booked` sessions `Completed` only after their start time to credit the mentor.
- **Persistence & Enhancements:** Full `localStorage` persistence, **Reset Demo** button, demo member switcher (no sign-in required), Dark/Light mode toggle, category-based recommendations, and Mentor Leaderboard.

## Known Limitation
- Data is persisted in browser `localStorage` (per device/browser) rather than a remote database.

## AI Tools Used
- Built and refined using AI coding assistants (Claude / Gemini).

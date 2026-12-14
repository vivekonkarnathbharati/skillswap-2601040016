# SkillSwap — Peer Skill Exchange & Time-Credit Platform

- **Roll Number:** `2601040016`
- **Live Deployed URL:** https://skillswap-2601040016.vercel.app/
- **GitHub Repository:** https://github.com/vivekonkarnathbharati/skillswap-2601040016

---

## Problem Statement Alignment Matrix

| Requirement | Implementation | Location |
|---|---|---|
| Roll number on landing page | Sticky header badge + Hero eyebrow + Page `<title>` | `index.html`, `js/views.js` |
| Skill Marketplace (12+ offers, search, 2 filters, sort, Fully Booked, no self-book) | 13 seeded offers, search + category pills/level + cost/rating sort | `js/constants.js`, `js/views.js` |
| Credit Wallet (10 start cr, live balance, reconciled ledger) | Computed `10 + sum(ledger)` + CSV export | `js/engine.js`, `js/views.js` |
| Session Booking (5 blocks, immediate deduct, unique `BK-xxxx` ID) | All 5 validation checks enforced in `bookSession` | `js/engine.js` |
| My Sessions (2h refund rule, slot release, 1 rating/session) | `previewCancel` / `executeCancel` (`floor(c/2)` $<$ 2h) + `rateSession` | `js/engine.js` |
| Mentor Desk (create validated offer, bookings sorted, complete after start) | `createOffer` + `completeSession` (`now >= booking.t`) | `js/engine.js` |
| Persistence & Demo Controls (survives refresh, member switcher, Reset demo) | `localStorage` (`skillswap_v2_2601040016`) + Reset modal | `js/app.js` |
| Public no-login deployment + custom logo & tab favicon | Vercel static deployment + inline SVG logo & favicon | `index.html`, `vercel.json` |

---

## Architecture

```mermaid
flowchart LR
  UI["index.html + styles.css"] --> App["js/app.js (DOM & localStorage)"]
  App --> Views["js/views.js (Marketplace, Wallet, Sessions, Desk, Leaderboard)"]
  App --> Engine["js/engine.js (Pure Rules Engine)"]
  Engine --> Constants["js/constants.js (Seed Data & Config)"]
  Tests["tests/engine.test.mjs"] --> Engine
```

## Directory Tree

```text
├── index.html          # Semantic HTML5 shell, SVG brand logo & tab favicon
├── styles.css          # Semantic CSS tokens (Light/Dark), WCAG AA & responsive layout
├── vercel.json         # Security headers (nosniff, DENY, Referrer-Policy, Permissions-Policy)
├── package.json        # Node built-in test runner script
├── js/
│   ├── constants.js    # Seeded 5 members, 13 offers, and configuration constants
│   ├── engine.js       # Pure, framework-agnostic rules engine (book/cancel/complete/rate)
│   ├── views.js        # Modular view templates (Marketplace, Wallet, Sessions, Desk, Leaderboard)
│   └── app.js          # Event delegation, localStorage persistence, modal focus restoration
└── tests/
    └── engine.test.mjs # Automated unit tests covering all exam rules
```

## Verification Commands

```bash
npm test
npx --yes lighthouse https://skillswap-2601040016.vercel.app/ --preset=desktop --chrome-flags="--headless --no-sandbox"
curl -sI https://skillswap-2601040016.vercel.app/
```

## Known Limitations
- Persistence uses browser `localStorage` (per device/browser) rather than a remote database, as permitted by the exam brief.

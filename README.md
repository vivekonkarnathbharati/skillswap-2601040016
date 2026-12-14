# SkillSwap — Peer Skill Exchange & Time-Credit Platform

- **Roll Number:** `2601040016`
- **Live Deployed URL:** https://skillswap-2601040016.vercel.app/
- **GitHub Repository:** https://github.com/vivekonkarnathbharati/skillswap-2601040016

---

## Problem Statement Alignment Matrix

| Requirement | Implementation | Location |
|---|---|---|
| Roll number on landing page | Sticky header badge (`Roll No: 2601040016`) + Hero eyebrow + Page `<title>` | `index.html`, `js/views.js` |
| Skill Marketplace (12+ offers, search, 2 filters, sort, Fully Booked, no self-book) | 13 seeded offers, search + category pills/level filters + cost/rating sort | `js/constants.js`, `js/views.js` |
| Credit Wallet (10 start cr, live balance, reconciled ledger) | Computed `10 + sum(ledger)` + CSV export | `js/engine.js`, `js/views.js` |
| Session Booking (5 blocks, immediate deduct, unique `BK-xxxx` ID) | All 5 validation checks enforced in `bookSession` (including free past slot on French Pronunciation) | `js/engine.js`, `js/constants.js` |
| My Sessions (2h refund rule, slot release, 1 rating/session) | `previewCancel` / `executeCancel` (`floor(c/2)` `< 2h`) + `rateSession` | `js/engine.js` |
| Mentor Desk (create validated offer, bookings sorted, complete after start) | `createOffer` + `completeSession` (`now >= booking.t`) | `js/engine.js` |
| Persistence & Demo Controls (survives refresh, member switcher, Reset demo) | `localStorage` (`skillswap_v2_2601040016`) + Reset confirmation modal | `js/app.js` |
| Optional Enhancements | Personalized category recommendations, Upcoming Schedule calendar, CSV export, Mentor Leaderboard, Dark mode | `js/views.js`, `js/app.js` |
| Public no-login deployment + custom logo & tab favicon | Vercel static deployment + inline SVG brand logo & tab favicon | `index.html`, `vercel.json` |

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
├── index.html          # Semantic HTML5 shell, SVG brand logo & tab favicon, preloads
├── styles.css          # Semantic CSS tokens (Light/Dark), high-contrast palette & responsive layout
├── vercel.json         # Security headers (nosniff, DENY, Referrer-Policy, Permissions-Policy)
├── package.json        # Node built-in test runner script
├── js/
│   ├── constants.js    # Seeded 5 members, 13 offers (with free past slot), config constants
│   ├── engine.js       # Pure, framework-agnostic rules engine (book/cancel/complete/rate)
│   ├── views.js        # Modular view templates (Marketplace, Wallet, Sessions, Desk, Leaderboard)
│   └── app.js          # Event delegation, localStorage persistence, modal focus restoration
└── tests/
    └── engine.test.mjs # Automated unit tests covering all exam rules & error messages
```

---

## Verification & Audit Results

All checks below were executed directly against commit `4ffdc97` and the live Vercel deployment at https://skillswap-2601040016.vercel.app/.

### 1. Google Lighthouse Audit (Live Deployed URL)

| Category | Desktop (`--preset=desktop`) | Mobile (Default) |
|---|---|---|
| **Performance** | **99** | **100** |
| **Accessibility** | **100** | **100** |
| **Best Practices** | **100** | **100** |
| **SEO** | **100** | **100** |

**Core Web Vitals & Performance Metrics:**
- **Mobile:** First Contentful Paint `1.1 s`, Largest Contentful Paint `1.3 s`, Total Blocking Time `30 ms`, Cumulative Layout Shift `0.007`, Speed Index `1.1 s`.
- **Desktop:** First Contentful Paint `0.7 s`, Largest Contentful Paint `0.8 s`, Total Blocking Time `0 ms`, Cumulative Layout Shift `0.001`, Speed Index `1.1 s`.

### 2. Automated Rules Engine Unit Tests (`npm test`)

Executed via `node --test tests/engine.test.mjs`: **4 / 4 test suites passed (`0 failed`)**, asserting both state transitions and specific error messages:
1. **Booking & Ledger Reconciliation:** Booking a 3-credit session with 10 credits leaves `7` credits and appends `-3` in `ledger`.
2. **All 5 Booking Blocks:** Own-offer block (`/own offer/`), taken-slot block (`/already taken/`), free past-slot block on *French Pronunciation* (`/in the past/`), overlapping-time block (`/overlaps/`), insufficient-credits block (`/Not enough credits/`), and 3-active-booking limit block (`/Booking limit reached/`).
3. **2-Hour Cancellation Refund Rule:** Already-started booking cancellation blocked (`/already started/`), `< 2h` cancellation refunds `floor(3/2) = 1` credit and reopens slot, `>= 2h` cancellation refunds full `3` credits.
4. **Mentor Desk, Completion & Rating:** Rejects empty-slot and overlapping-slot offer creation, blocks completing a session before start time (`/Too early|after it starts/`), credits mentor wallet on past-start completion, blocks cancelling a `Completed` session, allows rating once, and blocks duplicate rating (`/already rated/`).

### 3. Live E2E Browser Self-Tests (0 Console Errors)

Verified live on https://skillswap-2601040016.vercel.app/:
- Opens directly with no sign-in (`HTTP/2 200`), displaying `"SkillSwap"`, custom SVG logo & tab favicon, `"Roll No: 2601040016"`, and `13` offers.
- Struck-through past slot chip (`· past`) on *French Pronunciation* renders and blocks booking with toast error.
- Clicking a `"Recommended for you"` pill clears active category/level filters so the target offer is never hidden.
- Full booking (`BK-1003`), ledger reconciliation (`10 + (-3) = 7`), all 5 booking blocks, full refund (`>= 2h`), 50% floored refund (`< 2h`, slot reopens), Mentor Desk offer creation & validation, early-completion block, past-start completion (`+3 cr`), completed-session cancel block, 1-time star rating update, `localStorage` reload persistence, Dark mode toggle, Leaderboard, and `375x812` / `1280x800` responsive layouts all passed with `0` console errors.

### 4. HTTP Security Headers (`curl -sI`)

Verified on live deployment response:
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`

---

## Running & Reproducing Locally

> **Note on ES Modules (`type="module"`):** `index.html` loads `js/app.js` using `<script type="module">`, so the app requires an HTTP web server and will not execute if opened directly via `file://` by double-clicking `index.html` from an extracted ZIP. Use the live Vercel link or run any local static server below:

```bash
# Serve locally (Node / Python)
npx serve .
# or: python3 -m http.server 8080

# Run automated unit tests
npm test

# Re-run Lighthouse on deployed site
npx --yes lighthouse https://skillswap-2601040016.vercel.app/ --preset=desktop --chrome-flags="--headless --no-sandbox"
npx --yes lighthouse https://skillswap-2601040016.vercel.app/ --chrome-flags="--headless --no-sandbox"
```

## Known Limitations
- Persistence uses browser `localStorage` (`skillswap_v2_2601040016`) per device/browser rather than a remote backend database, as permitted by the exam brief.

# ZANJEER — Hackathon MVP Build Brief

> **How to use this file:** Drop it in the root of a new repo (or keep it as `CLAUDE.md`).
> Then tell Claude Code: *"Read ZANJEER_KICKOFF.md and work through the phases in order.
> Check off items as you complete them. Ask me before deviating from Locked Decisions or
> touching anything in Out of Scope."*

---

## 1. Project context (read first)

**Zanjeer** ("the chain") is a WhatsApp-first supply-chain platform for Pakistan's FMCG
general trade, being built for the **ELXR 2026 hackathon** (National Foods × KSBL).

Three connected layers:

1. **Retailer** — kiryana store owner reorders stock via a WhatsApp chatbot.
2. **Distributor** — sees incoming orders on a simple web dashboard, marks them fulfilled.
3. **Brand** — sees aggregated sell-through data on an analytics dashboard.

**Deadline context:** working demo needed for the build window **25–27 July**, presented
live at the Grand Finale on **1 August 2026**. This is a *hackathon demo*, not a product.

**The demo that must work on stage (this is the definition of done):**

1. Presenter sends a WhatsApp message to the bot ("I need to reorder").
2. Bot replies with a suggested reorder based on seeded purchase history.
3. Presenter confirms; the order is persisted.
4. The distributor dashboard (on screen) shows the new order appear.
5. Presenter marks it fulfilled; the brand dashboard's numbers/charts update (or are
   convincingly seeded).

Everything in this file exists to make those five steps reliable. Nothing else matters.

---

## 2. Locked decisions (do not re-litigate)

| Decision | Choice |
|---|---|
| Backend | Node.js + Express (single service) |
| Database | Supabase (hosted Postgres) — free tier |
| Retailer channel | WhatsApp Business Cloud API (Meta), test/sandbox number |
| Dashboards | One React app (Vite) with two routes: `/distributor` and `/brand` |
| Styling | Tailwind CSS |
| Charts | Recharts |
| Hosting | Backend on Render free tier; frontend on Vercel |
| Auth | **None for the demo** — hardcode a single distributor. Do not build login. |
| Language | JavaScript (not TypeScript) — speed over rigor for a 3-day build |

If a locked decision turns out to be genuinely blocked (e.g., WhatsApp sandbox approval
delay), **stop and ask** rather than substituting silently. Known fallback if WhatsApp
access isn't ready in time: a simple chat-simulator page at `/retailer` that hits the same
webhook endpoint, so the end-to-end demo still works on stage.

---

## 3. Out of scope — do NOT build any of this

- ❌ User registration, login, password reset, roles, permissions
- ❌ Payments, invoicing, credit tracking
- ❌ Real route optimization (grouping orders by hardcoded area string is enough)
- ❌ Real inventory math (a seeded `stock_level` column with one "expiring soon" flag is enough)
- ❌ Multi-language support, i18n
- ❌ Mobile apps
- ❌ Admin panels, settings pages
- ❌ Tests beyond a couple of smoke tests on the webhook
- ❌ Docker, CI/CD pipelines, infrastructure-as-code

If tempted to build any of the above, re-read the demo script in section 1.

---

## 4. Repo structure (create this)

```
zanjeer/
├── ZANJEER_KICKOFF.md        # this file
├── server/                   # Node + Express
│   ├── index.js              # app entry
│   ├── routes/
│   │   ├── webhook.js        # WhatsApp webhook (verify + receive)
│   │   ├── orders.js         # REST endpoints for dashboards
│   │   └── analytics.js      # aggregated stats for brand dashboard
│   ├── services/
│   │   ├── whatsapp.js       # send-message helper (Meta Graph API)
│   │   └── reorder.js        # suggested-reorder logic from order history
│   ├── db.js                 # Supabase client
│   └── seed.js               # seed script (see Phase 2)
├── web/                      # React (Vite) dashboard app
│   └── src/
│       ├── pages/Distributor.jsx
│       ├── pages/Brand.jsx
│       └── pages/Retailer.jsx   # chat simulator fallback
└── .env.example
```

---

## 5. Environment variables

Create `.env.example` with these (values supplied by Sameer, never committed):

```
SUPABASE_URL=
SUPABASE_SERVICE_KEY=
WHATSAPP_TOKEN=            # Meta Graph API token
WHATSAPP_PHONE_NUMBER_ID=  # from Meta developer console
WHATSAPP_VERIFY_TOKEN=     # any string, used for webhook verification handshake
PORT=3001
```

---

## 6. Build checklist

### Phase 0 — Scaffolding

- [x] Initialize git repo with the structure above; add `.gitignore` (node_modules, .env)
- [x] `server/`: init npm, install `express`, `@supabase/supabase-js`, `dotenv`, `cors`
- [x] `web/`: scaffold Vite React app; install `tailwindcss`, `recharts`, `react-router-dom`
- [x] Both apps run locally with placeholder "hello" output
- [x] Write a short root `README.md` with run instructions for both apps

### Phase 1 — Database schema (Supabase)

Write SQL in `server/schema.sql` and apply it. Keep it minimal:

- [x] `retailers` — id, name, phone (unique), area
- [x] `products` — id, name, sku, unit_price, stock_level, expiry_flag (boolean)
- [x] `orders` — id, retailer_id, status (`pending` / `fulfilled`), created_at
- [x] `order_items` — id, order_id, product_id, quantity
- [x] No RLS complexity — service key access from the server only

### Phase 2 — Seed data (critical for the demo)

- [x] `server/seed.js`: 8–10 recognizable Pakistani FMCG products (e.g., National Foods
      spice mixes, ketchup, pickles; generic tea, soap, biscuits) with realistic PKR prices
- [x] 5 retailers with Karachi-flavored names and areas (Saddar, Korangi, Gulshan, etc.)
- [x] 25–40 historical orders spread over the "past 6 weeks" so both the reorder suggestion
      and the brand charts have something real to show
- [x] Exactly one product seeded with `expiry_flag = true` (feeds the dashboard's expiry badge)
- [x] `npm run seed` is idempotent (safe to re-run before the demo)

### Phase 3 — WhatsApp webhook + bot flow

- [x] `GET /webhook` — Meta verification handshake (echo `hub.challenge` when
      `hub.verify_token` matches `WHATSAPP_VERIFY_TOKEN`)
- [x] `POST /webhook` — receive incoming messages; look up retailer by phone
- [x] Conversation flow (keep it a simple state machine, state in memory or a DB column):
  - [x] Unknown text → greeting + "Reply 1 to reorder your usual items"
  - [x] "1" / "reorder" → compute suggested reorder (most-ordered items from history,
        via `services/reorder.js`) and reply as a numbered list with a PKR total
  - [x] "confirm" / "yes" → create `orders` + `order_items` rows, reply with confirmation
        and order number
  - [x] Anything else mid-flow → gentle re-prompt, never a crash
- [x] `services/whatsapp.js` — send text message via Graph API (`/{PHONE_NUMBER_ID}/messages`)
- [x] Log every inbound/outbound message to console for live debugging
- [x] **Fallback:** `/retailer` page in the web app — a fake chat UI that POSTs the same
      payload shape to `/webhook`, so the demo works even without WhatsApp connectivity

### Phase 4 — Distributor dashboard (`/distributor`)

- [x] Orders table: retailer name, area, items summary, PKR total, status, time
- [x] Auto-refresh every ~5 seconds (polling is fine — no websockets)
- [x] "Mark fulfilled" button per pending order
- [x] "Expiring soon" badge on the flagged product in a small stock sidebar
- [x] Orders visually grouped by `area` (this is the "route grouping" story — nothing smarter)
- [x] Looks clean on a projector: dark-navy/white palette, generous font sizes

### Phase 5 — Brand dashboard (`/brand`)

- [ ] Stat cards: total orders this week, total PKR value, active retailers
- [ ] Line chart: orders per day (last 14 days, from seeded + live data)
- [ ] Bar chart: top 5 products by quantity
- [ ] Table: sell-through by area
- [ ] Reads from `GET /analytics/*` endpoints — no client-side aggregation

### Phase 6 — Deploy + demo hardening

- [ ] Deploy server to Render; set env vars; point Meta webhook at the public URL
- [ ] Deploy web app to Vercel; env var for API base URL
- [ ] End-to-end test of the full 5-step demo script from section 1 — twice
- [ ] Re-run `npm run seed` and confirm dashboards look full and alive
- [ ] Record a screen capture of the full working flow as the backup video for stage

---

## 7. Acceptance criteria (final check)

- [ ] The 5-step demo script in section 1 works end-to-end without touching code
- [ ] A brand-new order appears on the distributor dashboard within 5 seconds
- [ ] Brand dashboard charts change after new orders are placed
- [ ] Nothing in the Out of Scope list was built
- [ ] Total setup for a fresh machine is: clone → `.env` → `npm install` ×2 → seed → run

---

## 8. Working style notes for Claude Code

- Prefer boring, readable code over clever abstractions — one person maintains this under
  time pressure.
- Commit after each completed checklist item with a message referencing it
  (e.g., `Phase 3: webhook verification handshake`).
- When something is ambiguous, choose the option that makes the stage demo more reliable,
  and leave a `// DEMO:` comment explaining the shortcut.
- Update the checkboxes in this file as items are completed.

---

*Prepared for Sameer Zuberi · Zanjeer · ELXR 2026 (National Foods × KSBL)*

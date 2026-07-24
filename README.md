# Zanjeer — WhatsApp-first supply chain for Pakistan's general trade

Hackathon MVP for **ELXR 2026** (National Foods × KSBL). Three layers:

1. **Retailer** — kiryana store owner reorders stock via a WhatsApp chatbot
   (or the `/retailer` chat-simulator page as fallback).
2. **Distributor** — sees incoming orders at `/distributor`, marks them fulfilled.
3. **Brand** — sees aggregated sell-through analytics at `/brand`.

See `ZANJEER_KICKOFF.md` for the full build brief and demo script.

## Setup (fresh machine)

```bash
git clone <repo> && cd zanjeer

# 1. Server
cd server
npm install
cp .env.example .env      # fill in Supabase + WhatsApp values, set DEMO_PHONE
npm run seed              # applies seed data (idempotent, safe to re-run)
npm run dev               # http://localhost:3001

# 2. Web dashboards
cd ../web
npm install
cp .env.example .env      # VITE_API_URL (defaults to http://localhost:3001)
npm run dev               # http://localhost:5173
```

### Database

Apply `server/schema.sql` once in the Supabase SQL editor (or `psql`) before
seeding. The server uses the service key — no RLS, no auth (demo only).

### Routes

| URL | What |
|---|---|
| `GET/POST :3001/webhook` | WhatsApp webhook (Meta verify handshake + receive; also accepts WaSender) |
| `:5173/retailer` | Chat simulator (fallback if WhatsApp isn't connected) |
| `:5173/distributor` | Distributor orders dashboard |
| `:5173/brand` | Brand analytics dashboard |

### WhatsApp provider

`sendText()` supports two backends, chosen by `WHATSAPP_PROVIDER` (`meta` or
`wasender`; blank auto-detects — WaSender if `WASENDER_API_KEY` is set, else Meta).

- **WaSender** ([wasenderapi.com](https://wasenderapi.com)): set `WASENDER_API_KEY`.
  In the WhatsApp Session settings, point the Webhook URL at
  `https://<host>/webhook` and set a Webhook Secret; put the same value in
  `WASENDER_WEBHOOK_SECRET` so incoming webhooks are verified against the
  `X-Webhook-Signature` header. WaSender has **no** GET verify handshake.
- **Meta Cloud API:** set `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, and
  `WHATSAPP_VERIFY_TOKEN`, and register the webhook in the Meta console.

The webhook accepts both payload shapes (and the simulator's), so switching
providers needs no code changes — just env vars.

### Deploying (Phase 6)

- **Server → Render:** root directory `server/`, build `npm install`, start
  `node index.js`. Set all env vars from `.env.example`. Point your provider's
  webhook at `https://<render-url>/webhook` (Meta: with `WHATSAPP_VERIFY_TOKEN`;
  WaSender: with the Webhook Secret).
- **Web → Vercel:** root directory `web/`, framework Vite. Set
  `VITE_API_URL=https://<render-url>`.
- **Supabase:** create a free project, run `server/schema.sql` in the SQL
  editor, copy the URL + service key into Render's env vars, then `npm run seed`.
- Set `DEMO_PHONE` to the presenter's WhatsApp number (e.g. `92300…`) before
  seeding so the on-stage phone maps to the demo retailer.

### Tests

```bash
cd server && npm test   # webhook smoke tests
```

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
cp ../.env.example .env   # fill in Supabase + WhatsApp values
npm run seed              # applies seed data (idempotent, safe to re-run)
npm run dev               # http://localhost:3001

# 2. Web dashboards
cd ../web
npm install
npm run dev               # http://localhost:5173
```

### Database

Apply `server/schema.sql` once in the Supabase SQL editor (or `psql`) before
seeding. The server uses the service key — no RLS, no auth (demo only).

### Routes

| URL | What |
|---|---|
| `GET/POST :3001/webhook` | WhatsApp Cloud API webhook (verify + receive) |
| `:5173/retailer` | Chat simulator (fallback if WhatsApp isn't connected) |
| `:5173/distributor` | Distributor orders dashboard |
| `:5173/brand` | Brand analytics dashboard |

### Tests

```bash
cd server && npm test   # webhook smoke tests
```

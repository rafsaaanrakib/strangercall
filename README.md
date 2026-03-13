# strangercall.live

> Anonymous voice calls with random strangers. No accounts. No recordings. Free to run.

Built with Next.js 14, WebRTC (P2P audio), and Supabase Realtime (free ephemeral signaling).  
Deployable to **Vercel free tier** + **Supabase free tier** — zero ongoing cost.

---

## Project Overview

```
User A ──── Supabase Realtime ──── User B
              (signaling only)
User A ←─────── WebRTC P2P ──────► User B
                (audio stream)
```

Signaling messages (SDP offers/answers, ICE candidates) are relayed through Supabase Realtime **broadcast** channels. They are **never written to any database** — fully ephemeral. Once both peers are connected, all audio travels directly peer-to-peer.

---

## Prerequisites

- **Node.js** 18 or higher
- A free account at [supabase.com](https://supabase.com)
- A free account at [vercel.com](https://vercel.com)

---

## Supabase Setup (5 minutes)

### 1. Create a project
Go to [supabase.com/dashboard](https://supabase.com/dashboard) → **New project**.

### 2. Get your API keys
**Project Settings → API**, copy:
- `Project URL` → used as `NEXT_PUBLIC_SUPABASE_URL`
- `anon` / `public` key → used as `NEXT_PUBLIC_SUPABASE_ANON_KEY`

### 3. Enable Realtime
Realtime broadcast is enabled by default. **No tables are needed for signaling.**

### 4. Create the reports table (optional but recommended)
Go to **SQL Editor** and run:

```sql
-- Reports table for flagged calls
create table if not exists reports (
  id           uuid        default gen_random_uuid() primary key,
  room_id      text        not null,
  category     text        not null,
  reporter_hash text,
  created_at   timestamptz default now()
);

-- Row-level security: anyone can INSERT, only service role can SELECT
alter table reports enable row level security;

create policy "allow_insert" on reports
  for insert with check (true);

-- Optional: automatically delete reports older than 30 days
-- Requires pg_cron extension (available on Supabase Pro)
-- select cron.schedule('purge-old-reports', '0 0 * * *',
--   $$delete from reports where created_at < now() - interval '30 days'$$);
```

### 5. View reports
Go to **Supabase Dashboard → Table Editor → reports** to review flagged calls.  
Or query via the Supabase client with your **service role key** (never expose this in the browser).

---

## Local Development

```bash
# 1. Clone the repo
git clone https://github.com/your-username/strangercall
cd strangercall

# 2. Install dependencies
npm install

# 3. Configure environment variables
cp .env.local.example .env.local
# Open .env.local and fill in your Supabase URL and anon key

# 4. Run the development server
npm run dev

# 5. Open in browser
# http://localhost:3000
#
# To test pairing: open TWO browser tabs (or use two different browsers)
# Both tabs will join the queue and be paired automatically.
```

---

## Deploy to Vercel

### Option A — Vercel CLI

```bash
npm install -g vercel
vercel login
vercel --prod
# Follow the prompts; add environment variables when asked
```

### Option B — GitHub Integration (recommended)

1. Push this repo to GitHub
2. Go to [vercel.com/new](https://vercel.com/new) → import your repo
3. Under **Environment Variables**, add:

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://xxxx.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `eyJhbGci...` |
| `NEXT_PUBLIC_MAX_CALL_DURATION` | `1200` (optional, seconds) |

4. Click **Deploy** — Vercel handles the build automatically.

---

## Environment Variables Reference

| Variable | Required | Default | Description |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | ✅ Yes | — | Your Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ✅ Yes | — | Supabase anon/public key (safe for browser) |
| `NEXT_PUBLIC_MAX_CALL_DURATION` | No | `1200` | Max call length in seconds (0 = unlimited) |
| `NEXT_PUBLIC_TURN_URL` | No | — | TURN server URL e.g. `turn:your-server:3478` |
| `NEXT_PUBLIC_TURN_USERNAME` | No | — | TURN server username |
| `NEXT_PUBLIC_TURN_CREDENTIAL` | No | — | TURN server credential/password |

---

## How Pairing & Signaling Works

```
User A joins queue          User B joins queue
│                           │
│── presence track ────────►│  (Supabase Realtime presence)
│                           │
│◄── presence:join ─────────│  (A sees B arrived)
│                           │
│── broadcast: pair_request ►│  (A invites B, shares room UUID)
│                           │
│◄── broadcast: pair_accept ─│  (B accepts)
│                           │
Both join room channel `room:{uuid}`
│                           │
│── broadcast: offer ───────►│  (A sends WebRTC SDP offer)
│                           │── setRemoteDescription(offer)
│                           │── createAnswer()
│◄── broadcast: answer ──────│  (B sends SDP answer)
│── setRemoteDescription ────│
│                           │
│◄──── ICE candidates ──────►│  (trickled both ways)
│                           │
└────── P2P audio stream ───┘  (WebRTC connected, no server involved)
```

**Key properties:**
- All broadcast messages are **in-memory only** — Supabase never persists them
- Room IDs are random UUIDs generated per-pair, not guessable
- Session IDs are stored only in `sessionStorage` (tab-scoped, cleared on close)

---

## TURN Server (Optional — Improves Reliability)

Without TURN, WebRTC works for ~80–85% of connections (symmetric NATs cause failures).

**Free / cheap options:**

| Service | Free Tier | Notes |
|---|---|---|
| [Metered.ca](https://www.metered.ca/turn-server) | 50 GB/mo free | Easy setup, hosted |
| [Cloudflare Calls](https://developers.cloudflare.com/calls/) | Generous free tier | Requires Cloudflare account |
| Self-hosted [coturn](https://github.com/coturn/coturn) | Free (pay for VPS) | Full control, ~$5/mo VPS |
| [Twilio TURN](https://www.twilio.com/stun-turn) | Paid | Most reliable, ~$0.0004/min |

To enable, add to your `.env.local` (or Vercel env vars):

```
NEXT_PUBLIC_TURN_URL=turn:your-turn-server:3478
NEXT_PUBLIC_TURN_USERNAME=your-username
NEXT_PUBLIC_TURN_CREDENTIAL=your-password
```

---

## Security & Privacy Tradeoffs

| Concern | Current State | Recommended Upgrade |
|---|---|---|
| **IP visibility** | Peer may see your IP via ICE candidates | Add a TURN server (hides IPs) |
| **Signaling auth** | Supabase anon key (public) | Add Supabase RLS rules or short-lived tokens |
| **Abuse / spam** | Report button only | Add rate limiting on `/api/report`, Cloudflare Turnstile CAPTCHA |
| **Queue flooding** | Anyone can join queue | Add connection-rate limits via Supabase RLS on channel messages |
| **Call recording** | Impossible (P2P, no relay) | N/A — this is a feature |
| **Long-term report storage** | Reports kept until manually purged | Set up pg_cron to auto-delete old reports |

### Recommended production hardening checklist
- [ ] Add a TURN server
- [ ] Rate-limit the `/api/report` endpoint (Vercel Edge Config or Upstash Redis)
- [ ] Add Cloudflare Turnstile (free CAPTCHA) before the Start button
- [ ] Configure Supabase RLS policies to restrict channel message rates
- [ ] Set up report auto-purge with pg_cron
- [ ] Add Content Security Policy headers in `next.config.js`
- [ ] Point domain DNS to Vercel and enable HTTPS (automatic)

---

## Optional: Add Analytics (no PII)

Install Vercel Analytics (privacy-friendly, counts only, no tracking):

```bash
npm install @vercel/analytics
```

In `src/pages/_app.tsx`, add:

```tsx
import { Analytics } from "@vercel/analytics/react";

export default function App({ Component, pageProps }: AppProps) {
  return (
    <>
      <Component {...pageProps} />
      <Analytics />
    </>
  );
}
```

Enable in Vercel Dashboard → your project → **Analytics** tab.

---

## Local Testing Tips

- **Two users**: open `http://localhost:3000` in two separate browser windows/tabs. They will auto-pair via the queue.
- **Microphone**: both tabs will request mic access. Grant permissions. Your system echo-cancellation will prevent feedback.
- **Network**: to simulate NAT traversal failures, use Chrome DevTools → Network conditions → Offline on one tab after signaling completes.

---

## License

MIT — use freely, modify, deploy.

# Site Monitor

Uptime monitor for your sites. GitHub Actions pings each site every 10 minutes and stores results in Cloudflare D1. The dashboard at [site-monitor.cogitations.com](https://site-monitor.cogitations.com) shows current status and 7-day uptime history. Email alerts via Resend when a site goes down.

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure local secrets

Create `.dev.vars` in the project root:

```
NUXT_MONITOR_SECRET=your-random-secret-here
NUXT_RESEND_API_KEY=your-resend-api-key
NUXT_RESEND_FROM="Site Monitor <ishapiro@cogitations.com>"
```

`NUXT_RESEND_API_KEY` is the same key used in the Backtick project.

Generate a random `NUXT_MONITOR_SECRET` with:
```bash
openssl rand -hex 32
```

### 3. Run local migration

```bash
npm run db:migrate
```

### 4. Run locally

```bash
npm run dev
```

Open [http://localhost:8787](http://localhost:8787). The dashboard will show "No sites monitored yet" until the GitHub Action runs.

### 5. Deploy to Cloudflare

```bash
npm run deploy
npm run db:migrate:remote
```

Then set production secrets via Wrangler:

```bash
npx wrangler secret put NUXT_MONITOR_SECRET
npx wrangler secret put NUXT_RESEND_API_KEY
npx wrangler secret put NUXT_RESEND_FROM
```

### 6. Configure GitHub Action secret

In your GitHub repo → Settings → Secrets and variables → Actions, add:

- `MONITOR_SECRET` — must match the `NUXT_MONITOR_SECRET` value set on the Worker

The Action runs automatically every 10 minutes. To trigger it manually for testing:

```bash
gh workflow run monitor.yml --repo ishapiro/site-monitor
```

Or go to **GitHub → Actions → Site Monitor → Run workflow**. Check the run log to confirm sites are reachable and the API returns `{"ok":true}`.

---

## Adding a site

1. Open [`.github/workflows/monitor.yml`](.github/workflows/monitor.yml)
2. Add the hostname (no `https://`) to the `SITES` env var:
   ```yaml
   SITES: "cogitations.com makewithtech.com forum.makewithtech.com backtick.live new-site.com"
   ```
3. Commit and push — the new site appears in the dashboard after the next Action run (or trigger it manually from the Actions tab)

---

## How it works

- **GitHub Actions** curls each site with a 10-second timeout and POSTs results to `/api/check`
- The Worker stores each result in Cloudflare D1 and sends a Resend email when a site goes from UP → DOWN
- The dashboard auto-refreshes every 60 seconds
- Email alerts fire only on status change (no repeat alerts while a site stays down)

interface CheckResult {
  url: string
  is_up: boolean
  response_ms: number | null
  status_code: number | null
}

interface SiteRow {
  id: number
  url: string
  down_streak: number
  last_alert_at: number | null
}

const DAY_MS = 24 * 60 * 60 * 1000

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const secret = getHeader(event, 'x-monitor-secret')
  if (!secret || secret !== config.monitorSecret) {
    throw createError({ statusCode: 401, message: 'Unauthorized' })
  }

  const body = await readBody<{ results?: CheckResult[] }>(event)
  const results = Array.isArray(body?.results) ? body.results : []
  if (results.length === 0) {
    return { ok: true, recorded: 0 }
  }

  const db = (event.context.cloudflare as any).env.DB
  const now = Date.now()

  // 1. Make sure every site exists (one round trip instead of one per site).
  await db.batch(
    results.map((r) =>
      db
        .prepare('INSERT OR IGNORE INTO sites (url, name) VALUES (?, ?)')
        .bind(r.url, r.url.replace(/^https?:\/\//, '')),
    ),
  )

  // 2. Load their current state.
  const placeholders = results.map(() => '?').join(',')
  const { results: rows } = await db
    .prepare(`SELECT id, url, down_streak, last_alert_at FROM sites WHERE url IN (${placeholders})`)
    .bind(...results.map((r) => r.url))
    .all()
  const sitesByUrl = new Map<string, SiteRow>((rows as SiteRow[]).map((s) => [s.url, s]))

  // 3. Build every write, then commit them together. D1 batches run as a single
  //    transaction, so a failure part-way through leaves nothing behind and the
  //    GitHub Action can safely retry without recording duplicate checks.
  const writes: any[] = []
  const alerts: string[] = []

  for (const result of results) {
    const site = sitesByUrl.get(result.url)
    if (!site) continue

    writes.push(
      db
        .prepare('INSERT INTO checks (site_id, checked_at, is_up, response_ms, status_code) VALUES (?, ?, ?, ?, ?)')
        .bind(site.id, now, result.is_up ? 1 : 0, result.response_ms ?? null, result.status_code ?? null),
    )

    if (result.is_up) {
      if (site.down_streak > 0) {
        writes.push(
          db.prepare('UPDATE sites SET down_streak = 0, last_alert_at = NULL WHERE id = ?').bind(site.id),
        )
      }
      continue
    }

    const newStreak = site.down_streak + 1
    const shouldAlert = newStreak <= 3 || site.last_alert_at === null || now - site.last_alert_at >= DAY_MS
    if (shouldAlert) {
      alerts.push(result.url)
      writes.push(
        db
          .prepare('UPDATE sites SET down_streak = ?, last_alert_at = ? WHERE id = ?')
          .bind(newStreak, now, site.id),
      )
    } else {
      writes.push(db.prepare('UPDATE sites SET down_streak = ? WHERE id = ?').bind(newStreak, site.id))
    }
  }

  if (writes.length > 0) {
    await db.batch(writes)
  }

  // 4. Send alerts only after the data is saved. An email failure is logged but
  //    must not turn the request into a 500 (which would make the Action retry
  //    and record the checks twice).
  const alertResults = await Promise.allSettled(alerts.map((url) => sendDownAlert(url)))
  alertResults.forEach((r, i) => {
    if (r.status === 'rejected') console.error(`Failed to send down alert for ${alerts[i]}:`, r.reason)
  })

  return { ok: true, recorded: results.length, alerts: alerts.length }
})

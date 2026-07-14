interface CheckResult {
  url: string
  is_up: boolean
  response_ms: number | null
  status_code: number | null
}

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const secret = getHeader(event, 'x-monitor-secret')
  if (!secret || secret !== config.monitorSecret) {
    throw createError({ statusCode: 401, message: 'Unauthorized' })
  }

  const { results } = await readBody<{ results: CheckResult[] }>(event)
  const db = (event.context.cloudflare as any).env.DB
  const now = Date.now()

  for (const result of results) {
    const name = result.url.replace(/^https?:\/\//, '')

    await db.prepare('INSERT OR IGNORE INTO sites (url, name) VALUES (?, ?)').bind(result.url, name).run()

    const site = await db
      .prepare('SELECT id, down_streak, last_alert_at FROM sites WHERE url = ?')
      .bind(result.url)
      .first<{ id: number; down_streak: number; last_alert_at: number | null }>()
    if (!site) continue

    await db
      .prepare('INSERT INTO checks (site_id, checked_at, is_up, response_ms, status_code) VALUES (?, ?, ?, ?, ?)')
      .bind(site.id, now, result.is_up ? 1 : 0, result.response_ms, result.status_code)
      .run()

    if (result.is_up) {
      if (site.down_streak > 0) {
        await db
          .prepare('UPDATE sites SET down_streak = 0, last_alert_at = NULL WHERE id = ?')
          .bind(site.id)
          .run()
      }
    } else {
      const newStreak = site.down_streak + 1
      const dayMs = 24 * 60 * 60 * 1000
      const shouldAlert = newStreak <= 3 || site.last_alert_at === null || now - site.last_alert_at >= dayMs

      if (shouldAlert) {
        await sendDownAlert(result.url)
        await db
          .prepare('UPDATE sites SET down_streak = ?, last_alert_at = ? WHERE id = ?')
          .bind(newStreak, now, site.id)
          .run()
      } else {
        await db.prepare('UPDATE sites SET down_streak = ? WHERE id = ?').bind(newStreak, site.id).run()
      }
    }
  }

  return { ok: true }
})

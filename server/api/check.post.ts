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

    const site = await db.prepare('SELECT id FROM sites WHERE url = ?').bind(result.url).first<{ id: number }>()
    if (!site) continue

    const lastCheck = await db
      .prepare('SELECT is_up FROM checks WHERE site_id = ? ORDER BY checked_at DESC LIMIT 1')
      .bind(site.id)
      .first<{ is_up: number }>()

    await db
      .prepare('INSERT INTO checks (site_id, checked_at, is_up, response_ms, status_code) VALUES (?, ?, ?, ?, ?)')
      .bind(site.id, now, result.is_up ? 1 : 0, result.response_ms, result.status_code)
      .run()

    // Alert only when status changes from UP to DOWN
    if (lastCheck && lastCheck.is_up === 1 && !result.is_up) {
      await sendDownAlert(result.url)
    }
  }

  return { ok: true }
})

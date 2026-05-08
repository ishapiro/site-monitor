export default defineEventHandler(async (event) => {
  const { url } = getQuery(event)
  if (!url || typeof url !== 'string') {
    throw createError({ statusCode: 400, message: 'Missing url parameter' })
  }

  const db = (event.context.cloudflare as any).env.DB
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000

  const site = await db.prepare('SELECT id FROM sites WHERE url = ?').bind(url).first<{ id: number }>()
  if (!site) throw createError({ statusCode: 404, message: 'Site not found' })

  const result = await db.prepare(`
    SELECT
      (checked_at / 3600000) * 3600000 AS hour_ts,
      CAST(AVG(is_up) * 100 AS INTEGER) AS uptime_pct,
      CAST(AVG(CASE WHEN is_up = 1 THEN response_ms ELSE NULL END) AS INTEGER) AS avg_ms,
      COUNT(*) AS check_count
    FROM checks
    WHERE site_id = ? AND checked_at > ?
    GROUP BY checked_at / 3600000
    ORDER BY hour_ts ASC
  `).bind(site.id, sevenDaysAgo).all()

  return result.results
})

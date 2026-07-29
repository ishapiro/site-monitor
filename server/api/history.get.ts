const RANGES = {
  '7d': { windowMs: 7 * 24 * 60 * 60 * 1000, bucketMs: 60 * 60 * 1000 },
  '30d': { windowMs: 30 * 24 * 60 * 60 * 1000, bucketMs: 24 * 60 * 60 * 1000 },
  '1y': { windowMs: 365 * 24 * 60 * 60 * 1000, bucketMs: 7 * 24 * 60 * 60 * 1000 },
} as const

export default defineEventHandler(async (event) => {
  const { url, range } = getQuery(event)
  if (!url || typeof url !== 'string') {
    throw createError({ statusCode: 400, message: 'Missing url parameter' })
  }
  const rangeKey = typeof range === 'string' && range in RANGES ? range as keyof typeof RANGES : '7d'
  const { windowMs, bucketMs } = RANGES[rangeKey]

  const db = (event.context.cloudflare as any).env.DB
  const windowStart = Date.now() - windowMs

  const site = await db.prepare('SELECT id FROM sites WHERE url = ?').bind(url).first<{ id: number }>()
  if (!site) throw createError({ statusCode: 404, message: 'Site not found' })

  const result = await db.prepare(`
    SELECT
      (checked_at / ${bucketMs}) * ${bucketMs} AS bucket_ts,
      CAST(AVG(is_up) * 100 AS INTEGER) AS uptime_pct,
      CAST(AVG(CASE WHEN is_up = 1 THEN response_ms ELSE NULL END) AS INTEGER) AS avg_ms,
      COUNT(*) AS check_count
    FROM checks
    WHERE site_id = ? AND checked_at > ?
    GROUP BY checked_at / ${bucketMs}
    ORDER BY bucket_ts ASC
  `).bind(site.id, windowStart).all()

  return result.results
})

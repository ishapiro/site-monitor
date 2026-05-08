export default defineEventHandler(async (event) => {
  const db = (event.context.cloudflare as any).env.DB

  const result = await db.prepare(`
    SELECT s.id, s.url, s.name,
           c.is_up, c.response_ms, c.checked_at, c.status_code
    FROM sites s
    LEFT JOIN checks c ON c.id = (
      SELECT id FROM checks WHERE site_id = s.id ORDER BY checked_at DESC LIMIT 1
    )
    ORDER BY s.name
  `).all()

  return result.results
})

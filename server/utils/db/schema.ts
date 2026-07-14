import { sqliteTable, integer, text, index } from 'drizzle-orm/sqlite-core'

export const sites = sqliteTable('sites', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  url: text('url').notNull().unique(),
  name: text('name').notNull(),
  downStreak: integer('down_streak').notNull().default(0),
  lastAlertAt: integer('last_alert_at'),
})

export const checks = sqliteTable('checks', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  siteId: integer('site_id').notNull().references(() => sites.id),
  checkedAt: integer('checked_at').notNull(),
  isUp: integer('is_up').notNull(),
  responseMs: integer('response_ms'),
  statusCode: integer('status_code'),
}, (t) => [
  index('checks_site_time').on(t.siteId, t.checkedAt),
])

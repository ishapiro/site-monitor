import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  dialect: 'sqlite',
  schema: './server/utils/db/schema.ts',
  out: './drizzle',
  dbCredentials: {
    url: process.env.DRIZZLE_DB_URL || 'file:./.data/site-monitor-studio.sqlite',
  },
})

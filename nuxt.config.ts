export default defineNuxtConfig({
  compatibilityDate: '2025-01-20',
  devtools: { enabled: true },
  modules: ['@nuxtjs/tailwindcss'],
  runtimeConfig: {
    monitorSecret: '',
    resendApiKey: '',
    resendFrom: 'Site Monitor <ishapiro@cogitations.com>',
  },
  nitro: {
    preset: 'cloudflare_module',
    cloudflare: {
      deployConfig: false,
    },
  },
})

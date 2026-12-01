export async function sendDownAlert(siteUrl: string) {
  const config = useRuntimeConfig()
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.resendApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: config.resendFrom,
      to: 'ishapiro@cogitations.com',
      subject: `⚠ ${siteUrl} is DOWN`,
      html: `<p><strong>${siteUrl}</strong> failed its health check.</p><p>Time: ${new Date().toUTCString()}</p>`,
    }),
  })
  if (!res.ok) {
    throw new Error(`Resend returned ${res.status}: ${await res.text()}`)
  }
}

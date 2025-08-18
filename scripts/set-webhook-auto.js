import { config } from 'dotenv'
config()

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN

if (!TELEGRAM_BOT_TOKEN) {
  console.error('TELEGRAM_BOT_TOKEN not found in environment variables')
  process.exit(1)
}

const NGROK_API = process.env.NGROK_API || 'http://localhost:4040/api/tunnels'

async function getNgrokUrl() {
  try {
    const res = await fetch(NGROK_API)
    const data = await res.json()
    const tunnels = Array.isArray(data.tunnels) ? data.tunnels : []
    const https = tunnels.find(t => t.proto === 'https') || tunnels[0]
    return https?.public_url || null
  } catch (e) {
    return null
  }
}

async function main() {
  const ngrokUrl = await getNgrokUrl()
  if (!ngrokUrl) {
    console.error('Could not detect ngrok URL. Ensure ngrok is running with the web UI on 4040.')
    process.exit(1)
  }
  const webhookEndpoint = `${ngrokUrl}/webhook`
  try {
    const response = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/setWebhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: webhookEndpoint, allowed_updates: ['message'] })
    })
    const result = await response.json()
    if (result.ok) {
      console.log('✅ Webhook set successfully!')
      console.log(`URL: ${webhookEndpoint}`)
    } else {
      console.error('❌ Failed to set webhook:', result.description)
      process.exit(1)
    }
  } catch (error) {
    console.error('❌ Error setting webhook:', error.message)
    process.exit(1)
  }
}

main()


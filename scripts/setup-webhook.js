import { config } from 'dotenv'
config()

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN
const webhookUrl = process.argv[2]

if (!webhookUrl) {
  console.error('Usage: node scripts/setup-webhook.js <webhook-url>')
  process.exit(1)
}

if (!TELEGRAM_BOT_TOKEN) {
  console.error('TELEGRAM_BOT_TOKEN not found in environment variables')
  process.exit(1)
}

const webhookEndpoint = `${webhookUrl}/webhook`

async function setupWebhook() {
  try {
    const response = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/setWebhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        url: webhookEndpoint,
        allowed_updates: ['message']
      })
    })

    const result = await response.json()
    
    if (result.ok) {
      console.log('✅ Webhook set successfully!')
      console.log(`URL: ${webhookEndpoint}`)
    } else {
      console.error('❌ Failed to set webhook:', result.description)
    }
  } catch (error) {
    console.error('❌ Error setting webhook:', error.message)
  }
}

setupWebhook()


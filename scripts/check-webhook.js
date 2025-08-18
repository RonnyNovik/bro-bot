import { config } from 'dotenv'
config()

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN

if (!TELEGRAM_BOT_TOKEN) {
  console.error('TELEGRAM_BOT_TOKEN not found in environment variables')
  process.exit(1)
}

async function checkWebhook() {
  try {
    const response = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getWebhookInfo`)
    const result = await response.json()
    
    if (result.ok) {
      console.log('📋 Current webhook info:')
      console.log(`URL: ${result.result.url || 'Not set'}`)
      console.log(`Pending updates: ${result.result.pending_update_count || 0}`)
      console.log(`Last error: ${result.result.last_error_message || 'None'}`)
      console.log(`Last error date: ${result.result.last_error_date || 'None'}`)
    } else {
      console.error('❌ Failed to get webhook info:', result.description)
    }
  } catch (error) {
    console.error('❌ Error checking webhook:', error.message)
  }
}

checkWebhook()


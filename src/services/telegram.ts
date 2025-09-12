import { Bot } from 'grammy'
import { ENV } from '../config/environment.js'
import { getUser, upsertUser } from './database.js'
import { logEvent } from './logs.js'
import { getHistory, pushMessage } from './memory.js'
import { toISOUTC } from '../utils/dates.js'
import { processUserMessage } from './llm.js'
import { handleBriefUserAction, handleChatAction, handleDbAction, handleListTasksAction, handleRequestInfoAction, handleSchedulerAction, handleStartupAction } from '../handlers/intent.js'
import { IntentResponse, MessagePayload } from '../types/index.js'
import { getPendingTasks } from './database.js'

export const bot = new Bot(ENV.TELEGRAM_BOT_TOKEN)

// Initialize the bot
export async function initializeBot(): Promise<void> {
  try {
    await bot.init()
    console.log('Telegram bot initialized successfully')

    // Set up webhook if NGROK_URL is provided
    if (ENV.NGROK_URL) {
      await setupWebhook()
    }
  } catch (error) {
    console.error('Failed to initialize Telegram bot:', error)
    throw error
  }
}

// Set up webhook with ngrok URL
async function setupWebhook(): Promise<void> {
  try {
    const webhookUrl = `${ENV.NGROK_URL}/webhook`
    await bot.api.setWebhook(webhookUrl)
    console.log(`Webhook set to: ${webhookUrl}`)
  } catch (error) {
    console.error('Failed to set webhook:', error)
    throw error
  }
}

// Get webhook info
export async function getWebhookInfo(): Promise<void> {
  try {
    const info = await bot.api.getWebhookInfo()
    console.log('Webhook info:', info)
  } catch (error) {
    console.error('Failed to get webhook info:', error)
  }
}

// Delete webhook (useful for development)
export async function deleteWebhook(): Promise<void> {
  try {
    await bot.api.deleteWebhook()
    console.log('Webhook deleted successfully')
  } catch (error) {
    console.error('Failed to delete webhook:', error)
  }
}

export async function sendTelegramMessage(chatId: string, message: string): Promise<void> {
  try {
    await bot.api.sendMessage(chatId, message, { parse_mode: 'Markdown' })
  } catch (error) {
    console.error('Failed to send Telegram message:', error)
    // Fallback without markdown if markdown parsing fails
    try {
      await bot.api.sendMessage(chatId, message)
    } catch (fallbackError) {
      console.error('Failed to send fallback message:', fallbackError)
    }
  }
}


export async function handleOnBotMessage(ctx: any): Promise<void> {
  const chatId = ctx.message.chat.id.toString()
  const body = ctx.message.text || ''

  logEvent({ level: 'info', scope: 'message', message: 'Incoming message', data: { chatId, body } })
  if (process.env.NODE_ENV !== 'production') console.log('IN', { chatId, body })

  const nowISO = toISOUTC(new Date())
  await createNewUserIfNotExists(chatId, nowISO)

  // Handle /start command specially
  if (body.trim() === '/start') {
    const { handleStartupAction } = await import('../handlers/intent.js')
    await handleStartupAction(chatId)
    return
  }

  // Append user message to history
  pushMessage({ userId: chatId, message: { role: 'user', content: body } })

  try {
    const history = getHistory(chatId)
    // Process the user message through the LLM intent system
    await processUserMessage(body, chatId, history)
  } catch (e) {
    logEvent({ level: 'error', scope: 'llm', message: 'LLM error', data: String(e) })
    console.error('LLM error:', e)
    await sendTelegramMessage(chatId, 'Sorry, something went wrong. Try again.')
    return
  }

  // Intent processing is now handled by processUserMessage above
  // No fallback needed - the LLM will handle all cases
};

export async function createNewUserIfNotExists(chatId: string, nowISO: string): Promise<void> {
  const existing = getUser.get(chatId) as any
  if (!existing) {
    upsertUser.run({
      id: chatId,
      timezone: ENV.DEFAULT_TZ,
      lastInteractionAt: nowISO
    })
  }
}


import 'dotenv/config'
import type { Environment } from '../types/index.js'

function must(name: string): string {
  const v = process.env[name]
  if (!v) throw new Error(`Missing env var: ${name}`)
  return v
}

export const ENV: Environment = {
  PORT: Number(process.env.PORT ?? 3000),
  TELEGRAM_BOT_TOKEN: must('TELEGRAM_BOT_TOKEN'),
  OPENAI_API_KEY: process.env.OPENAI_API_KEY ?? '',
  DEFAULT_TZ: process.env.DEFAULT_TZ ?? 'UTC',
  NGROK_URL: process.env.NGROK_URL,
  FEATURE_TASKS_V2: String(process.env.FEATURE_TASKS_V2 ?? 'true').toLowerCase() === 'true'
}

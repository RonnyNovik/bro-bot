import { z } from 'zod'

// Database schemas
export const TaskStatus = z.enum(['pending', 'completed', 'cancelled'])
export const Priority = z.enum(['low', 'medium', 'high'])

export const Task = z.object({
  id: z.number().nullable(),
  userPhone: z.string().min(1),
  description: z.string().min(1),
  urgency: Priority,
  importance: Priority,
  dueDate: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
  status: TaskStatus,
  response: z.string().optional()
})
export type Task = z.infer<typeof Task>

export const ReminderJob = z.object({
  id: z.number().optional(),
  taskId: z.number(),
  userPhone: z.string().min(1),
  runAt: z.string().datetime(),
  sentAt: z.string().datetime().nullable().optional(),
  response: z.string().optional()
})
export type ReminderJob = z.infer<typeof ReminderJob>

// Intent schemas
export const Intent = z.union([
  z.object({ intent: z.literal('dbAction'), payload: Task }),
  z.object({ intent: z.literal('schedulerAction'), payload: ReminderJob }),
  z.object({ intent: z.literal('requestInfoAction'), payload: z.object({ message: z.string().min(1) }) }),
  z.object({ intent: z.literal('chatAction'), payload: z.object({ message: z.string().min(1) }) }),
  z.object({ intent: z.literal('listTasksAction'), payload: z.object({ message: z.string().min(1) }) }),
  z.object({ intent: z.literal('noopAction') })
])
export type Intent = z.infer<typeof Intent>

// Chat interfaces
export interface ChatMessage { 
  role: 'system' | 'user' | 'assistant'
  content: string 
}

export interface ChatArgs {
  messages: ChatMessage[]
  model?: string
  temperature?: number
  maxTokens?: number
  timeoutMs?: number
}

export interface ChatJSONArgs extends ChatArgs {
  schemaHint?: string
}

// Environment configuration
export interface Environment {
  PORT: number
  TELEGRAM_BOT_TOKEN: string
  OPENAI_API_KEY: string
  DEFAULT_TZ: string
  NGROK_URL?: string
}

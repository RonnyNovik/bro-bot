import { z } from 'zod'
import { OPERATIONS, TABLES, TASK_STATUS } from '../constants'

// Database schemas
export const TaskStatus = z.enum(Object.values(TASK_STATUS) as [string, ...string[]])
export const Tables = z.enum(Object.values(TABLES) as [string, ...string[]]     )
export const Operations = z.enum(Object.values(OPERATIONS) as [string, ...string[]])

export const MessagePayload = z.object({
  message: z.string().min(1)
})

export type Message = z.infer<typeof MessagePayload>

// Table-specific schemas
export const UserPayload = z.object({
  id: z.string().min(1),
  timezone: z.string().min(1),
})
export type User = z.infer<typeof UserPayload>

export const JobPayload = z.object({
  taskId: z.string(),
  userId: z.string().min(1),
  message: z.string().min(1),
  runAt: z.string().datetime(),
  sentAt: z.string().datetime().nullable().optional(),
})
export type Job = z.infer<typeof JobPayload>

export const TaskPayload = z.object({
  id: z.string().nullable(),
  status: TaskStatus,
  isUrgent: z.boolean(),
  isImportant: z.boolean(),
  userId: z.string().min(1),
  description: z.string().min(1),
  createdAt: z.string().datetime(),
  tags: z.array(z.string().min(1)).optional(), // Array of non-empty strings
  dueDate: z.string().datetime().nullable(),
})
export type Task = z.infer<typeof TaskPayload>

// Table-specific payload schemas (partial for updates)
export const TaskDataPayload = TaskPayload.partial()
export const UserDataPayload = UserPayload.partial()
export const JobDataPayload = JobPayload.partial()

// Main DbAction schema with table-specific filters and payloads
const ByFilterSchema = z.discriminatedUnion('table', [
  z.object({ table: z.literal('tasks'), filters: TaskDataPayload }),
  z.object({ table: z.literal('users'), filters: UserDataPayload }),
  z.object({ table: z.literal('reminder_jobs'), filters: JobDataPayload }),
]).optional();

const ByTextSchema = z.object({
  query: z.string(),
  top_k: z.number().int().min(1).max(12).optional()
}).optional();

const SelectorSchema = z.object({
  by_id: z.string().optional(),
  by_filters: ByFilterSchema,
  by_text: ByTextSchema
}).optional();

const PayloadSchema = z.discriminatedUnion('table', [
  z.object({ table: z.literal('tasks'), data: TaskDataPayload }),
  z.object({ table: z.literal('users'), data: UserDataPayload }),
  z.object({ table: z.literal('reminder_jobs'), data: JobDataPayload }),
]).optional();

export const DbAction = z.object({
  table: Tables,
  operation: Operations,
  selector: SelectorSchema,
  payload: PayloadSchema
}).refine(a => a.operation === 'create' || !!a.selector, {
  message: "Non-create operations require a selector"
})
export type DbAction = z.infer<typeof DbAction>

// Intent schemas - Single action
export const SingleIntentResponse = z.union([
  z.object({ intent: z.literal('dbAction'), payload: DbAction }),
  z.object({ intent: z.literal('chatAction'), payload: MessagePayload }),
  z.object({ intent: z.literal('schedulerAction'), payload: JobPayload }),
  z.object({ intent: z.literal('requestInfoAction'), payload: MessagePayload }),
  z.object({ intent: z.literal('listTasksAction'), payload: MessagePayload }),
  z.object({ intent: z.literal('briefUserAction'), payload: MessagePayload }),
  z.object({ intent: z.literal('startupAction'), payload: MessagePayload }),
])

// Tool chain support - Array of actions to be executed sequentially
export const ToolChainResponse = z.object({
  toolChain: z.array(SingleIntentResponse).min(1)
})

// Combined response type that supports both single actions and tool chains
export const IntentResponse = z.union([
  SingleIntentResponse,
  ToolChainResponse
])

export type SingleIntentResponse = z.infer<typeof SingleIntentResponse>
export type ToolChainResponse = z.infer<typeof ToolChainResponse>
export type IntentResponse = z.infer<typeof IntentResponse>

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
  FEATURE_TASKS_V2?: boolean
}

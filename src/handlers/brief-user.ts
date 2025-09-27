import { chatJSON } from '../services/llm.js'
import { listPendingTasksForUser } from '../services/database.js'
import { getHistory, pushMessage } from '../services/memory.js'
import { logEvent } from '../services/logs.js'
import type { Message } from '../types/index.js'

interface BriefContext {
  chatId: string
  message?: string
}

export async function handleBriefUserAction(ctx: BriefContext): Promise<string> {
  const userTasks = listPendingTasksForUser(ctx.chatId)
  const history = getHistory(ctx.chatId)

  const taskLines = userTasks
    .map(task => `- ${task.description} (urgent: ${task.isUrgent ? 'yes' : 'no'}, important: ${task.isImportant ? 'yes' : 'no'}${task.dueDate ? `, due: ${task.dueDate}` : ''})`)
    .join('\n')

  const historyLines = history
    .map(message => `${message.role}: ${message.content}`)
    .join('\n')

  const prompt = `You are a helpful assistant that provides a concise briefing on the user's tasks.
Pending tasks:
${taskLines || '- None'}
Conversation history:
${historyLines || '- No previous messages'}
User message: ${ctx.message ?? ''}
Respond with a short, friendly summary that highlights the most urgent or important items. If there are no tasks, congratulate the user and suggest a next step.
Return JSON: {"message": string}`

  const messages = [...history, { role: 'user' as const, content: prompt }]

  const response = await chatJSON<Message>({
    messages,
    temperature: 0.1,
    maxTokens: 500
  })

  const llmReply = response.object?.message
  const trimmedReply = typeof llmReply === 'string' ? llmReply.trim() : ''
  let reply: string

  if (trimmedReply) {
    reply = llmReply as string
  } else {
    reply = buildFallbackBrief(userTasks)
    logEvent({
      level: 'info',
      scope: 'handler',
      message: 'Falling back to deterministic brief summary',
      data: { chatId: ctx.chatId, tasks: userTasks.length }
    })
  }

  pushMessage({ userId: ctx.chatId, message: { role: 'assistant', content: reply } })

  return reply
}



function buildFallbackBrief(tasks: ReturnType<typeof listPendingTasksForUser>): string {
  if (!tasks.length) {
    return 'No pending tasks. You are all caught up! Let me know if you would like to plan something new.'
  }

  const lines = tasks
    .slice(0, 3)
    .map((task, index) => {
      const annotations: string[] = []
      if (task.isUrgent > 0) annotations.push('urgent')
      if (task.isImportant > 0) annotations.push('important')
      if (task.dueDate) annotations.push(`due ${task.dueDate}`)
      const suffix = annotations.length ? ` (${annotations.join(', ')})` : ''
      return `${index + 1}. ${task.description}${suffix}`
    })

  const remaining = tasks.length - lines.length
  const remainderLine = remaining > 0 ? `\n...and ${remaining} more.` : ''
  return `You have ${tasks.length} pending task${tasks.length === 1 ? '' : 's'}. Here is what to focus on next:\n${lines.join('\n')}${remainderLine}\nLet me know if you would like to update or mark any of them done.`
}


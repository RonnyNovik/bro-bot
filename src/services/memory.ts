import { ChatMessage } from '../types/index.js'

const messageHistory = new Map<string, ChatMessage[]>()

export function pushMessage(args: { userId: string; message: ChatMessage }): void {
  const { userId, message } = args
  if (!messageHistory.has(userId)) messageHistory.set(userId, [])
  const history = messageHistory.get(userId)!
  history.push(message)
  if (history.length > 20) history.splice(0, history.length - 20)
}

export function getHistory(userId: string): ChatMessage[] {
  return messageHistory.get(userId) || []
}

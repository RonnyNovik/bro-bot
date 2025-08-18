import { ChatMessage } from '../types/index.js'

const messageHistory = new Map<string, ChatMessage[]>()

export function pushMessage(args: { userPhone: string; message: ChatMessage }): void {
  const { userPhone, message } = args
  if (!messageHistory.has(userPhone)) {
    messageHistory.set(userPhone, [])
  }
  
  const history = messageHistory.get(userPhone)!
  history.push(message)
  
  // Keep only last 20 messages to prevent memory bloat
  if (history.length > 20) {
    history.splice(0, history.length - 20)
  }
}

export function getHistory(userPhone: string): ChatMessage[] {
  return messageHistory.get(userPhone) || []
}

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

export function normalizeChatMessages(messages: ChatMessage[]): ChatMessage[] {
  const filtered = messages.filter((message) => message.role === 'user' || message.role === 'assistant')

  let foundFirstUser = false
  return filtered.filter((message) => {
    if (message.role === 'assistant' && !foundFirstUser) {
      return false
    }

    if (message.role === 'user') {
      foundFirstUser = true
    }

    return true
  })
}

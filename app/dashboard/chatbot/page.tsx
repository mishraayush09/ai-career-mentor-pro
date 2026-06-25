"use client"

import { useState, useRef, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { chatSuggestions } from "@/lib/data"
import { motion, AnimatePresence } from "framer-motion"
import { cn } from "@/lib/utils"
import { Send, Brain, Sparkles, Plus, Trash2 } from "lucide-react"
import { useResumeProfile } from "@/lib/resume-context"

type Message = { role: "user" | "assistant"; content: string }

type ConversationSummary = {
  id: string
  title: string
  last_message_at: string | null
  message_count: number
}

// ---------------------------------------------------------------------------
// Persistence helpers
// ---------------------------------------------------------------------------

async function apiFetch<T>(url: string, options?: RequestInit): Promise<T | null> {
  try {
    const res = await fetch(url, {
      headers: { "Content-Type": "application/json" },
      ...options,
    })
    if (!res.ok) return null
    if (res.status === 204) return null
    return res.json() as Promise<T>
  } catch {
    return null
  }
}

async function loadConversations(): Promise<ConversationSummary[]> {
  const data = await apiFetch<{ conversations: ConversationSummary[] }>("/api/chat/conversations")
  return data?.conversations ?? []
}

async function createConversation(): Promise<string | null> {
  const data = await apiFetch<{ conversation: ConversationSummary }>("/api/chat/conversations", {
    method: "POST",
    body: JSON.stringify({ title: "New conversation" }),
  })
  return data?.conversation.id ?? null
}

async function loadMessages(conversationId: string): Promise<Message[]> {
  const data = await apiFetch<{ messages: Array<{ role: "user" | "assistant"; content: string }> }>(
    `/api/chat/conversations/${conversationId}/messages`
  )
  return data?.messages ?? []
}

async function persistMessage(conversationId: string, role: "user" | "assistant", content: string) {
  await apiFetch(`/api/chat/conversations/${conversationId}/messages`, {
    method: "POST",
    body: JSON.stringify({ role, content }),
  })
}

async function deleteConversation(conversationId: string) {
  await apiFetch(`/api/chat/conversations/${conversationId}`, { method: "DELETE" })
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function ChatbotPage() {
  const { profile } = useResumeProfile()
  const userName = profile?.name?.split(" ")[0] || "there"

  const WELCOME: Message = {
    role: "assistant",
    content: `Hi ${userName}! I'm your AI Career Assistant. Ask me anything about your resume, ATS score, skills, certifications, salary, or interview prep.`,
  }

  const [conversations, setConversations] = useState<ConversationSummary[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [messages, setMessages] = useState<Message[]>([WELCOME])
  const [input, setInput] = useState("")
  const [typing, setTyping] = useState(false)
  const [loadingConvs, setLoadingConvs] = useState(true)
  const endRef = useRef<HTMLDivElement>(null)

  // Scroll to bottom whenever messages or typing state changes
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages, typing])

  // Load conversation list on mount
  useEffect(() => {
    loadConversations().then((convs) => {
      setConversations(convs)
      setLoadingConvs(false)
    })
  }, [])

  const selectConversation = useCallback(async (id: string) => {
    setActiveId(id)
    const msgs = await loadMessages(id)
    setMessages(msgs.length > 0 ? msgs : [WELCOME])
  }, [WELCOME])

  const startNewConversation = useCallback(async () => {
    const id = await createConversation()
    if (!id) return
    const fresh: ConversationSummary = {
      id,
      title: "New conversation",
      last_message_at: null,
      message_count: 0,
    }
    setConversations((prev) => [fresh, ...prev])
    setActiveId(id)
    setMessages([WELCOME])
    setInput("")
  }, [WELCOME])

  const handleDeleteConversation = useCallback(
    async (e: React.MouseEvent, id: string) => {
      e.stopPropagation()
      await deleteConversation(id)
      setConversations((prev) => prev.filter((c) => c.id !== id))
      if (activeId === id) {
        setActiveId(null)
        setMessages([WELCOME])
      }
    },
    [activeId, WELCOME]
  )

  async function send(text: string) {
    const content = text.trim()
    if (!content) return

    let convId = activeId
    if (!convId) {
      convId = await createConversation()
      if (!convId) return
      setActiveId(convId)
      setConversations((prev) => [
        { id: convId!, title: content.slice(0, 100), last_message_at: new Date().toISOString(), message_count: 0 },
        ...prev,
      ])
    }

    const userMsg: Message = { role: "user", content }
    const nextMessages = [...messages, userMsg]
    setMessages(nextMessages)
    setInput("")
    setTyping(true)

    // Persist user message
    persistMessage(convId, "user", content)

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextMessages }),
      })

      if (!res.ok || !res.body) throw new Error("Failed to chat")

      setTyping(false)
      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let assistantContent = ""

      setMessages((m) => [...m, { role: "assistant", content: "" }])

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        const chunk = decoder.decode(value, { stream: true })
        assistantContent += chunk
        setMessages((m) => {
          const lastIdx = m.length - 1
          if (m[lastIdx].role === "assistant") {
            const updated = [...m]
            updated[lastIdx].content = assistantContent
            return updated
          }
          return m
        })
      }

      // Persist assistant message
      persistMessage(convId, "assistant", assistantContent)

      // Update sidebar
      setConversations((prev) =>
        prev.map((c) =>
          c.id === convId
            ? { ...c, title: c.message_count === 0 ? content.slice(0, 100) : c.title, last_message_at: new Date().toISOString(), message_count: c.message_count + 2 }
            : c
        )
      )

    } catch (err) {
      console.error(err)
      setTyping(false)
      setMessages((m) => [...m, { role: "assistant", content: "Sorry, I couldn't process your request right now." }])
    }
  }

  // Derive dynamic suggestions based on profile, or fallback to default
  const dynamicSuggestions = profile?.skills?.slice(0, 3).map(skill => `How can I improve my ${skill} skills?`) 
                             || chatSuggestions

  return (
    <div className="flex h-[calc(100vh-7rem)] gap-4">
      {/* Sidebar */}
      <aside className="hidden w-56 shrink-0 flex-col gap-2 lg:flex">
        <Button
          variant="outline"
          size="sm"
          className="w-full justify-start gap-2"
          onClick={startNewConversation}
        >
          <Plus className="size-3.5" />
          New chat
        </Button>

        <div className="flex-1 overflow-y-auto rounded-xl border border-border bg-card p-2">
          {loadingConvs ? (
            <p className="px-2 py-3 text-xs text-muted-foreground">Loading…</p>
          ) : conversations.length === 0 ? (
            <p className="px-2 py-3 text-xs text-muted-foreground">No conversations yet.</p>
          ) : (
            conversations.map((c) => (
              <div
                key={c.id}
                onClick={() => selectConversation(c.id)}
                className={cn(
                  "group flex cursor-pointer items-center justify-between rounded-lg px-2 py-2 text-xs transition-colors hover:bg-accent",
                  activeId === c.id && "bg-accent font-medium"
                )}
              >
                <span className="line-clamp-2 flex-1 leading-snug text-foreground">{c.title}</span>
                <button
                  onClick={(e) => handleDeleteConversation(e, c.id)}
                  className="ml-1 shrink-0 rounded p-0.5 opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100"
                  aria-label="Delete conversation"
                >
                  <Trash2 className="size-3" />
                </button>
              </div>
            ))
          )}
        </div>
      </aside>

      {/* Main chat panel */}
      <div className="flex flex-1 flex-col">
        <div className="mb-4 flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Brain className="size-5" />
          </span>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-foreground">AI Career Assistant</h1>
            <p className="text-xs text-muted-foreground">Always online · Powered by Career Mentor Pro</p>
          </div>
        </div>

        <div className="flex flex-1 flex-col overflow-hidden rounded-2xl border border-border bg-card">
          <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
            {messages.map((m, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className={cn("flex gap-3", m.role === "user" && "flex-row-reverse")}
              >
                <span
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                    m.role === "assistant"
                      ? "bg-primary text-primary-foreground"
                      : "bg-accent text-accent-foreground",
                  )}
                >
                  {m.role === "assistant" ? <Sparkles className="size-4" /> : "ME"}
                </span>
                <div
                  className={cn(
                    "max-w-[80%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap",
                    m.role === "assistant"
                      ? "bg-muted text-foreground"
                      : "bg-primary text-primary-foreground",
                  )}
                >
                  {m.content}
                </div>
              </motion.div>
            ))}

            <AnimatePresence>
              {typing && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex gap-3"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <Sparkles className="size-4" />
                  </span>
                  <div className="flex items-center gap-1 rounded-2xl bg-muted px-4 py-3">
                    {[0, 1, 2].map((d) => (
                      <span
                        key={d}
                        className="size-1.5 animate-bounce rounded-full bg-muted-foreground"
                        style={{ animationDelay: `${d * 0.15}s` }}
                      />
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            <div ref={endRef} />
          </div>

          <div className="border-t border-border p-4">
            {messages.length <= 1 && (
              <div className="mb-3 flex flex-wrap gap-2">
                {dynamicSuggestions.map((s) => (
                  <button
                    key={s}
                    onClick={() => send(s)}
                    className="rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault()
                send(input)
              }}
              className="flex items-center gap-2"
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about your career, resume, or interviews..."
                className="h-11 flex-1 rounded-xl border border-border bg-background px-4 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-ring/30"
              />
              <Button type="submit" size="icon" className="size-11 shrink-0" aria-label="Send message">
                <Send className="size-4" />
              </Button>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}

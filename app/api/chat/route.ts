// app/api/chat/route.ts
// POST — authenticated chat endpoint.
// 1. Verifies the session via the server Supabase client (respects RLS).
// 2. Fetches the user's most-recently-uploaded resume that has status "ready".
// 3. Serialises the parsed_profile into a system prompt for personalised career advice.
// 4. Forwards the conversation history to the Groq API and streams the response.

import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import type { ParsedProfile } from '@/lib/resume'
import { normalizeChatMessages } from '@/lib/chat'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

interface ChatRequestBody {
  messages: ChatMessage[]
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Converts a ParsedProfile into a readable block of text used as context.
 */
function buildResumeContext(profile: ParsedProfile): string {
  const lines: string[] = ['## Candidate Resume (parsed)']

  if (profile.name)     lines.push(`**Name:** ${profile.name}`)
  if (profile.email)    lines.push(`**Email:** ${profile.email}`)
  if (profile.phone)    lines.push(`**Phone:** ${profile.phone}`)
  if (profile.location) lines.push(`**Location:** ${profile.location}`)

  if (profile.summary) {
    lines.push('', '### Summary', profile.summary)
  }

  if (profile.skills?.length) {
    lines.push('', '### Skills', profile.skills.join(', '))
  }

  if (profile.experience?.length) {
    lines.push('', '### Work Experience')
    for (const exp of profile.experience) {
      const period = exp.period ? ` (${exp.period})` : ''
      lines.push(`- **${exp.role}** at ${exp.company}${period}`)
      if (exp.summary) lines.push(`  ${exp.summary}`)
    }
  }

  if (profile.education?.length) {
    lines.push('', '### Education')
    for (const edu of profile.education) {
      const year = edu.year ? ` — ${edu.year}` : ''
      lines.push(`- ${edu.degree}, ${edu.school}${year}`)
    }
  }

  if (profile.certifications?.length) {
    lines.push('', '### Certifications', profile.certifications.join(', '))
  }

  if (profile.projects?.length) {
    lines.push('', '### Projects', profile.projects.join('; '))
  }

  return lines.join('\n')
}

/**
 * Returns the system prompt, injecting the resume context when available.
 */
function buildSystemPrompt(resumeContext: string | null): string {
  const base = `You are an expert AI Career Mentor embedded in a career-development platform.
Your role is to give concise, actionable, and personalised career advice.
Focus on resume improvement, ATS optimisation, skill-gap analysis, interview preparation,
job matching, certifications, salary negotiation, and career roadmapping.
Be specific, encouraging, and data-driven. Keep responses clear and easy to scan.
If the user asks about anything outside careers, resumes, interviews, or job search support,
politely refuse and say you can only answer career-related questions.`

  if (!resumeContext) {
    return (
      base +
      '\n\nNote: No resume data is available for this user yet. Encourage them to upload their resume for personalised advice, but still answer general career questions helpfully.'
    )
  }

  return (
    base +
    '\n\nThe following resume data belongs to the authenticated user you are advising. ' +
    'Use it to personalise every response — reference their actual skills, experience, and goals.\n\n' +
    resumeContext
  )
}

function isOffTopicUserRequest(content: string): boolean {
  const normalized = content.toLowerCase()
  const offTopicPhrases = [
    'weather', 'forecast', 'temperature', 'rain', 'sunny', 'snow', 'windy',
    'news', 'politics', 'stock', 'crypto', 'bitcoin',
    'football', 'soccer', 'cricket', 'movie', 'recipe', 'travel', 'flight', 'hotel',
    'astrology', 'horoscope', 'joke', 'funny', 'memes', 'game',
    'sports score', 'score', 'time', 'date'
  ]
  return offTopicPhrases.some((phrase) => normalized.includes(phrase))
}

// ---------------------------------------------------------------------------
// Route handler
// ---------------------------------------------------------------------------

export async function POST(request: Request) {
  // 1. Parse request body
  let body: ChatRequestBody
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 })
  }

  const { messages } = body
  if (!Array.isArray(messages) || messages.length === 0) {
    return NextResponse.json({ error: '`messages` must be a non-empty array.' }, { status: 400 })
  }

  // 2. Authenticate user
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorised. Please sign in.' }, { status: 401 })
  }

  // 3. Fetch the latest ready resume for this user
  let resumeContext: string | null = null
  try {
    const { data: resume, error } = await supabase
      .from('resumes')
      .select('parsed_profile, ats_score, original_filename, created_at')
      .eq('user_id', user.id)
      .eq('status', 'ready')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (!error && (resume as any)?.parsed_profile) {
      const profile = (resume as any).parsed_profile as unknown as ParsedProfile
      resumeContext = buildResumeContext(profile)

      if ((resume as any).ats_score != null) {
        resumeContext += `\n\n**Current ATS Score:** ${(resume as any).ats_score}/100`
      }
    }
  } catch (err) {
    console.error('[chat] Failed to fetch resume:', err)
  }

  // 4. Build system prompt
  const systemPrompt = buildSystemPrompt(resumeContext)

  // 5. Validate and normalise messages (must start with user and exclude the initial assistant welcome text)
  const groqMessages = normalizeChatMessages(messages).map((m) => ({ role: m.role, content: m.content }))

  if (groqMessages[0]?.role !== 'user') {
    return NextResponse.json(
      { error: 'First message must have role "user".' },
      { status: 400 }
    )
  }

  const lastUserMessage = [...groqMessages].reverse().find((m) => m.role === 'user')
  if (lastUserMessage && isOffTopicUserRequest(lastUserMessage.content)) {
    return new Response(
      'Sorry, I can only answer career-related questions about resumes, interviews, skills, job search, ATS optimisation, certifications, salary, or career roadmaps.',
      {
        status: 200,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      }
    )
  }

  // 6. Validate GROQ_API_KEY
  const groqApiKey = process.env.GROQ_API_KEY
  if (!groqApiKey) {
    console.error('[chat] GROQ_API_KEY is not set.')
    return NextResponse.json(
      { error: 'AI service is not configured. Please contact support.' },
      { status: 503 }
    )
  }

  // 7. Call Groq Chat Completions API (streaming)
  try {
    const groqResponse = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${groqApiKey}`,
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        max_tokens: 1024,
        stream: true,
        messages: [
          { role: 'system', content: systemPrompt },
          ...groqMessages,
        ],
      }),
    })

    if (!groqResponse.ok) {
      const errText = await groqResponse.text()
      console.error('[chat] Groq API error:', errText)
      return NextResponse.json(
        { error: 'Failed to get a response from the AI. Please try again.' },
        { status: 502 }
      )
    }

    // Stream SSE from Groq, forwarding only the text deltas to the client
    const readable = new ReadableStream({
      async start(controller) {
        const reader = groqResponse.body!.getReader()
        const decoder = new TextDecoder()
        let buffer = ''

        try {
          while (true) {
            const { done, value } = await reader.read()
            if (done) break

            buffer += decoder.decode(value, { stream: true })
            const lines = buffer.split('\n')
            buffer = lines.pop() ?? ''

            for (const line of lines) {
              const trimmed = line.trim()
              if (!trimmed.startsWith('data:')) continue
              const data = trimmed.slice(5).trim()
              if (data === '[DONE]') continue

              try {
                const parsed = JSON.parse(data)
                const delta = parsed.choices?.[0]?.delta?.content
                if (typeof delta === 'string' && delta.length > 0) {
                  controller.enqueue(new TextEncoder().encode(delta))
                }
              } catch {
                // Malformed SSE chunk — skip
              }
            }
          }
        } finally {
          controller.close()
        }
      },
    })

    return new Response(readable, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Transfer-Encoding': 'chunked',
        'Cache-Control': 'no-cache',
      },
    })
  } catch (err) {
    console.error('[chat] Groq API error:', err)
    return NextResponse.json(
      { error: 'Failed to get a response from the AI. Please try again.' },
      { status: 502 }
    )
  }
}

// app/api/resume/rewrite-section/route.ts
// POST { section: string, action: string, content: string }
// Rewrites a resume section using the specified action style.

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { callGroqJSON } from '@/lib/groq'

const VALID_ACTIONS = ['improve', 'rewrite', 'professional', 'shorten', 'expand', 'grammar', 'action_verbs'] as const
type RewriteAction = typeof VALID_ACTIONS[number]

const ACTION_INSTRUCTIONS: Record<RewriteAction, string> = {
  improve:      'Improve the content while keeping the same meaning. Make it more impactful, clear, and professional.',
  rewrite:      'Completely rewrite the content from scratch while preserving all factual information. Use a fresh perspective.',
  professional: 'Rewrite in a highly professional, corporate-ready tone. Use formal language and industry-standard terminology.',
  shorten:      'Make the content significantly more concise while retaining the most important information. Remove redundancy.',
  expand:       'Expand the content with more detail, context, and specifics. Add depth while staying factual and relevant.',
  grammar:      'Fix all grammar, punctuation, and spelling issues. Improve sentence structure without changing meaning.',
  action_verbs: 'Rewrite using strong, impactful action verbs at the start of each bullet point. Replace weak verbs like "worked on", "helped", "responsible for" with powerful alternatives like "Engineered", "Spearheaded", "Orchestrated", "Delivered".',
}

const SYSTEM_PROMPT = `You are an expert resume writer. Rewrite the provided resume content according to the specified action.

Return ONLY a valid JSON object matching this exact schema. No markdown, no explanation, no preamble.

{
  "original": "<the original content as provided>",
  "rewritten": "<the rewritten content following the action instruction>",
  "changes": ["array of 2-4 specific changes made, explaining why each improves the content"]
}

Rules:
- NEVER invent fake experience, fake projects, fake companies, or fake skills.
- Preserve all factual information — dates, company names, degrees, numbers.
- The rewritten version should be ready to paste directly into a resume.
- Return only the JSON — no backticks, no "json" prefix, no surrounding text.`

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorised.' }, { status: 401 })
  }

  let section: string
  let action: RewriteAction
  let content: string

  try {
    const body = await request.json()
    section = body?.section
    action  = body?.action
    content = body?.content

    if (!section || typeof section !== 'string') {
      return NextResponse.json({ error: 'Missing "section" field.' }, { status: 400 })
    }
    if (!action || !VALID_ACTIONS.includes(action)) {
      return NextResponse.json({ error: `Invalid action. Must be one of: ${VALID_ACTIONS.join(', ')}` }, { status: 400 })
    }
    if (!content || typeof content !== 'string' || content.trim().length < 5) {
      return NextResponse.json({ error: 'Content must be a non-empty string.' }, { status: 400 })
    }
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 })
  }

  const actionInstruction = ACTION_INSTRUCTIONS[action]

  try {
    const result = await callGroqJSON(
      SYSTEM_PROMPT,
      `Section: ${section}\nAction: ${action}\nInstruction: ${actionInstruction}\n\nContent to rewrite:\n\n${content}`,
      { maxTokens: 2048 }
    )
    return NextResponse.json(result)
  } catch (err) {
    console.error('[rewrite-section] Error:', err)
    return NextResponse.json({ error: 'Section rewrite failed.' }, { status: 500 })
  }
}

// app/api/resume/career-suggestions/route.ts
// POST — AI career suggestions based on resume.

import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { callGroqJSON } from '@/lib/groq'
import { serializeProfile } from '@/lib/serialize-profile'
import type { ParsedProfile } from '@/lib/resume'

const SYSTEM_PROMPT = `You are a highly experienced AI career mentor. Based on the provided resume, offer personalized career advancement suggestions.

Return ONLY a valid JSON object matching this exact schema. No markdown, no explanation, no preamble.

{
  "bestMatchingRoles": [
    { "role": "<job title>", "matchScore": <integer 0-100>, "reason": "1-2 sentence explanation" }
  ],
  "certifications": [
    { "name": "<certification name>", "provider": "<provider name>", "reason": "why it helps" }
  ],
  "courses": [
    { "name": "<course topic/name>", "platform": "<suggested platform like Coursera/Udemy>", "reason": "why it helps" }
  ],
  "technologies": [
    { "name": "<tech name>", "category": "<language/framework/tool>", "reason": "why they should learn it" }
  ],
  "portfolioImprovements": [
    "actionable suggestion for projects or portfolio"
  ],
  "improvementPriorityList": [
    { "priority": 1, "item": "most important thing to do", "impact": "high|medium|low" }
  ]
}

Rules:
- Suggestions must be highly tailored to the candidate's current experience level and skills.
- Do not suggest beginner concepts to a senior developer, and vice versa.
- Provide realistic and industry-relevant roles, certifications, and technologies.
- Return only the JSON — no backticks, no "json" prefix, no surrounding text.`

export async function POST() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorised.' }, { status: 401 })
  }

  const { data: resume, error: dbError } = await supabase
    .from('resumes')
    .select('parsed_profile')
    .eq('user_id', user.id)
    .eq('status', 'ready')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (dbError) {
    return NextResponse.json({ error: 'Failed to fetch resume.' }, { status: 500 })
  }

  if (!resume?.parsed_profile) {
    return NextResponse.json({ resumeFound: false })
  }

  const profile     = resume.parsed_profile as unknown as ParsedProfile
  const profileText = serializeProfile(profile)

  try {
    const result = await callGroqJSON(
      SYSTEM_PROMPT,
      `Analyze this resume and provide career suggestions:\n\n${profileText}`,
      { maxTokens: 2500 }
    )
    return NextResponse.json({ resumeFound: true, ...result })
  } catch (err) {
    console.error('[career-suggestions] Error:', err)
    return NextResponse.json({ error: 'Career suggestions failed.' }, { status: 500 })
  }
}

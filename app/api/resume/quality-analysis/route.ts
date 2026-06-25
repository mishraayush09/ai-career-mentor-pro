// app/api/resume/quality-analysis/route.ts
// POST — AI-powered overall resume quality analysis.
// Returns: overallScore, strengths, weaknesses, professionalism, readability,
//          grammar, resumeLength, formattingSuggestions, sectionCompleteness.

import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { callGroqJSON } from '@/lib/groq'
import { serializeProfile } from '@/lib/serialize-profile'
import type { ParsedProfile } from '@/lib/resume'

const SYSTEM_PROMPT = `You are an expert resume reviewer and career counselor. Analyze the resume data below and provide a comprehensive quality assessment.

Return ONLY a valid JSON object matching this exact schema. No markdown, no explanation, no preamble.

{
  "overallScore": <integer 0-100>,
  "strengths": ["array of 3-5 specific strengths found in this resume"],
  "weaknesses": ["array of 3-5 specific weaknesses or gaps"],
  "professionalism": {
    "score": <integer 0-100>,
    "feedback": "2-3 sentence assessment of how professional the resume reads"
  },
  "readability": {
    "score": <integer 0-100>,
    "feedback": "2-3 sentence assessment of how easy the resume is to read and scan"
  },
  "grammar": {
    "score": <integer 0-100>,
    "feedback": "2-3 sentence assessment of grammar quality based on the content provided"
  },
  "resumeLength": {
    "verdict": "appropriate" | "too_short" | "too_long",
    "feedback": "1-2 sentence assessment of resume length relative to experience level"
  },
  "formattingSuggestions": ["array of 3-5 actionable formatting improvement suggestions"],
  "sectionCompleteness": [
    { "section": "Profile Summary", "present": <boolean>, "quality": <integer 0-100>, "feedback": "1 sentence" },
    { "section": "Skills", "present": <boolean>, "quality": <integer 0-100>, "feedback": "1 sentence" },
    { "section": "Experience", "present": <boolean>, "quality": <integer 0-100>, "feedback": "1 sentence" },
    { "section": "Education", "present": <boolean>, "quality": <integer 0-100>, "feedback": "1 sentence" },
    { "section": "Projects", "present": <boolean>, "quality": <integer 0-100>, "feedback": "1 sentence" },
    { "section": "Certifications", "present": <boolean>, "quality": <integer 0-100>, "feedback": "1 sentence" },
    { "section": "Achievements", "present": <boolean>, "quality": <integer 0-100>, "feedback": "1 sentence" }
  ]
}

Rules:
- Be honest and constructive — don't inflate scores.
- Strengths and weaknesses must be specific to THIS resume, not generic advice.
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
    const result = await callGroqJSON(SYSTEM_PROMPT, `Analyze this resume:\n\n${profileText}`, { maxTokens: 2048 })
    return NextResponse.json({ resumeFound: true, ...result })
  } catch (err) {
    console.error('[quality-analysis] Error:', err)
    return NextResponse.json({ error: 'Quality analysis failed.' }, { status: 500 })
  }
}

// app/api/resume/one-click-improve/route.ts
// POST — AI completely improves the resume while maintaining the ParsedProfile schema.

import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { callGroqJSON } from '@/lib/groq'
import type { ParsedProfile } from '@/lib/resume'

const SYSTEM_PROMPT = `You are a world-class professional resume writer. Your task is to take a parsed resume and return an improved version of it.

You MUST return ONLY a valid JSON object. It MUST have this exact structure:

{
  "improved": {
    // The completely rewritten ParsedProfile object
    // MUST follow the exact schema of the input resume
    "name": "...",
    "email": "...",
    "phone": "...",
    "location": "...",
    "summary": "...",
    "experience_level": "...",
    "total_years_experience": ...,
    "skills": ["..."],
    "technologies": ["..."],
    "certifications": ["..."],
    "projects": ["..."],
    "education": [ { "degree": "...", "school": "...", "year": "..." } ],
    "experience": [
      {
        "role": "...",
        "company": "...",
        "period": "...",
        "location": "...",
        "summary": "...",
        "bullets": ["..."]
      }
    ]
  },
  "changesSummary": [
    "List of 3-5 major improvements you made to the resume"
  ]
}

Rules for the "improved" profile:
- Rewrite the 'summary' to be more impactful and professional.
- Rewrite all 'experience' bullets using the STAR method and strong action verbs.
- Reorganize or clean up 'skills' and 'technologies' if they are messy.
- DO NOT invent factual information (companies, dates, metrics, degrees). Keep factual information EXACTLY as provided.
- Maintain the exact same schema for the profile. Do not add new fields outside the standard ParsedProfile schema.
- Return ONLY the JSON object. No backticks, no "json" prefix, no explanation.`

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

  const profile = resume.parsed_profile as unknown as ParsedProfile

  try {
    const result = await callGroqJSON(
      SYSTEM_PROMPT,
      `Original resume JSON:\n\n${JSON.stringify(profile, null, 2)}`,
      { maxTokens: 4000 } // Need a large token limit for full resume generation
    )
    return NextResponse.json({ resumeFound: true, original: profile, ...result })
  } catch (err) {
    console.error('[one-click-improve] Error:', err)
    return NextResponse.json({ error: 'One-click improvement failed.' }, { status: 500 })
  }
}

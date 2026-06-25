// app/api/resume/enhance-experience/route.ts
// POST — AI enhancement of experience bullet points using STAR methodology.

import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { callGroqJSON } from '@/lib/groq'
import { serializeProfile } from '@/lib/serialize-profile'
import type { ParsedProfile } from '@/lib/resume'

const SYSTEM_PROMPT = `You are an expert technical resume writer. Your task is to enhance the candidate's work experience bullet points using the STAR (Situation, Task, Action, Result) methodology.

Return ONLY a valid JSON object matching this exact schema. No markdown, no explanation, no preamble.

{
  "experiences": [
    {
      "role": "<job title>",
      "company": "<company name>",
      "originalBullets": ["the original bullet points"],
      "enhancedBullets": ["the improved bullet points rewritten in STAR format"],
      "methodology": "STAR"
    }
  ]
}

Rules:
- Process EVERY experience entry provided.
- If an experience has no bullets, generate 2-3 strong bullets based on the role, company, and summary.
- NEVER invent factual information (e.g., fake metrics like "increased sales by 500%"). Instead, use placeholders like "[metric, e.g., 20%]" or rephrase to emphasize the action and impact without specific fake numbers.
- Start each enhanced bullet with a strong action verb.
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

  const profile = resume.parsed_profile as unknown as ParsedProfile

  if (!profile.experience?.length) {
    return NextResponse.json({
      resumeFound: true,
      experiences: [],
      message: 'No work experience found in your resume to enhance.',
    })
  }

  const experienceText = profile.experience.map((exp, i) => {
    const parts = [`${i + 1}. Role: ${exp.role} | Company: ${exp.company}`]
    if (exp.period) parts.push(`   Period: ${exp.period}`)
    if (exp.summary) parts.push(`   Summary: ${exp.summary}`)
    if (exp.bullets?.length) parts.push(`   Bullets:\n${exp.bullets.map(b => `    - ${b}`).join('\n')}`)
    return parts.join('\n')
  }).join('\n\n')

  try {
    const result = await callGroqJSON(
      SYSTEM_PROMPT,
      `Full resume context:\n${serializeProfile(profile)}\n\nExperience to enhance:\n${experienceText}`,
      { maxTokens: 3000 }
    )
    return NextResponse.json({ resumeFound: true, ...result })
  } catch (err) {
    console.error('[enhance-experience] Error:', err)
    return NextResponse.json({ error: 'Experience enhancement failed.' }, { status: 500 })
  }
}

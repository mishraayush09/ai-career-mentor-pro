// app/api/resume/skill-gap/route.ts
// POST — generates a skill gap analysis for the user's target role using Groq AI.
//
// Response (JSON):
//   { matchedSkills: string[], missingSkills: string[], recommendedSkills: {name: string, priority: number}[], resumeFound: boolean }

import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

const SKILL_GAP_SYSTEM_PROMPT = `You are an expert career coach and technical recruiter. Analyse the candidate's skills against industry standards for their experience level and infer their likely target role.
Identify the skills they have (matched), key skills they are missing for modern roles in that domain, and recommend the highest priority skills to learn next.

Return ONLY a valid JSON object matching this exact schema. No markdown, no explanation, no preamble.

{
  "matchedSkills": ["Skill 1", "Skill 2"],
  "missingSkills": ["Missing Skill 1", "Missing Skill 2"],
  "recommendedSkills": [
    { "name": "Skill A", "priority": <integer 1-100> },
    { "name": "Skill B", "priority": <integer 1-100> }
  ]
}

Rules:
- matchedSkills: Top 8-10 technical skills the candidate already possesses, extracted from their resume skills and technologies.
- missingSkills: 4-6 highly requested industry skills for their likely target role that are completely missing from their resume. Do not hallucinate skills they have.
- recommendedSkills: The top 4-6 skills they should learn next, with a priority score (1-100, where 100 is most critical). This should usually be a subset or similar to missingSkills.
- Return only the JSON — no backticks, no "json" prefix, no surrounding text.`

export async function POST(request: Request) {
  let targetRole = ''
  try {
    const body = await request.json()
    if (body.targetRole) targetRole = body.targetRole
  } catch {
    // Body optional
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorised.' }, { status: 401 })
  }

  // Fetch the active resume extraction
  const { data: profile } = await supabase
    .from('profiles')
    .select('active_resume_id')
    .eq('id', user.id)
    .single()

  if (!profile?.active_resume_id) {
     return NextResponse.json({ resumeFound: false })
  }

  const { data: extraction } = await supabase
    .from('resume_extractions')
    .select('skills, technologies, experience_level, experience')
    .eq('resume_id', profile.active_resume_id)
    .single()

  if (!extraction) {
    return NextResponse.json({ resumeFound: false })
  }

  const allSkills = Array.from(new Set([...(extraction.skills || []), ...(extraction.technologies || [])]))
  
  if (allSkills.length === 0) {
     return NextResponse.json({ resumeFound: false })
  }

  const groqApiKey = process.env.GROQ_API_KEY
  if (!groqApiKey) {
    return NextResponse.json({ error: 'AI service not configured.' }, { status: 503 })
  }

  const userPrompt = `Candidate Skills: ${allSkills.join(', ')}
Experience Level: ${extraction.experience_level || 'Unknown'}
${targetRole ? `Target Role: ${targetRole}` : 'Infer target role from skills and experience.'}

Analyse the skill gap.`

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
        messages: [
          { role: 'system', content: SKILL_GAP_SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
        ],
      }),
    })

    if (!groqResponse.ok) {
      const errText = await groqResponse.text()
      console.error('[skill-gap] Groq API error:', errText)
      return NextResponse.json({ error: 'AI analysis failed.' }, { status: 502 })
    }

    const groqData = await groqResponse.json()
    const raw = (groqData.choices?.[0]?.message?.content ?? '').trim()
    const json = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()

    const parsed = JSON.parse(json)

    return NextResponse.json({
      resumeFound: true,
      matchedSkills: parsed.matchedSkills ?? [],
      missingSkills: parsed.missingSkills ?? [],
      recommendedSkills: parsed.recommendedSkills ?? [],
    })
  } catch (err) {
    console.error('[skill-gap] Error:', err)
    return NextResponse.json({ error: 'Skill gap analysis failed.' }, { status: 500 })
  }
}

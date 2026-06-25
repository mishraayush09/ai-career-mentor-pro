// app/api/resume/job-match/route.ts
// POST — matches a job description against the user's resume using Groq AI.
//
// Response (JSON):
//   { matchScore: number, matchedSkills: string[], missingSkills: string[], jobSources: {source: string, confidence: number}[] }

import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import type { ParsedProfile } from '@/lib/resume'

const JOB_MATCH_SYSTEM_PROMPT = `You are an expert AI recruiting assistant. You are given a candidate's skills and a target Job Description (JD).
Your task is to evaluate the match and return a structured JSON response.

Return ONLY a valid JSON object matching this exact schema. No markdown, no explanation, no preamble.

{
  "matchScore": <integer 0-100>,
  "matchedSkills": ["Skill 1", "Skill 2"],
  "missingSkills": ["Missing Skill 1", "Missing Skill 2"],
  "jobSources": [
    { "source": "LinkedIn", "confidence": <integer 0-100> },
    { "source": "Indeed", "confidence": <integer 0-100> },
    { "source": "Company Career Page", "confidence": <integer 0-100> }
  ]
}

Rules:
- matchScore: Overall match percentage (0-100) based on how well the candidate's skills meet the JD's requirements.
- matchedSkills: Key skills from the JD that the candidate possesses.
- missingSkills: Key skills required or preferred in the JD that the candidate lacks.
- jobSources: Estimate how likely this job is to be found or applied to successfully on these platforms based on the profile match. You can include "LinkedIn", "Wellfound", "Indeed", "Company Career Page", etc. Keep it to 3-5 sources.
- Return only the JSON — no backticks, no "json" prefix, no surrounding text.`

export async function POST(request: Request) {
  let jobDescription = ''
  try {
    const body = await request.json()
    if (!body.jobDescription) {
      return NextResponse.json({ error: 'jobDescription is required.' }, { status: 400 })
    }
    jobDescription = body.jobDescription
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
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
     return NextResponse.json({ error: 'Please upload a resume first.' }, { status: 400 })
  }

  const { data: extraction } = await supabase
    .from('resume_extractions')
    .select('skills, technologies, experience_level')
    .eq('resume_id', profile.active_resume_id)
    .single()

  if (!extraction) {
    return NextResponse.json({ error: 'Resume extraction not found.' }, { status: 404 })
  }

  const allSkills = Array.from(new Set([...(extraction.skills || []), ...(extraction.technologies || [])]))

  const groqApiKey = process.env.GROQ_API_KEY
  if (!groqApiKey) {
    return NextResponse.json({ error: 'AI service not configured.' }, { status: 503 })
  }

  const userPrompt = `Candidate Skills: ${allSkills.join(', ')}
Candidate Experience Level: ${extraction.experience_level || 'Unknown'}

Job Description:
${jobDescription.slice(0, 5000)}`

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
          { role: 'system', content: JOB_MATCH_SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
        ],
      }),
    })

    if (!groqResponse.ok) {
      const errText = await groqResponse.text()
      console.error('[job-match] Groq API error:', errText)
      return NextResponse.json({ error: 'AI analysis failed.' }, { status: 502 })
    }

    const groqData = await groqResponse.json()
    const raw = (groqData.choices?.[0]?.message?.content ?? '').trim()
    const json = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()

    const parsed = JSON.parse(json)

    return NextResponse.json({
      matchScore: parsed.matchScore ?? 0,
      matchedSkills: parsed.matchedSkills ?? [],
      missingSkills: parsed.missingSkills ?? [],
      jobSources: parsed.jobSources ?? [],
    })
  } catch (err) {
    console.error('[job-match] Error:', err)
    return NextResponse.json({ error: 'Job match analysis failed.' }, { status: 500 })
  }
}

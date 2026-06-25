// app/api/resume/recruiter-eval/route.ts
// POST — generates a recruiter evaluation for the user's latest resume using Groq AI.
//
// Response (JSON):
//   { hiringProbability: number, salaryEstimate: {level: string, salary: number}[], checklist: {label: string, passed: boolean}[], strengths: {label: string, value: number}[], resumeFound: boolean }

import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import type { ParsedProfile } from '@/lib/resume'

function serializeProfile(profile: ParsedProfile): string {
  const lines: string[] = []

  if (profile.name)    lines.push(`Name: ${profile.name}`)
  if (profile.summary) lines.push(`Summary: ${profile.summary}`)

  if (profile.skills?.length)
    lines.push(`Skills: ${profile.skills.join(', ')}`)

  if (profile.experience?.length) {
    lines.push('Work Experience:')
    for (const exp of profile.experience) {
      const period = exp.period ? ` (${exp.period})` : ''
      lines.push(`  - ${exp.role} at ${exp.company}${period}`)
      if (exp.summary) lines.push(`    ${exp.summary}`)
      if (exp.bullets?.length) {
        for (const b of exp.bullets) lines.push(`    • ${b}`)
      }
    }
  }

  if (profile.education?.length) {
    lines.push('Education:')
    for (const edu of profile.education) {
      lines.push(`  - ${edu.degree}, ${edu.school}${edu.year ? ` (${edu.year})` : ''}`)
    }
  }

  if (profile.certifications?.length)
    lines.push(`Certifications: ${profile.certifications.join(', ')}`)
    
  if (profile.projects?.length)
    lines.push(`Projects: ${profile.projects.join('; ')}`)

  if (profile.experience_level)
    lines.push(`Experience Level: ${profile.experience_level}`)

  if (profile.total_years_experience != null)
    lines.push(`Total Years of Experience: ${profile.total_years_experience}`)

  return lines.join('\n')
}

const RECRUITER_SYSTEM_PROMPT = `You are a Senior Technical Recruiter evaluating a candidate's resume.

Return ONLY a valid JSON object matching this exact schema. No markdown, no explanation, no preamble.

{
  "hiringProbability": <integer 0-100>,
  "salaryEstimate": [
    { "level": "Junior", "salary": <integer representing annual salary in Lakhs INR or thousands USD (e.g., 8, 16, 28, 42)> },
    { "level": "Mid", "salary": <integer> },
    { "level": "Senior", "salary": <integer> },
    { "level": "Lead", "salary": <integer> }
  ],
  "checklist": [
    { "label": "Clear, quantified achievements", "passed": <boolean> },
    { "label": "Relevant skills for target role", "passed": <boolean> },
    { "label": "Consistent formatting & structure", "passed": <boolean> },
    { "label": "Modern tech stack", "passed": <boolean> },
    { "label": "Strong professional summary", "passed": <boolean> }
  ],
  "strengths": [
    { "label": "Technical depth", "value": <integer 0-100> },
    { "label": "Quantified impact", "value": <integer 0-100> },
    { "label": "Leadership", "value": <integer 0-100> },
    { "label": "Communication", "value": <integer 0-100> }
  ]
}

Rules:
- hiringProbability: your realistic assessment of their chances of passing a resume screen (0-100).
- salaryEstimate: estimate typical market salary bands for this profile's domain. Use simple numbers like 8, 16, 28, 42 representing either LPA (Lakhs Per Annum INR) if they seem based in India, or thousands (e.g. 80, 120, 160) if US/Global.
- checklist: evaluate the 5 criteria based on their resume.
- strengths: score their profile out of 100 for each of the 4 dimensions.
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

  const groqApiKey = process.env.GROQ_API_KEY
  if (!groqApiKey) {
    return NextResponse.json({ error: 'AI service not configured.' }, { status: 503 })
  }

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
          { role: 'system', content: RECRUITER_SYSTEM_PROMPT },
          { role: 'user', content: `Analyse this candidate profile:\n\n${profileText}` },
        ],
      }),
    })

    if (!groqResponse.ok) {
      const errText = await groqResponse.text()
      console.error('[recruiter-eval] Groq API error:', errText)
      return NextResponse.json({ error: 'AI analysis failed.' }, { status: 502 })
    }

    const groqData = await groqResponse.json()
    const raw = (groqData.choices?.[0]?.message?.content ?? '').trim()
    const json = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()

    const parsed = JSON.parse(json)

    return NextResponse.json({
      resumeFound: true,
      hiringProbability: parsed.hiringProbability ?? 50,
      salaryEstimate: parsed.salaryEstimate ?? [],
      checklist: parsed.checklist ?? [],
      strengths: parsed.strengths ?? [],
    })
  } catch (err) {
    console.error('[recruiter-eval] Error:', err)
    return NextResponse.json({ error: 'Recruiter evaluation failed.' }, { status: 500 })
  }
}

// app/api/resume/ats-analysis/route.ts
// POST — generates ATS analysis from the user's latest resume using Groq AI.
//
// Response (JSON):
//   { atsScore, breakdown, skillDistribution, scoreCards, resumeFound }

import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import type { ParsedProfile } from '@/lib/resume'

function serializeProfile(profile: ParsedProfile): string {
  const lines: string[] = []

  if (profile.name)    lines.push(`Name: ${profile.name}`)
  if (profile.summary) lines.push(`Summary: ${profile.summary}`)

  if (profile.skills?.length)
    lines.push(`Skills: ${profile.skills.join(', ')}`)

  if (profile.technologies?.length)
    lines.push(`Technologies: ${profile.technologies.join(', ')}`)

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

function buildFallbackAnalysis(profile: ParsedProfile, existingScore: number | null) {
  const skillCount = profile.skills?.length ?? 0
  const techCount = profile.technologies?.length ?? 0
  const expCount = profile.experience?.length ?? 0
  const hasSummary = Boolean(profile.summary)
  const hasEducation = Boolean(profile.education?.length)
  const hasProjects = Boolean(profile.projects?.length)
  const quantifiedBullets = (profile.experience ?? []).filter((exp) => (exp.bullets ?? []).some((item) => /\d/.test(item))).length

  const keywordCoverage = Math.min(100, 45 + skillCount * 5 + techCount * 3 + (expCount > 0 ? 6 : 0))
  const formatting = 88
  const recruiterFriendliness = Math.min(100, 50 + (hasSummary ? 10 : 0) + (expCount > 0 ? 12 : 0) + (hasProjects ? 8 : 0))
  const sectionCompleteness = Math.min(100, 55 + (hasSummary ? 10 : 0) + (hasEducation ? 10 : 0) + (skillCount > 0 ? 10 : 0) + (techCount > 0 ? 8 : 0) + (expCount > 0 ? 7 : 0))
  const quantifiedImpact = Math.min(100, 35 + quantifiedBullets * 10)

  const atsScore = typeof existingScore === 'number' && existingScore > 0
    ? existingScore
    : Math.round(keywordCoverage * 0.35 + formatting * 0.2 + recruiterFriendliness * 0.2 + sectionCompleteness * 0.15 + quantifiedImpact * 0.1)

  return {
    atsScore,
    breakdown: [
      { label: 'Keyword Coverage', value: keywordCoverage },
      { label: 'Formatting', value: formatting },
      { label: 'Recruiter Friendliness', value: recruiterFriendliness },
      { label: 'Section Completeness', value: sectionCompleteness },
      { label: 'Quantified Impact', value: quantifiedImpact },
    ],
    scoreCards: [
      { label: 'Resume Match Score', value: Math.min(100, Math.round(atsScore * 0.95)) },
      { label: 'Recruiter Friendliness', value: recruiterFriendliness },
      { label: 'Hiring Probability', value: Math.min(100, Math.round(atsScore * 0.9)) },
    ],
    feedback: 'Your resume structure and core skills are clear. Improve keyword matching and quantified achievements to raise ATS performance further.',
  }
}

const ATS_SYSTEM_PROMPT = `You are an expert ATS (Applicant Tracking System) analyser. Evaluate the resume data below and return a detailed ATS analysis.

Return ONLY a valid JSON object matching this exact schema. No markdown, no explanation, no preamble.

{
  "atsScore": <integer 0-100>,
  "breakdown": [
    { "label": "Keyword Coverage", "value": <integer 0-100> },
    { "label": "Formatting", "value": <integer 0-100> },
    { "label": "Recruiter Friendliness", "value": <integer 0-100> },
    { "label": "Section Completeness", "value": <integer 0-100> },
    { "label": "Quantified Impact", "value": <integer 0-100> }
  ],
  "scoreCards": [
    { "label": "Resume Match Score", "value": <integer 0-100> },
    { "label": "Recruiter Friendliness", "value": <integer 0-100> },
    { "label": "Hiring Probability", "value": <integer 0-100> }
  ],
  "feedback": "A 1-2 sentence summary of the overall ATS quality."
}

Rules:
- atsScore: overall ATS friendliness score based on keyword usage, formatting signals, section completeness, and quantified achievements.
- Keyword Coverage: how well the resume covers common industry keywords for the candidate's role.
- Formatting: whether the resume uses standard sections, headings, and avoids tables/images/graphics.
- Recruiter Friendliness: how easy it is for a recruiter to quickly scan and evaluate the candidate.
- Section Completeness: whether all essential sections are present (summary, experience, education, skills, etc).
- Quantified Impact: how many achievements are backed by numbers/metrics.
- Be honest and fair — don't inflate scores.
- Return only the JSON — no backticks, no "json" prefix, no surrounding text.`

export async function POST() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorised.' }, { status: 401 })
  }

  const { data: resume, error: dbError } = await supabase
    .from('resumes')
    .select('parsed_profile, ats_score')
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
  const skillsCount = (profile.skills?.length ?? 0) + (profile.technologies?.length ?? 0)

  // Compute skill distribution from real data
  const matchedPct = Math.min(100, Math.round((skillsCount / Math.max(skillsCount + 5, 1)) * 100))
  const skillDistribution = [
    { name: 'Matched', value: matchedPct, fill: 'var(--color-chart-1)' },
    { name: 'Missing', value: 100 - matchedPct, fill: 'var(--color-chart-3)' },
  ]

  const fallbackAnalysis = buildFallbackAnalysis(profile, resume.ats_score ?? null)

  const groqApiKey = process.env.GROQ_API_KEY
  if (!groqApiKey) {
    return NextResponse.json({
      resumeFound: true,
      ...fallbackAnalysis,
      skillDistribution,
    })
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
          { role: 'system', content: ATS_SYSTEM_PROMPT },
          { role: 'user', content: `Analyse this resume:\n\n${profileText}` },
        ],
      }),
    })

    if (!groqResponse.ok) {
      const errText = await groqResponse.text()
      console.error('[ats-analysis] Groq API error:', errText)
      return NextResponse.json({
        resumeFound: true,
        ...fallbackAnalysis,
        skillDistribution,
      })
    }

    const groqData = await groqResponse.json()
    const raw = (groqData.choices?.[0]?.message?.content ?? '').trim()
    const json = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()

    const parsed = JSON.parse(json)

    // Persist ATS score to the resumes table
    const latestResumeQuery = await supabase
      .from('resumes')
      .select('id')
      .eq('user_id', user.id)
      .eq('status', 'ready')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (latestResumeQuery.data?.id && typeof parsed.atsScore === 'number') {
      const { createServiceClient } = await import('@/lib/supabase/service')
      const serviceClient = createServiceClient()
      await serviceClient
        .from('resumes')
        .update({ ats_score: parsed.atsScore })
        .eq('id', latestResumeQuery.data.id)
    }

    return NextResponse.json({
      resumeFound: true,
      atsScore: parsed.atsScore ?? 0,
      breakdown: parsed.breakdown ?? [],
      scoreCards: parsed.scoreCards ?? [],
      feedback: parsed.feedback ?? '',
      skillDistribution,
    })
  } catch (err) {
    console.error('[ats-analysis] Error:', err)
    return NextResponse.json({ error: 'ATS analysis failed.' }, { status: 500 })
  }
}

// app/api/resume/section-analysis/route.ts
// POST { section: string }
// Analyzes a specific resume section and returns detailed AI feedback.

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { callGroqJSON } from '@/lib/groq'
import { serializeProfile } from '@/lib/serialize-profile'
import type { ParsedProfile } from '@/lib/resume'

const VALID_SECTIONS = ['summary', 'skills', 'experience', 'projects', 'education', 'certifications', 'achievements'] as const
type SectionName = typeof VALID_SECTIONS[number]

function extractSectionContent(profile: ParsedProfile, section: SectionName): string {
  switch (section) {
    case 'summary':
      return profile.summary || 'No summary provided.'
    case 'skills':
      return profile.skills?.length ? profile.skills.join(', ') : 'No skills listed.'
    case 'experience':
      if (!profile.experience?.length) return 'No experience listed.'
      return profile.experience.map(exp => {
        const parts = [`${exp.role} at ${exp.company}`]
        if (exp.period) parts.push(`Period: ${exp.period}`)
        if (exp.summary) parts.push(exp.summary)
        if (exp.bullets?.length) parts.push(exp.bullets.map(b => `• ${b}`).join('\n'))
        return parts.join('\n')
      }).join('\n\n')
    case 'projects':
      return profile.projects?.length ? profile.projects.join('; ') : 'No projects listed.'
    case 'education':
      if (!profile.education?.length) return 'No education listed.'
      return profile.education.map(e => `${e.degree}, ${e.school}${e.year ? ` (${e.year})` : ''}`).join('\n')
    case 'certifications':
      return profile.certifications?.length ? profile.certifications.join(', ') : 'No certifications listed.'
    case 'achievements':
      // Achievements are typically embedded in experience bullets
      const achievementBullets = profile.experience?.flatMap(exp => exp.bullets || []).filter(b => /\d/.test(b)) || []
      return achievementBullets.length ? achievementBullets.join('\n') : 'No quantified achievements found in experience bullets.'
    default:
      return 'Section not found.'
  }
}

const SYSTEM_PROMPT = `You are an expert resume reviewer. Analyze the specific resume section provided and give detailed feedback.

Return ONLY a valid JSON object matching this exact schema. No markdown, no explanation, no preamble.

{
  "section": "<section name>",
  "currentContent": "<the current content as provided>",
  "analysis": "2-4 sentence overall analysis of this section's effectiveness",
  "problems": ["array of specific problems found — be precise, not generic"],
  "suggestions": ["array of actionable improvement suggestions"],
  "improvedVersion": "A complete rewritten version of this section that addresses all problems and incorporates all suggestions. This should be ready to use."
}

Rules:
- Be specific to the actual content provided, not generic.
- Problems should be concrete issues, not vague observations.
- The improved version must preserve all factual information — never invent experience, skills, or companies.
- Return only the JSON — no backticks, no "json" prefix, no surrounding text.`

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorised.' }, { status: 401 })
  }

  let section: SectionName
  try {
    const body = await request.json()
    if (!body?.section || !VALID_SECTIONS.includes(body.section)) {
      return NextResponse.json({ error: `Invalid section. Must be one of: ${VALID_SECTIONS.join(', ')}` }, { status: 400 })
    }
    section = body.section
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 })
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

  const profile        = resume.parsed_profile as unknown as ParsedProfile
  const sectionContent = extractSectionContent(profile, section)
  const fullContext    = serializeProfile(profile)

  try {
    const result = await callGroqJSON(
      SYSTEM_PROMPT,
      `Full resume context:\n${fullContext}\n\nAnalyze this specific section — "${section}":\n\n${sectionContent}`,
      { maxTokens: 2048 }
    )
    return NextResponse.json({ resumeFound: true, ...result })
  } catch (err) {
    console.error('[section-analysis] Error:', err)
    return NextResponse.json({ error: 'Section analysis failed.' }, { status: 500 })
  }
}

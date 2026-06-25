// app/api/resume/project-analysis/route.ts
// POST — AI analysis of all projects listed in the resume.

import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { callGroqJSON } from '@/lib/groq'
import { serializeProfile } from '@/lib/serialize-profile'
import type { ParsedProfile } from '@/lib/resume'

const SYSTEM_PROMPT = `You are a senior technical interviewer and project evaluator. Analyze each project from the candidate's resume.

Return ONLY a valid JSON object matching this exact schema. No markdown, no explanation, no preamble.

{
  "projects": [
    {
      "title": "<project name as listed>",
      "quality": <integer 0-100>,
      "difficultyLevel": "Beginner" | "Intermediate" | "Advanced" | "Expert",
      "technicalFeedback": "2-3 sentence technical assessment of the project",
      "missingTechnologies": ["technologies that would strengthen this project"],
      "recruiterImpression": "1-2 sentence assessment of how a recruiter would perceive this project",
      "improvedDescription": "A better, more impactful 2-3 sentence project description for the resume",
      "betterBulletPoints": ["3-4 strong resume bullet points for this project using action verbs and metrics where possible"]
    }
  ]
}

Rules:
- Analyze EVERY project provided — do not skip any.
- quality score: 0-40 = needs work, 40-70 = decent, 70-90 = strong, 90-100 = exceptional.
- missingTechnologies: suggest complementary technologies that are realistic for the project type.
- NEVER invent features or results the candidate didn't mention. Bullet points should be plausible improvements of what's described.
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

  if (!profile.projects?.length) {
    return NextResponse.json({
      resumeFound: true,
      projects: [],
      message: 'No projects found in your resume to analyze.',
    })
  }

  try {
    const result = await callGroqJSON(
      SYSTEM_PROMPT,
      `Full resume context:\n${profileText}\n\nProjects to analyze:\n${profile.projects.map((p, i) => `${i + 1}. ${p}`).join('\n')}`,
      { maxTokens: 3000 }
    )
    return NextResponse.json({ resumeFound: true, ...result })
  } catch (err) {
    console.error('[project-analysis] Error:', err)
    return NextResponse.json({ error: 'Project analysis failed.' }, { status: 500 })
  }
}

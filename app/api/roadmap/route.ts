// app/api/roadmap/route.ts
// POST — generates a personalised career roadmap for the authenticated user.
//
// Request body (JSON):
//   { careerGoal?: string }   — optional free-text goal (e.g. "become a Staff Engineer")
//
// Response (JSON):
//   { roadmap: RoadmapStage[], resumeFound: boolean }
//
// Roadmap is derived from:
//   1. The user's latest "ready" resume (skills, experience, certifications, projects)
//   2. The optional careerGoal provided in the request body
//   3. llama-3.3-70b-versatile via Groq which synthesises the above into 6 structured stages

import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import type { ParsedProfile } from '@/lib/resume'

// ---------------------------------------------------------------------------
// Types (kept in sync with the roadmap page)
// ---------------------------------------------------------------------------

export interface RoadmapStage {
  stage: string
  items: string[]
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function serializeProfile(profile: ParsedProfile, atsScore: number | null): string {
  const lines: string[] = []

  if (profile.name)    lines.push(`Name: ${profile.name}`)
  if (profile.summary) lines.push(`Summary: ${profile.summary}`)

  if (profile.skills?.length)
    lines.push(`Current Skills: ${profile.skills.join(', ')}`)

  if (profile.experience?.length) {
    lines.push('Work Experience:')
    for (const exp of profile.experience) {
      const period = exp.period ? ` (${exp.period})` : ''
      lines.push(`  - ${exp.role} at ${exp.company}${period}`)
      if (exp.summary) lines.push(`    ${exp.summary}`)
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

  if (atsScore != null)
    lines.push(`Current ATS Score: ${atsScore}/100`)

  return lines.join('\n')
}

function buildPrompt(profileText: string, careerGoal: string | null): string {
  const goalLine = careerGoal?.trim()
    ? `The candidate's stated career goal is: "${careerGoal.trim()}"`
    : "Infer a realistic and ambitious target role from the candidate's profile."

  return `You are an expert career coach. Using the candidate's resume data below, generate a personalised 6-stage career roadmap.

${goalLine}

Resume data:
${profileText}

Return ONLY a valid JSON array — no markdown, no explanation, no code fences. Each element must match exactly:
{ "stage": "<stage name>", "items": ["<item>", ...] }

The six stages must be in this exact order and use these exact stage names:
1. "Current Skills"      — list the candidate's actual skills from their resume
2. "Missing Skills"      — skills they need for the target role that are absent from the resume
3. "Recommended Courses" — 3-4 specific online courses or learning resources to close the gaps
4. "Projects"            — 2-3 concrete portfolio projects that demonstrate the missing skills
5. "Certifications"      — 1-3 certifications that would strengthen their candidacy
6. "Target Job"          — 2-3 realistic job titles to aim for, based on the goal and profile

Be specific and tailored to this person's actual experience. Do not use generic placeholders.`
}

function getTopSkills(profile: ParsedProfile): string[] {
  const combined = [
    ...(profile.skills ?? []),
    ...(profile.technologies ?? []),
  ]
    .map((skill) => skill.trim())
    .filter(Boolean)

  return Array.from(new Set(combined)).slice(0, 6)
}

function inferTargetRoles(profile: ParsedProfile, careerGoal: string | null): string[] {
  const goal = careerGoal?.toLowerCase() ?? ''

  if (goal.includes('data')) {
    return ['Data Analyst', 'Data Engineer', 'Machine Learning Engineer']
  }

  if (goal.includes('frontend') || goal.includes('ui') || goal.includes('react')) {
    return ['Frontend Developer', 'Full-Stack Developer', 'Product Engineer']
  }

  if (goal.includes('backend') || goal.includes('api') || goal.includes('server')) {
    return ['Backend Developer', 'Platform Engineer', 'Software Engineer']
  }

  if (goal.includes('design') || goal.includes('product')) {
    return ['Product Designer', 'UX Engineer', 'Design Technologist']
  }

  const skillText = [
    ...(profile.skills ?? []),
    ...(profile.technologies ?? []),
  ].join(' ').toLowerCase()

  if (skillText.includes('python') || skillText.includes('ml') || skillText.includes('ai')) {
    return ['AI Engineer', 'Machine Learning Engineer', 'Data Scientist']
  }

  return ['Software Engineer', 'Full-Stack Developer', 'Product Engineer']
}

function buildFallbackRoadmap(profile: ParsedProfile, careerGoal: string | null): RoadmapStage[] {
  const currentSkills = getTopSkills(profile)
  const targetRoles = inferTargetRoles(profile, careerGoal)

  return [
    {
      stage: 'Current Skills',
      items: currentSkills.length > 0 ? currentSkills : ['Resume analysis in progress'],
    },
    {
      stage: 'Missing Skills',
      items: [
        'Strengthen system design and architecture fundamentals',
        'Add one modern cloud or deployment skill',
        'Practice interviewing and clear storytelling for your experience',
      ],
    },
    {
      stage: 'Recommended Courses',
      items: [
        'Roadmap.sh or a structured engineering path for your target stack',
        'A practical course on modern testing or cloud deployment',
        'A focused course on communication, leadership, or domain expertise',
      ],
    },
    {
      stage: 'Projects',
      items: [
        `Build a portfolio project that showcases ${currentSkills[0] ?? 'your strongest skill'}`,
        'Create a public repo with tests, documentation, and a deployment demo',
        'Solve a real-world problem and write about your decisions',
      ],
    },
    {
      stage: 'Certifications',
      items: ['AWS Cloud Practitioner', 'Google Project Management', 'Microsoft Azure Fundamentals'],
    },
    {
      stage: 'Target Job',
      items: targetRoles.slice(0, 3),
    },
  ]
}

// ---------------------------------------------------------------------------
// Fallback roadmap (shown when no resume is available)
// ---------------------------------------------------------------------------

const FALLBACK_ROADMAP: RoadmapStage[] = [
  { stage: 'Current Skills',      items: ['Upload your resume to see your current skills'] },
  { stage: 'Missing Skills',      items: ['Upload your resume to identify skill gaps'] },
  { stage: 'Recommended Courses', items: ['Upload your resume for personalised course recommendations'] },
  { stage: 'Projects',            items: ['Upload your resume to get project ideas tailored to your goals'] },
  { stage: 'Certifications',      items: ['Upload your resume to see relevant certifications'] },
  { stage: 'Target Job',          items: ['Upload your resume to discover your best-fit target roles'] },
]

// ---------------------------------------------------------------------------
// Route handler
// ---------------------------------------------------------------------------

export async function POST(request: Request) {
  // 1. Parse body
  let careerGoal: string | null = null
  try {
    const body = await request.json()
    careerGoal = typeof body?.careerGoal === 'string' ? body.careerGoal : null
  } catch {
    // Body is optional — a missing or empty body is fine
  }

  // 2. Auth
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorised. Please sign in.' }, { status: 401 })
  }

  // 3. Fetch latest ready resume
  const { data: resume, error: dbError } = await supabase
    .from('resumes')
    .select('parsed_profile, ats_score')
    .eq('user_id', user.id)
    .eq('status', 'ready')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (dbError) {
    console.error('[roadmap] DB error:', dbError)
    return NextResponse.json({ error: 'Failed to fetch resume data.' }, { status: 500 })
  }

  // 4. Graceful fallback when no ready resume exists
  if (!resume?.parsed_profile) {
    return NextResponse.json({ roadmap: FALLBACK_ROADMAP, resumeFound: false })
  }

  const profile     = resume.parsed_profile as unknown as ParsedProfile
  const profileText = serializeProfile(profile, resume.ats_score ?? null)
  const prompt      = buildPrompt(profileText, careerGoal)

  // 5. Validate GROQ_API_KEY; fall back locally when unavailable.
  const groqApiKey = process.env.GROQ_API_KEY
  if (!groqApiKey) {
    console.warn('[roadmap] GROQ_API_KEY is not set; using local roadmap fallback.')
    return NextResponse.json({ roadmap: buildFallbackRoadmap(profile, careerGoal), resumeFound: true })
  }

  // 6. Call Groq
  let raw: string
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
        messages: [{ role: 'user', content: prompt }],
      }),
    })

    if (!groqResponse.ok) {
      const errText = await groqResponse.text()
      console.error('[roadmap] Groq API error:', errText)
      return NextResponse.json({ roadmap: buildFallbackRoadmap(profile, careerGoal), resumeFound: true })
    }

    const groqData = await groqResponse.json()
    raw = groqData.choices?.[0]?.message?.content ?? ''
  } catch (err) {
    console.error('[roadmap] Groq fetch error:', err)
    return NextResponse.json({ roadmap: buildFallbackRoadmap(profile, careerGoal), resumeFound: true })
  }

  // 7. Parse and validate JSON
  let stages: RoadmapStage[]
  try {
    const cleaned = raw.replace(/^```(?:json)?|```$/gm, '').trim()
    stages = JSON.parse(cleaned)

    if (!Array.isArray(stages) || stages.length === 0) throw new Error('Not an array')

    stages = stages.map((s) => ({
      stage: String(s.stage ?? ''),
      items: Array.isArray(s.items) ? s.items.map(String) : [],
    }))
  } catch (err) {
    console.error('[roadmap] JSON parse error:', err, '\nRaw:', raw)
    return NextResponse.json({ roadmap: buildFallbackRoadmap(profile, careerGoal), resumeFound: true })
  }

  return NextResponse.json({ roadmap: stages, resumeFound: true })
}

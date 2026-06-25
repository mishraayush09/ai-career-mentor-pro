// app/api/projects/route.ts
// GET /api/projects
//
// Returns 6 project recommendations personalised to the authenticated user's
// resume skills. Skills are read from profiles.extracted_skills (denormalised
// from the most recent processed resume) plus technologies from
// resume_extractions.technologies for richer context.
//
// Response shape:
//   { projects: Project[], source: "personalized" | "fallback", skills: string[] }
//
// "fallback" is returned when the user has no processed resume yet.

import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export interface Project {
  name: string
  description: string
  stack: string[]
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced'
  recruiterValue: number
}

const PROJECTS_SYSTEM_PROMPT = `You are an expert career mentor who recommends portfolio projects to software / tech professionals.

Given a list of the candidate's skills and technologies, return exactly 6 project ideas that:
- Directly use their existing skills (no completely alien tech)
- Range across Beginner, Intermediate, and Advanced difficulty (at least 1 each)
- Are highly valued by recruiters and interviewers in 2025
- Have concrete, realistic scope (completable in 2–8 weeks solo)
- Cover a variety of domains (data, APIs, automation, UI, infra, ML, etc.) where appropriate

Respond ONLY with a valid JSON array — no markdown, no preamble, no explanation.

Each element must match this exact shape:
{
  "name": "Short descriptive project title",
  "description": "One to two sentence description of what is built and why it impresses recruiters.",
  "stack": ["Tech1", "Tech2", "Tech3"],
  "difficulty": "Beginner" | "Intermediate" | "Advanced",
  "recruiterValue": <integer 70-99>
}

Rules:
- stack: pick technologies they already know; add at most ONE new complementary tool per project
- recruiterValue: Advanced + real-world data or system design scope → 90+; Beginner → 70-80
- Vary the domains — don't return 6 web API projects for a backend dev
- Return the array only. No surrounding object, no \`\`\`json, no text.`

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorised.' }, { status: 401 })
  }

  // ── 1. Fetch skills from active resume ────────
  const { data: resume } = await supabase
    .from('resumes')
    .select('parsed_profile')
    .eq('user_id', user.id)
    .eq('status', 'ready')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  const parsedProfile = (resume as any)?.parsed_profile
  const baseSkills: string[] = parsedProfile?.skills ?? []

  // ── 2. No extra technologies table, just use the parsed skills ──────────
  let technologies: string[] = []

  // Merge and deduplicate (case-insensitive)
  const seen = new Set<string>()
  const allSkills: string[] = []
  for (const s of [...baseSkills, ...technologies]) {
    const key = s.toLowerCase()
    if (!seen.has(key)) {
      seen.add(key)
      allSkills.push(s)
    }
  }

  // ── 3. No resume yet — tell the client to fall back to role-filter UI ─────
  if (allSkills.length === 0) {
    return NextResponse.json({
      source: 'fallback' as const,
      projects: [],
      skills: [],
    })
  }

  // ── 4. Validate GROQ_API_KEY ──────────────────────────────────────────────
  const groqApiKey = process.env.GROQ_API_KEY
  if (!groqApiKey) {
    console.error('[projects] GROQ_API_KEY is not set.')
    return NextResponse.json(
      { error: 'AI service is not configured. Please contact support.' },
      { status: 503 }
    )
  }

  // ── 5. Call Groq to generate personalised recommendations ─────────────────
  const userPrompt = `My skills and technologies: ${allSkills.slice(0, 60).join(', ')}.

Generate 6 portfolio project recommendations for me.`

  const groqResponse = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${groqApiKey}`,
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      max_tokens: 1500,
      messages: [
        { role: 'system', content: PROJECTS_SYSTEM_PROMPT },
        { role: 'user',   content: userPrompt },
      ],
    }),
  })

  if (!groqResponse.ok) {
    const err = await groqResponse.text()
    console.error('[projects] Groq API error:', err)
    return NextResponse.json(
      { error: 'Failed to generate recommendations. Please try again.' },
      { status: 502 }
    )
  }

  const groqData = await groqResponse.json()
  const rawText: string = groqData.choices?.[0]?.message?.content ?? ''

  // ── 6. Strip any accidental markdown fences and parse JSON ────────────────
  const json = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim()

  let projects: Project[]
  try {
    const parsed = JSON.parse(json)
    if (!Array.isArray(parsed)) throw new Error('Not an array')
    projects = parsed.slice(0, 6).map((p: Record<string, unknown>) => ({
      name:           String(p.name ?? 'Untitled Project'),
      description:    String(p.description ?? ''),
      stack:          Array.isArray(p.stack) ? p.stack.map(String) : [],
      difficulty:     ['Beginner', 'Intermediate', 'Advanced'].includes(p.difficulty as string)
                        ? (p.difficulty as Project['difficulty'])
                        : 'Intermediate',
      recruiterValue: typeof p.recruiterValue === 'number'
                        ? Math.min(99, Math.max(70, Math.round(p.recruiterValue)))
                        : 80,
    }))
  } catch (err) {
    console.error('[projects] JSON parse error:', err, '\nRaw:', rawText.slice(0, 300))
    return NextResponse.json(
      { error: 'AI returned malformed data. Please try again.' },
      { status: 502 }
    )
  }

  return NextResponse.json({
    source: 'personalized' as const,
    projects,
    skills: allSkills.slice(0, 60),
  })
}

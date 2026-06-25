// app/api/resume/[id]/extraction/route.ts
//
// GET  /api/resume/:id/extraction
//   Returns the resume_extractions row for this resume.
//   If no extraction exists yet (resume still 'pending'), returns 404.
//
// POST /api/resume/:id/extraction
//   Reads parsed_profile from resumes, runs buildExtractionRecord(),
//   upserts into resume_extractions (including enrichment JSONB),
//   and syncs profiles via DB trigger.
//   Safe to call multiple times — fully idempotent via ON CONFLICT DO UPDATE.

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { buildExtractionRecord } from '@/lib/extraction'
import type { ParsedProfile } from '@/lib/resume-processor'

// ---------------------------------------------------------------------------
// GET — fetch persisted extraction
// ---------------------------------------------------------------------------

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: resumeId } = await params

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorised.' }, { status: 401 })

  const { data: extraction, error } = await supabase
    .from('resume_extractions')
    .select('*')
    .eq('resume_id', resumeId)
    .eq('user_id', user.id)
    .single()

  if (error || !extraction) {
    return NextResponse.json(
      { error: 'Extraction not found. The resume may still be processing.' },
      { status: 404 }
    )
  }

  return NextResponse.json({ extraction })
}

// ---------------------------------------------------------------------------
// POST — create or refresh extraction from parsed_profile
// ---------------------------------------------------------------------------

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: resumeId } = await params

  // ── Auth ──────────────────────────────────────────────────────────────────
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorised.' }, { status: 401 })

  // ── Load resume row (ownership enforced by RLS) ───────────────────────────
  const { data, error: resumeErr } = await supabase
    .from('resumes')
    .select('id, user_id, status, parsed_profile')
    .eq('id', resumeId)
    .eq('user_id', user.id)
    .single()

  const resume = data as any

  if (resumeErr || !resume) {
    return NextResponse.json({ error: 'Resume not found or access denied.' }, { status: 404 })
  }

  if (resume.status !== 'ready') {
    return NextResponse.json(
      { error: `Resume is not ready for extraction (status: ${resume.status}).` },
      { status: 409 }
    )
  }

  if (!resume.parsed_profile) {
    return NextResponse.json(
      { error: 'Resume has no parsed profile. Re-process the resume first.' },
      { status: 409 }
    )
  }

  // ── Build normalized + enriched extraction ────────────────────────────────
  const profile    = resume.parsed_profile as ParsedProfile
  const extraction = buildExtractionRecord(profile)

  // ── Upsert into resume_extractions ───────────────────────────────────────
  // Cast to any — resume_extractions is a migration-added table not yet
  // reflected in the auto-generated Database type, so the supabase-js
  // generic narrows it to never[]. The explicit type definition in
  // database.types.ts is correct; the cast is only needed until a fresh
  // `supabase gen types` run picks it up.
  const serviceClient = createServiceClient() as any

  const { data: upserted, error: upsertErr } = await serviceClient
    .from('resume_extractions')
    .upsert(
      {
        resume_id:               resumeId,
        user_id:                 user.id,
        skills:                  extraction.skills,
        technologies:            extraction.technologies,
        education:               extraction.education,
        experience:              extraction.experience,
        certifications:          extraction.certifications,
        projects:                extraction.projects,
        experience_level:        extraction.experience_level,
        total_years_experience:  extraction.total_years_experience,
        enrichment:              extraction.enrichment,
        extraction_model:        'llama-3.3-70b-versatile',
        extracted_at:            new Date().toISOString(),
      },
      {
        onConflict:       'resume_id',
        ignoreDuplicates: false,
      }
    )
    .select()
    .single()

  if (upsertErr || !upserted) {
    console.error('[extraction] Upsert error:', upsertErr)
    return NextResponse.json(
      { error: `Failed to persist extraction: ${upsertErr?.message ?? 'unknown'}` },
      { status: 500 }
    )
  }

  // DB trigger handle_resume_extraction_synced() fires automatically and
  // syncs profiles.extracted_skills / extracted_technologies /
  // extracted_certifications / extracted_projects / experience_level /
  // total_years_experience / active_resume_id.

  return NextResponse.json({ extraction: upserted }, { status: 201 })
}

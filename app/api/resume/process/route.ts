// app/api/resume/process/route.ts
// POST { resume_id: string, force?: boolean }
//
// Pipeline:
//   1.  Auth + ownership check
//   2.  Mark status = 'parsing'
//   3.  Download file from Supabase Storage
//   4.  Extract text + clean  → write raw_text, page_count to resumes
//   5.  Mark status = 'embedding'
//   6.  AI parse (skills, education, experience, …) → write parsed_profile
//   7.  Upsert resume_extractions  (skills, education, experience, technologies,
//       certifications, projects, enrichment)
//       → DB trigger syncs profiles.extracted_* columns automatically
//   8.  Delete + re-insert resume_chunks
//   9.  Mark status = 'ready'
//
// Steps 4 and 6 are independent: if AI parsing fails the raw text is still
// persisted and the resume is marked 'ready' with a null parsed_profile so
// the upload is never lost.
console.log("API STARTED")

import { NextRequest, NextResponse } from 'next/server'
import { createClient as createAnonClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { extractAndClean, parseWithAI, chunkText } from '@/lib/resume-processor'
import { buildExtractionRecord } from '@/lib/extraction'

export async function POST(request: NextRequest) {
  // ── 1. Auth ───────────────────────────────────────────────────────────────
  const supabaseUser = await createAnonClient()
  const { data: { user } } = await supabaseUser.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorised.' }, { status: 401 })
  }

  // ── 2. Parse body ─────────────────────────────────────────────────────────
  let resumeId: string
  let forceReprocess = false
  try {
    const body     = await request.json()
    resumeId       = body?.resume_id
    forceReprocess = body?.force === true
    if (!resumeId || typeof resumeId !== 'string') throw new Error()
  } catch {
    return NextResponse.json(
      { error: 'Request body must be JSON with a "resume_id" string.' },
      { status: 400 }
    )
  }

  // ── 3. Load resume row (ownership enforced by RLS) ────────────────────────
  const { data: resume, error: fetchErr } = await supabaseUser
    .from('resumes')
    .select('id, user_id, storage_path, storage_bucket, original_filename, mime_type, status')
    .eq('id', resumeId)
    .eq('user_id', user.id)
    .single()

  if (fetchErr || !resume) {
    return NextResponse.json({ error: 'Resume not found or access denied.' }, { status: 404 })
  }

  if (resume.status === 'ready' && !forceReprocess) {
    return NextResponse.json(
      { message: 'Resume already processed.', resume_id: resumeId },
      { status: 200 }
    )
  }

  // All DB writes use the service client (bypasses RLS)
  const supabase = createServiceClient()

  // ── 4. Mark as 'parsing' ──────────────────────────────────────────────────
  await supabase
    .from('resumes')
    .update({ status: 'parsing', error_message: null })
    .eq('id', resumeId)

  // ── 5. Download from Storage ──────────────────────────────────────────────
  const { data: fileData, error: downloadErr } = await supabase.storage
    .from(resume.storage_bucket ?? 'resumes')
    .download(resume.storage_path)

  if (downloadErr || !fileData) {
    await supabase
      .from('resumes')
      .update({
        status:        'failed',
        error_message: `Storage download failed: ${downloadErr?.message ?? 'unknown'}`,
      })
      .eq('id', resumeId)
    return NextResponse.json(
      { error: `Failed to download file: ${downloadErr?.message}` },
      { status: 500 }
    )
  }

  const buffer = Buffer.from(await fileData.arrayBuffer())

  // ── 6. Extract text + clean ───────────────────────────────────────────────
  // This step is independent of AI — persist the result immediately so the
  // raw text is never lost even if AI parsing fails later.
  let rawText:   string
  let pageCount: number

  try {
    const extracted = await extractAndClean(buffer, resume.mime_type, resume.original_filename)
    rawText   = extracted.raw_text
    pageCount = extracted.page_count
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Text extraction failed'
    console.error('[resume/process] Extraction error:', message)
    await supabase
      .from('resumes')
      .update({ status: 'failed', error_message: message })
      .eq('id', resumeId)
    return NextResponse.json({ error: message }, { status: 422 })
  }

  // Persist raw text and page count immediately — before AI step
  await supabase
    .from('resumes')
    .update({
      status:     'embedding',
      raw_text:   rawText,
      page_count: pageCount,
    })
    .eq('id', resumeId)

  // ── 7. AI parse → structured profile ─────────────────────────────────────
  // Attempt AI extraction of skills, education, experience, etc.
  // If this fails (e.g. quota exceeded), we still mark the resume 'ready'
  // with a null parsed_profile — the text is already stored above.
  let parsedProfile = null
  let aiError:       string | null = null

  try {
    parsedProfile = await parseWithAI(rawText)

    // Persist parsed profile
    await supabase
      .from('resumes')
      .update({
        parsed_profile: parsedProfile,
        parsed_at:      new Date().toISOString(),
      })
      .eq('id', resumeId)
  } catch (err: unknown) {
    aiError = err instanceof Error ? err.message : 'AI parsing failed'
    console.error('[resume/process] AI parse error (non-fatal):', aiError)
    // Non-fatal: continue — raw text is already saved, resume will be 'ready'
  }

  // ── 8. Upsert resume_extractions (skills, education, experience) ──────────
  // Only runs when we have a parsed profile.
  let extractionResult = null

  if (parsedProfile) {
    const extraction = buildExtractionRecord(parsedProfile)

    const { data: upserted, error: extractionErr } = await supabase
      .from('resume_extractions')
      .upsert(
        {
          resume_id:               resumeId,
          user_id:                 resume.user_id,
          // ── Skills ───────────────────────────────────────────────────────
          skills:                  extraction.skills,
          // ── Education ────────────────────────────────────────────────────
          education:               extraction.education,
          // ── Experience ───────────────────────────────────────────────────
          experience:              extraction.experience,
          // ── Supporting fields ─────────────────────────────────────────────
          technologies:            extraction.technologies,
          certifications:          extraction.certifications,
          projects:                extraction.projects,
          experience_level:        extraction.experience_level,
          total_years_experience:  extraction.total_years_experience,
          enrichment:              extraction.enrichment,
          extraction_model:        'llama-3.3-70b-versatile',
          extracted_at:            new Date().toISOString(),
        },
        { onConflict: 'resume_id', ignoreDuplicates: false }
      )
      .select()
      .single()

    if (extractionErr) {
      // Non-fatal: log but don't fail the request
      console.error('[resume/process] Extraction upsert error:', extractionErr)
    } else {
      extractionResult = upserted
      // Note: the DB trigger handle_resume_extraction_synced() fires here
      // automatically and syncs profiles.extracted_skills / extracted_technologies /
      // extracted_certifications / extracted_projects / experience_level /
      // total_years_experience / active_resume_id.
    }
  }

  // ── 9. Insert resume_chunks (for RAG) ─────────────────────────────────────
  // Chunk the raw text regardless of whether AI parsing succeeded.
  await supabase.from('resume_chunks').delete().eq('resume_id', resumeId)

  const chunks = chunkText(rawText, resume.original_filename)

  const BATCH_SIZE = 50
  for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
    const batch = chunks.slice(i, i + BATCH_SIZE).map((chunk) => ({
      resume_id:     resumeId,
      user_id:       resume.user_id,
      chunk_index:   chunk.chunk_index,
      content:       chunk.content,
      token_count:   chunk.token_count,
      section_label: chunk.section_label,
      metadata:      chunk.metadata,
    }))
    const { error: chunkErr } = await supabase.from('resume_chunks').insert(batch)
    if (chunkErr) {
      console.error('[resume/process] Chunk insert error (batch', i, '):', chunkErr)
    }
  }

  // ── 10. Mark as 'ready' ───────────────────────────────────────────────────
  await supabase
    .from('resumes')
    .update({
      status:        'ready',
      // Capture AI error as a non-blocking warning (not a failure)
      error_message: aiError
        ? `Text extracted successfully. AI profile extraction failed: ${aiError}`
        : null,
    })
    .eq('id', resumeId)

  return NextResponse.json({
    resume_id:        resumeId,
    status:           'ready',
    page_count:       pageCount,
    chunk_count:      chunks.length,
    ai_parse_success: parsedProfile !== null,
    ...(parsedProfile
      ? {
          skills_count:     extractionResult ? (extractionResult as { skills?: string[] }).skills?.length ?? 0 : 0,
          education_count:  extractionResult ? (extractionResult as { education?: unknown[] }).education?.length ?? 0 : 0,
          experience_count: extractionResult ? (extractionResult as { experience?: unknown[] }).experience?.length ?? 0 : 0,
        }
      : { ai_error: aiError }),
  })
}

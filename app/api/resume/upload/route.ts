// app/api/resume/upload/route.ts
// POST multipart/form-data { file: File }
//
// Full pipeline per request:
//   1. Authenticate
//   2. Validate file (type + size) server-side
//   3. Upload bytes to Supabase Storage
//   4. Insert resumes row (status = 'pending')
//   5. Fire-and-forget: call /api/resume/process to run the full pipeline
//   6. Return the new resume row immediately (status will be 'parsing'
//      or 'ready' by the time the client polls /api/resume/list)
//
// Processing is kicked off asynchronously using a non-awaited fetch so the
// upload response returns immediately (fast UX) while parsing runs in the
// background. The resume page polls /api/resume/list until status = 'ready'.

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import {
  ACCEPTED_MIME_TYPES,
  MAX_FILE_SIZE_BYTES,
  normaliseMimeType,
  formatFileSize,
} from '@/lib/resume'
import { randomUUID } from 'crypto'

const BUCKET = 'resumes'

export async function POST(request: NextRequest) {
  // ── 1. Authenticate ───────────────────────────────────────────────────────
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorised. Please sign in.' }, { status: 401 })
  }

  // ── 2. Parse multipart body ───────────────────────────────────────────────
  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    return NextResponse.json(
      { error: 'Invalid request body. Expected multipart/form-data.' },
      { status: 400 }
    )
  }

  const file = formData.get('file')
  if (!file || !(file instanceof File)) {
    return NextResponse.json(
      { error: 'No file provided. Send the file as the "file" form field.' },
      { status: 400 }
    )
  }

  // ── 3. Server-side validation ─────────────────────────────────────────────
  const mimeType = normaliseMimeType(file)

  if (!Object.keys(ACCEPTED_MIME_TYPES).includes(mimeType)) {
    return NextResponse.json(
      { error: `Unsupported file type "${mimeType}". Accepted: PDF, DOCX, TXT.` },
      { status: 422 }
    )
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return NextResponse.json(
      { error: `File too large (${formatFileSize(file.size)}). Maximum is ${formatFileSize(MAX_FILE_SIZE_BYTES)}.` },
      { status: 422 }
    )
  }

  if (file.size === 0) {
    return NextResponse.json({ error: 'The uploaded file is empty.' }, { status: 422 })
  }

  // ── 4. Build storage path ─────────────────────────────────────────────────
  const ext         = file.name.split('.').pop()?.toLowerCase() ?? 'pdf'
  const fileUuid    = randomUUID()
  const storagePath = `${user.id}/${fileUuid}.${ext}`

  // ── 5. Upload to Supabase Storage ─────────────────────────────────────────
  const fileBuffer = await file.arrayBuffer()

  const { error: storageError } = await supabase.storage
    .from(BUCKET)
    .upload(storagePath, fileBuffer, {
      contentType:  mimeType,
      cacheControl: '3600',
      upsert:       false,
    })

  if (storageError) {
    console.error('[resume/upload] Storage error:', storageError)
    return NextResponse.json(
      { error: `Storage upload failed: ${storageError.message}` },
      { status: 500 }
    )
  }

  // ── 6. Insert metadata row ────────────────────────────────────────────────
  const { data: resumeRow, error: dbError } = await supabase
    .from('resumes')
    .insert({
      user_id:           user.id,
      storage_path:      storagePath,
      storage_bucket:    BUCKET,
      original_filename: file.name,
      file_size_bytes:   file.size,
      mime_type:         mimeType,
      status:            'pending',
    })
    .select()
    .single()

  if (dbError || !resumeRow) {
    console.error('[resume/upload] DB insert error:', dbError)
    await supabase.storage.from(BUCKET).remove([storagePath])
    return NextResponse.json(
      { error: `Failed to save resume metadata: ${dbError?.message ?? 'unknown'}` },
      { status: 500 }
    )
  }

  // ── 7. Fire-and-forget processing ────────────────────────────────────────
  // We do NOT await this. The upload response is returned immediately and
  // the resume page polls for status changes.
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'

  // Forward the user's session cookies so /api/resume/process can authenticate
  const cookieHeader = request.headers.get('cookie') ?? ''

  fetch(`${appUrl}/api/resume/process`, {
    method:  'POST',
    headers: {
      'Content-Type': 'application/json',
      'Cookie':        cookieHeader,
    },
    body: JSON.stringify({ resume_id: resumeRow.id }),
  }).catch((err) => {
    // Non-fatal: the user can manually trigger a reprocess later.
    console.error('[resume/upload] Failed to kick off processing:', err)
  })

  // ── 8. Return immediately ─────────────────────────────────────────────────
  return NextResponse.json({ resume: resumeRow }, { status: 201 })
}

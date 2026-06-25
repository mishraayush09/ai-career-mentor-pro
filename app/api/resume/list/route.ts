// app/api/resume/list/route.ts
// GET — returns all resumes for the authenticated user, newest first.
// Used by the resume page on load to check for previously uploaded files.

import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json(
      { error: 'Unauthorised. Please sign in.' },
      { status: 401 }
    )
  }

  const { data: resumes, error } = await supabase
    .from('resumes')
    .select(
      `id,
       user_id,
       storage_path,
       original_filename,
       file_size_bytes,
       mime_type,
       status,
       error_message,
       parsed_profile,
       ats_score,
       created_at,
       updated_at`
    )
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(20)   // reasonable cap; full history not needed in the UI yet

  if (error) {
    console.error('[resume/list] DB error:', error)
    return NextResponse.json(
      { error: `Failed to fetch resumes: ${error.message}` },
      { status: 500 }
    )
  }

  return NextResponse.json({ resumes: resumes ?? [] })
}

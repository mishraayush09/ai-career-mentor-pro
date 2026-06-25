// lib/supabase/service.ts
// Server-only. Creates a Supabase client using the SERVICE_ROLE key.
// This bypasses RLS and is only safe to use in API routes running server-side.
// NEVER import this in client components or expose the key to the browser.

import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/database.types'

export function createServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !key) {
    throw new Error(
      'Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables.'
    )
  }

  return createClient<Database>(url, key, {
    auth: {
      // Service role clients should never persist sessions or auto-refresh tokens.
      autoRefreshToken:  false,
      persistSession:    false,
      detectSessionInUrl: false,
    },
  }) as any
}

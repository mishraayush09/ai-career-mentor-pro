import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)

  const code  = searchParams.get('code')
  const next  = searchParams.get('next') ?? '/dashboard'
  const error = searchParams.get('error')
  const errorDescription = searchParams.get('error_description')

  // Surface auth errors (e.g. expired email confirmation link)
  if (error) {
    const loginUrl = new URL('/login', origin)
    loginUrl.searchParams.set('error', errorDescription ?? error)
    return NextResponse.redirect(loginUrl)
  }

  if (code) {
    const supabase = await createClient()
    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code)

    if (exchangeError) {
      const loginUrl = new URL('/login', origin)
      loginUrl.searchParams.set('error', exchangeError.message)
      return NextResponse.redirect(loginUrl)
    }

    // Ensure `next` is a relative path to prevent open-redirect attacks
    const safeNext = next.startsWith('/') ? next : '/dashboard'
    return NextResponse.redirect(new URL(safeNext, origin))
  }

  // No code — something unexpected happened
  const loginUrl = new URL('/login', origin)
  loginUrl.searchParams.set('error', 'Authentication failed. Please try again.')
  return NextResponse.redirect(loginUrl)
}

'use client'

import { useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { AlertCircle, Loader2, MailCheck } from 'lucide-react'

export default function ForgotPasswordPage() {
  const [email, setEmail]   = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError]   = useState<string | null>(null)
  const [sent, setSent]     = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    const supabase = createClient()
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(
      email.trim(),
      {
        // After the user clicks the link in the email, Supabase redirects to
        // /auth/callback?code=... which exchanges the code and lands the user
        // on /reset-password with an active session so they can set a new pw.
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      }
    )

    // Always show the "check your inbox" state even if the email doesn't exist.
    // This prevents user enumeration (confirming which emails are registered).
    if (resetError && !resetError.message.includes('rate limit')) {
      // Only surface rate-limit errors; swallow "user not found" silently.
      if (resetError.message.toLowerCase().includes('rate')) {
        setError('Too many requests. Please wait a few minutes before trying again.')
        setLoading(false)
        return
      }
    }

    setSent(true)
    setLoading(false)
  }

  // ── Post-submit: check inbox state ───────────────────────────────────────
  if (sent) {
    return (
      <Card className="w-full max-w-sm text-center">
        <CardContent className="flex flex-col items-center gap-4 pt-6">
          <span className="flex size-14 items-center justify-center rounded-full bg-primary/10">
            <MailCheck className="size-7 text-primary" />
          </span>
          <div>
            <p className="font-medium text-foreground">Check your inbox</p>
            <p className="mt-1 text-sm text-muted-foreground">
              If <span className="font-medium text-foreground">{email}</span> is
              registered, you&apos;ll receive a password reset link shortly.
            </p>
          </div>
          <Link
            href="/login"
            className="text-sm text-primary underline-offset-4 hover:underline"
          >
            Back to sign in
          </Link>
        </CardContent>
      </Card>
    )
  }

  // ── Forgot password form ──────────────────────────────────────────────────
  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Forgot your password?</CardTitle>
        <CardDescription>
          Enter your email and we&apos;ll send you a reset link.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
            />
          </div>

          <Button
            type="submit"
            size="lg"
            className="mt-1 w-full"
            disabled={loading || !email}
          >
            {loading ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Sending link…
              </>
            ) : (
              'Send reset link'
            )}
          </Button>
        </form>

        <p className="mt-5 text-center text-sm text-muted-foreground">
          Remember your password?{' '}
          <Link href="/login" className="text-primary underline-offset-4 hover:underline">
            Sign in
          </Link>
        </p>
      </CardContent>
    </Card>
  )
}

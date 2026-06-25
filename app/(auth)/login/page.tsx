import { Suspense } from 'react'
import LoginPageClient from './LoginPageClient'

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="w-full max-w-sm rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">Loading…</div>}>
      <LoginPageClient />
    </Suspense>
  )
}

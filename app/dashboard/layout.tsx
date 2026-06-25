import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { DashboardShell } from '@/components/dashboard-shell'
import { ResumeProfileProvider } from '@/lib/resume-context'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()

  // getUser() re-validates the session with the Supabase Auth server.
  // Middleware already protects this route, but we validate again here
  // as defence-in-depth and to fetch the user object for the shell.
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // Fetch the extended profile row (name, plan, avatar) created by the
  // handle_new_user() DB trigger when the auth.users row was inserted.
  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, current_title, plan, avatar_url')
    .eq('id', user.id)
    .single()

  // Derive display values — fall back gracefully if profile row is missing
  const fullName   = profile?.full_name ?? user.user_metadata?.full_name ?? user.email ?? 'User'
  const plan       = profile?.plan ?? 'free'
  const avatarUrl  = profile?.avatar_url ?? user.user_metadata?.avatar_url ?? null

  // Initials: up to 2 chars from the user's name
  const initials = fullName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n: string) => n[0].toUpperCase())
    .join('')

  return (
    <DashboardShell
      user={{ fullName, plan, avatarUrl, initials, email: user.email ?? '' }}
    >
      <ResumeProfileProvider>
        {children}
      </ResumeProfileProvider>
    </DashboardShell>
  )
}

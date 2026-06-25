'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { Brain, LogOut, Loader2 } from 'lucide-react'
import {
  LayoutDashboard,
  FileSearch,
  ScanLine,
  GitCompareArrows,
  Mic,
  MessageSquare,
  Target,
  FolderKanban,
  Map,
  UserSearch,
  Settings,
  type LucideIcon,
} from 'lucide-react'
import type { DashboardUser } from '@/components/dashboard-shell'

type NavItem = { label: string; href: string; icon: LucideIcon }

const nav: NavItem[] = [
  { label: 'Dashboard',        href: '/dashboard',           icon: LayoutDashboard },
  { label: 'Resume Analysis',  href: '/dashboard/resume',    icon: FileSearch },
  { label: 'ATS Scanner',      href: '/dashboard/ats',       icon: ScanLine },
  { label: 'Job Match',        href: '/dashboard/job-match', icon: GitCompareArrows },
  { label: 'Mock Interview',   href: '/dashboard/interview', icon: Mic },
  { label: 'Career Chatbot',   href: '/dashboard/chatbot',   icon: MessageSquare },
  { label: 'Skill Gap Analysis', href: '/dashboard/skill-gap', icon: Target },
  { label: 'Projects',         href: '/dashboard/projects',  icon: FolderKanban },
  { label: 'Career Roadmap',   href: '/dashboard/roadmap',   icon: Map },
  { label: 'Recruiter Insights', href: '/dashboard/recruiter', icon: UserSearch },
  { label: 'Settings',         href: '/dashboard/settings',  icon: Settings },
]

interface DashboardSidebarProps {
  user: DashboardUser
  onNavigate?: () => void
  onSignOut: () => void
  signingOut?: boolean
}

export function DashboardSidebar({
  user,
  onNavigate,
  onSignOut,
  signingOut = false,
}: DashboardSidebarProps) {
  const pathname = usePathname()

  return (
    <div className="flex h-full flex-col border-r border-border bg-sidebar">
      {/* Logo */}
      <div className="flex h-16 items-center gap-2 border-b border-border px-5">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Brain className="size-4.5" />
          </span>
          <span className="text-sm font-semibold tracking-tight text-sidebar-foreground">
            Career Mentor <span className="text-primary">Pro</span>
          </span>
        </Link>
      </div>

      {/* Nav links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        <ul className="flex flex-col gap-1">
          {nav.map((item) => {
            const active =
              item.href === '/dashboard'
                ? pathname === '/dashboard'
                : pathname.startsWith(item.href)
            const Icon = item.icon
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  className={cn(
                    'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    active
                      ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                      : 'text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground',
                  )}
                >
                  <Icon className={cn('size-4.5', active && 'text-primary')} />
                  {item.label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      {/* User row + sign out */}
      <div className="border-t border-border p-3">
        <div className="flex items-center gap-3 rounded-lg px-2 py-2">
          {/* Avatar */}
          {user.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={user.avatarUrl}
              alt={user.fullName}
              className="size-9 rounded-full object-cover"
            />
          ) : (
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-foreground">
              {user.initials}
            </span>
          )}

          {/* Name + plan */}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-sidebar-foreground">
              {user.fullName}
            </p>
            <p className="truncate text-xs capitalize text-muted-foreground">
              {user.plan} plan
            </p>
          </div>

          {/* Sign out icon button */}
          <button
            onClick={onSignOut}
            disabled={signingOut}
            aria-label="Sign out"
            className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-foreground disabled:pointer-events-none disabled:opacity-50"
          >
            {signingOut ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <LogOut className="size-4" />
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

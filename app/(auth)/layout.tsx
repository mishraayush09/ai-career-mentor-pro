import Link from 'next/link'
import { Brain } from 'lucide-react'

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12">
      {/* Logo */}
      <Link href="/" className="mb-8 flex items-center gap-2">
        <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <Brain className="size-5" />
        </span>
        <span className="text-base font-semibold tracking-tight text-foreground">
          AI Career Mentor <span className="text-primary">Pro</span>
        </span>
      </Link>

      {/* Page content */}
      {children}
    </div>
  )
}

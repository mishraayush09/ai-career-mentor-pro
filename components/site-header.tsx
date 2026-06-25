'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Brain, Menu } from 'lucide-react'

export function SiteHeader() {
  const [open, setOpen] = useState(false)

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/60 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Brain className="size-5" />
          </span>
          <span className="text-base font-semibold tracking-tight text-foreground">
            AI Career Mentor <span className="text-primary">Pro</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-8 md:flex">
          <a
            href="#features"
            className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            Features
          </a>
          <a
            href="#platform"
            className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            Platform
          </a>
          <a
            href="#about"
            className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            About
          </a>
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <Button variant="ghost" size="lg" render={<Link href="/login" />}>
            Sign in
          </Button>
          <Button size="lg" render={<Link href="/signup" />}>
            Get started
          </Button>
        </div>

        <Button
          variant="ghost"
          size="icon"
          className="md:hidden"
          onClick={() => setOpen(!open)}
          aria-label="Toggle menu"
        >
          <Menu className="size-5" />
        </Button>
      </div>

      {open && (
        <div className="border-t border-border/60 bg-background px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3">
            <a href="#features" className="text-sm font-medium text-muted-foreground">
              Features
            </a>
            <a href="#platform" className="text-sm font-medium text-muted-foreground">
              Platform
            </a>
            <a href="#about" className="text-sm font-medium text-muted-foreground">
              About
            </a>
            <Button render={<Link href="/signup" />}>Get started</Button>
            <Button variant="outline" render={<Link href="/login" />}>
              Sign in
            </Button>
          </div>
        </div>
      )}
    </header>
  )
}

import Link from "next/link"
import { Brain } from "lucide-react"

const cols = [
  { title: "Product", links: ["Resume Analysis", "ATS Scanner", "Mock Interview", "Career Roadmap"] },
  { title: "Company", links: ["About", "Features", "Contact", "Careers"] },
  { title: "Legal", links: ["Privacy Policy", "Terms of Service", "Security", "Cookies"] },
]

export function SiteFooter() {
  return (
    <footer id="about" className="border-t border-border bg-card">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-4">
        <div className="lg:col-span-1">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Brain className="size-5" />
            </span>
            <span className="text-base font-semibold tracking-tight text-foreground">
              AI Career Mentor <span className="text-primary">Pro</span>
            </span>
          </Link>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted-foreground">
            Empowering careers through AI-driven intelligence.
          </p>
        </div>

        {cols.map((c) => (
          <div key={c.title}>
            <h4 className="text-sm font-semibold text-foreground">{c.title}</h4>
            <ul className="mt-4 space-y-2.5">
              {c.links.map((l) => (
                <li key={l}>
                  <a href="#" className="text-sm text-muted-foreground transition-colors hover:text-foreground">
                    {l}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-border">
        <div className="mx-auto max-w-7xl px-4 py-6 text-center text-xs text-muted-foreground sm:px-6">
          © {new Date().getFullYear()} All rights reserved.
        </div>
      </div>
    </footer>
  )
}

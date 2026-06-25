"use client"

import { motion } from "framer-motion"
import { Card } from "@/components/ui/card"
import { features } from "@/lib/data"
import {
  FileText,
  ScanLine,
  Target,
  GitCompareArrows,
  Mic,
  MessageSquare,
  UserSearch,
  Map,
  PenLine,
  Mail,
  type LucideIcon,
} from "lucide-react"

const icons: Record<string, LucideIcon> = {
  FileText,
  ScanLine,
  Target,
  GitCompareArrows,
  Mic,
  MessageSquare,
  UserSearch,
  Map,
  PenLine,
  Mail,
}

export function Features() {
  return (
    <section id="features" className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-sm font-semibold uppercase tracking-wide text-primary">Everything you need</p>
        <h2 className="mt-3 text-balance text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Ten AI-powered tools for your entire career journey
        </h2>
        <p className="mt-4 text-pretty text-muted-foreground">
          From parsing your resume to acing the interview — every step is covered by purpose-built intelligence.
        </p>
      </div>

      <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {features.map((f, i) => {
          const Icon = icons[f.icon]
          return (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.4, delay: (i % 3) * 0.08 }}
            >
              <Card className="group h-full gap-0 p-6 transition-all hover:-translate-y-1 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5">
                <span className="flex size-11 items-center justify-center rounded-xl bg-accent text-accent-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <Icon className="size-5" />
                </span>
                <h3 className="mt-4 text-base font-semibold text-foreground">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{f.desc}</p>
              </Card>
            </motion.div>
          )
        })}
      </div>
    </section>
  )
}

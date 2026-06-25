"use client"

import { motion } from "framer-motion"
import { Card } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { kpis } from "@/lib/data"
import { TrendingUp } from "lucide-react"

export function PlatformPreview() {
  return (
    <section id="platform" className="border-y border-border bg-card/40">
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-wide text-primary">Recruiter-grade dashboard</p>
          <h2 className="mt-3 text-balance text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            A command center for your career
          </h2>
          <p className="mt-4 text-pretty text-muted-foreground">
            Track your ATS score, match rate, and hiring probability in real time.
          </p>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {kpis.slice(0, 3).map((k) => (
            <Card key={k.label} className="gap-3 p-6">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">{k.label}</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-accent-foreground">
                  <TrendingUp className="size-3" />
                  {k.trend}
                </span>
              </div>
              <div className="flex items-end gap-1">
                <span className="text-4xl font-bold tracking-tight text-foreground">{k.value}</span>
                <span className="mb-1 text-lg font-medium text-muted-foreground">{k.suffix}</span>
              </div>
              <Progress value={Number(k.value) || 80} className="h-1.5" />
            </Card>
          ))}
        </motion.div>
      </div>
    </section>
  )
}

"use client"

import { useState, useEffect, useCallback } from "react"
import { PageHeader } from "@/components/page-header"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { motion } from "framer-motion"
import {
  Wrench,
  AlertTriangle,
  BookOpen,
  FolderGit2,
  Award,
  Target,
  RefreshCw,
  type LucideIcon,
} from "lucide-react"
import type { RoadmapStage } from "@/app/api/roadmap/route"

const icons: LucideIcon[] = [Wrench, AlertTriangle, BookOpen, FolderGit2, Award, Target]

export default function RoadmapPage() {
  const [roadmap, setRoadmap] = useState<RoadmapStage[]>([])
  const [careerGoal, setCareerGoal] = useState("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [resumeFound, setResumeFound] = useState(true)

  const generate = useCallback(async (goal: string) => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch("/api/roadmap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ careerGoal: goal }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to generate roadmap")
      setRoadmap(data.roadmap)
      setResumeFound(data.resumeFound)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong")
    } finally {
      setLoading(false)
    }
  }, [])

  // Generate on first load with no goal (inferred from resume)
  useEffect(() => {
    generate("")
  }, [generate])

  function handleRefine(e: React.FormEvent) {
    e.preventDefault()
    generate(careerGoal)
  }

  return (
    <div>
      <PageHeader
        title="Career Roadmap"
        description="A step-by-step path from where you are to your target role."
      />

      {/* Goal input — hidden if no resume, keeping UI footprint minimal */}
      {resumeFound && (
        <form
          onSubmit={handleRefine}
          className="mb-6 flex items-center gap-2"
        >
          <input
            value={careerGoal}
            onChange={(e) => setCareerGoal(e.target.value)}
            placeholder="Optional: type a career goal to refine your roadmap…"
            className="h-10 flex-1 rounded-xl border border-border bg-background px-4 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-ring/30"
          />
          <Button type="submit" variant="outline" size="sm" disabled={loading} className="shrink-0 gap-1.5">
            <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
            {loading ? "Generating…" : "Regenerate"}
          </Button>
        </form>
      )}

      {/* Error state */}
      {error && (
        <div className="mb-6 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Loading skeleton — same timeline shape as the real content */}
      {loading && roadmap.length === 0 && (
        <div className="relative">
          <div className="absolute left-5 top-2 bottom-2 w-px bg-border sm:left-6" aria-hidden />
          <div className="flex flex-col gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="relative flex gap-4 sm:gap-6">
                <span className="relative z-10 flex size-10 shrink-0 animate-pulse items-center justify-center rounded-full border border-border bg-muted sm:size-12" />
                <Card className="flex-1 animate-pulse">
                  <CardContent className="flex flex-col gap-3 pt-5">
                    <div className="h-4 w-32 rounded bg-muted" />
                    <div className="flex gap-2">
                      <div className="h-6 w-20 rounded-full bg-muted" />
                      <div className="h-6 w-24 rounded-full bg-muted" />
                      <div className="h-6 w-16 rounded-full bg-muted" />
                    </div>
                  </CardContent>
                </Card>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Roadmap */}
      {!loading && roadmap.length > 0 && (
        <div className="relative">
          <div className="absolute left-5 top-2 bottom-2 w-px bg-border sm:left-6" aria-hidden />
          <div className="flex flex-col gap-6">
            {roadmap.map((stage, i) => {
              const Icon = icons[i] ?? Target
              const isTarget = stage.stage === "Target Job"
              return (
                <motion.div
                  key={stage.stage}
                  initial={{ opacity: 0, x: -16 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.08 }}
                  className="relative flex gap-4 sm:gap-6"
                >
                  <span
                    className={`relative z-10 flex size-10 shrink-0 items-center justify-center rounded-full border sm:size-12 ${
                      isTarget
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-primary"
                    }`}
                  >
                    <Icon className="size-5" />
                  </span>
                  <Card className="flex-1">
                    <CardContent className="flex flex-col gap-3 pt-5">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-semibold text-foreground">{stage.stage}</h3>
                        <span className="text-xs text-muted-foreground">Step {i + 1}</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {stage.items.map((item) => (
                          <Badge key={item} variant={isTarget ? "default" : "secondary"}>
                            {item}
                          </Badge>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

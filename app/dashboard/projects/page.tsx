"use client"

import { useEffect, useState } from "react"
import { PageHeader } from "@/components/page-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { projectsByRole } from "@/lib/data"
import { cn } from "@/lib/utils"
import { motion } from "framer-motion"
import { Star, Sparkles, UploadCloud, RefreshCw } from "lucide-react"

// ── Types ─────────────────────────────────────────────────────────────────────

interface Project {
  name: string
  description: string
  stack: string[]
  difficulty: string
  recruiterValue: number
}

type ApiResponse =
  | { source: "personalized"; projects: Project[]; skills: string[] }
  | { source: "fallback";     projects: never[];    skills: never[]  }
  | { error: string }

// ── Constants ─────────────────────────────────────────────────────────────────

const roles = [
  "Data Analyst",
  "AI Engineer",
  "Java Full Stack Developer",
  "Backend Developer",
  "Cloud Engineer",
  "Cyber Security",
  "MBA Finance",
  "Digital Marketing",
  "HR Recruiter",
]

const diffColor: Record<string, string> = {
  Beginner:     "bg-chart-5/15 text-chart-5",
  Intermediate: "bg-chart-2/15 text-chart-2",
  Advanced:     "bg-primary/15 text-primary",
}

// ── Sub-components ────────────────────────────────────────────────────────────

function ProjectGrid({ projects }: { projects: Project[] }) {
  return (
    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
      {projects.map((p, i) => (
        <motion.div
          key={p.name}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.06 }}
        >
          <Card className="h-full">
            <CardHeader>
              <div className="flex items-start justify-between gap-2">
                <CardTitle className="text-base">{p.name}</CardTitle>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2 py-0.5 text-xs font-medium",
                    diffColor[p.difficulty] ?? "bg-muted text-muted-foreground",
                  )}
                >
                  {p.difficulty}
                </span>
              </div>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <p className="text-sm leading-relaxed text-muted-foreground">{p.description}</p>
              <div className="flex flex-wrap gap-1.5">
                {p.stack.map((s) => (
                  <Badge key={s} variant="secondary">{s}</Badge>
                ))}
              </div>
              <div className="flex items-center justify-between border-t border-border pt-3">
                <span className="text-xs text-muted-foreground">Recruiter value</span>
                <span className="flex items-center gap-1 text-sm font-semibold text-foreground">
                  <Star className="size-3.5 fill-primary text-primary" />
                  {p.recruiterValue}%
                </span>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      ))}
    </div>
  )
}

function SkeletonGrid() {
  return (
    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <Card key={i} className="h-64 animate-pulse bg-muted/40" />
      ))}
    </div>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function ProjectsPage() {
  const [role, setRole]           = useState("Data Analyst")
  const [loading, setLoading]     = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [source, setSource]       = useState<"personalized" | "fallback" | null>(null)
  const [aiProjects, setAiProjects] = useState<Project[]>([])
  const [skills, setSkills]       = useState<string[]>([])
  const [error, setError]         = useState<string | null>(null)

  const fetchProjects = async (showRefreshing = false) => {
    if (showRefreshing) setRefreshing(true)
    else setLoading(true)
    setError(null)

    try {
      const res = await fetch("/api/projects")
      const data: ApiResponse = await res.json()

      if ("error" in data) {
        setError(data.error)
        setSource("fallback")
      } else {
        setSource(data.source)
        setAiProjects(data.projects)
        setSkills(data.skills)
      }
    } catch {
      setSource("fallback")
      setAiProjects([])
      setSkills([])
      setError(null)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => { fetchProjects() }, [])

  // ── Personalized view ──────────────────────────────────────────────────────
  if (!loading && source === "personalized") {
    return (
      <div>
        <PageHeader
          title="Project Recommendations"
          description="Recruiter-valued projects tailored to your target role."
        />

        {/* Personalized banner */}
        <div className="mb-6 flex items-center justify-between rounded-lg border border-primary/20 bg-primary/5 px-4 py-3">
          <div className="flex items-center gap-2 text-sm text-foreground">
            <Sparkles className="size-4 text-primary" />
            <span>
              Personalised based on{" "}
              <span className="font-semibold">{skills.length} skills</span> from your resume
            </span>
          </div>
          <button
            onClick={() => fetchProjects(true)}
            disabled={refreshing}
            className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
          >
            <RefreshCw className={cn("size-3.5", refreshing && "animate-spin")} />
            Regenerate
          </button>
        </div>

        {refreshing ? <SkeletonGrid /> : <ProjectGrid projects={aiProjects} />}
      </div>
    )
  }

  // ── Fallback: role-filter UI ───────────────────────────────────────────────
  const fallbackProjects = projectsByRole[role] ?? projectsByRole["Data Analyst"]

  return (
    <div>
      <PageHeader
        title="Project Recommendations"
        description="Recruiter-valued projects tailored to your target role."
      />

      {/* Upload nudge (only when no error) */}
      {!loading && source === "fallback" && !error && (
        <div className="mb-6 flex items-center gap-3 rounded-lg border border-dashed border-border bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
          <UploadCloud className="size-4 shrink-0" />
          <span>
            Upload your resume to get projects personalised to your skills.
          </span>
        </div>
      )}

      {/* Error state */}
      {error && (
        <div className="mb-6 rounded-lg border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Role filter pills */}
      <div className="mb-6 flex flex-wrap gap-2">
        {roles.map((r) => (
          <button
            key={r}
            onClick={() => setRole(r)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
              role === r
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
            )}
          >
            {r}
          </button>
        ))}
      </div>

      {loading ? <SkeletonGrid /> : <ProjectGrid projects={fallbackProjects} />}
    </div>
  )
}

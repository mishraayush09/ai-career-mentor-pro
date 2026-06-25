"use client"

import { useState } from "react"
import { PageHeader } from "@/components/page-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { GaugeCircle } from "@/components/gauge-circle"
import { motion } from "framer-motion"
import { Sparkles, CheckCircle2, XCircle, Radar, UploadCloud, RefreshCw } from "lucide-react"
import Link from "next/link"
import { useResumeProfile } from "@/lib/resume-context"

const SAMPLE = `We're hiring a Senior Data Analyst to drive data-informed decisions across product and growth teams.

Required Skills: SQL, Python, data visualization, A/B testing, statistics.
Preferred Skills: Snowflake, dbt, Airflow, Looker.
Experience: 5+ years in analytics, 2+ years leading projects.
Education: Bachelor's in a quantitative field; Master's preferred.`

export default function JobMatchPage() {
  const { hasResume } = useResumeProfile()
  const [text, setText] = useState(SAMPLE)
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const analyzeMatch = async () => {
    if (!text.trim() || !hasResume) return
    setLoading(true)
    setError(null)
    try {
      const res = await fetch("/api/resume/job-match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobDescription: text }),
      })
      const json = await res.json()
      if (json.error) {
        setError(json.error)
      } else {
        setData(json)
      }
    } catch (err) {
      setError("Failed to run job match analysis.")
    } finally {
      setLoading(false)
    }
  }

  if (!hasResume) {
    return (
      <div>
        <PageHeader
          title="Job Description Match"
          description="Paste a job description to see how well your profile fits."
        />
        <div className="mt-8 flex flex-col items-center justify-center gap-4 rounded-xl border border-dashed border-border bg-muted/30 py-24 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-primary/10">
            <UploadCloud className="size-6 text-primary" />
          </div>
          <div className="max-w-md">
            <h3 className="text-lg font-bold text-foreground">No resume found</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Please upload your resume first to compare your skills against job descriptions.
            </p>
          </div>
          <Button className="mt-4" render={<Link href="/dashboard/resume" />}>
            Upload Resume
          </Button>
        </div>
      </div>
    )
  }

  const { matchScore, matchedSkills, missingSkills, jobSources } = data || {}

  return (
    <div>
      <PageHeader
        title="Job Description Match"
        description="Paste a job description to see how well your profile fits."
      />

      {error && (
        <div className="mb-6 rounded-xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Paste Job Description</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={12}
              placeholder="Paste the full job description here..."
              className="resize-none"
              disabled={loading}
            />
            <Button onClick={analyzeMatch} disabled={loading || !text.trim()}>
              {loading ? <RefreshCw className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
              {loading ? "Analyzing..." : "Analyze match"}
            </Button>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-6">
          <Card>
            <CardContent className="grid grid-cols-2 gap-4 pt-6">
              <div className="flex flex-col items-center gap-2">
                <GaugeCircle value={data ? matchScore : 0} size={140} suffix="%" />
                <span className="text-sm font-medium text-muted-foreground">Job Match</span>
              </div>
              <div className="flex flex-col items-center gap-2">
                <GaugeCircle value={data ? Math.max(0, 100 - matchScore) : 0} size={140} suffix="%" />
                <span className="text-sm font-medium text-muted-foreground">Skill Gap</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <Radar className="size-4 text-primary" />
                Job Source Prediction
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {data && jobSources?.length > 0 ? (
                jobSources.map((s: any) => (
                  <div key={s.source} className="flex items-center gap-3">
                    <span className="w-40 shrink-0 text-sm text-foreground">{s.source}</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${s.confidence}%` }} />
                    </div>
                    <span className="w-10 text-right text-xs font-medium text-muted-foreground">{s.confidence}%</span>
                  </div>
                ))
              ) : (
                <div className="text-sm text-muted-foreground">Run analysis to see predictions.</div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {data && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-6 grid gap-6 lg:grid-cols-2"
        >
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <CheckCircle2 className="size-4 text-primary" />
                Matched Skills
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {matchedSkills?.map((s: string) => (
                <Badge key={s}>{s}</Badge>
              ))}
              {(!matchedSkills || matchedSkills.length === 0) && (
                <p className="text-sm text-muted-foreground">No matches found.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <XCircle className="size-4 text-destructive" />
                Missing / Required Skills
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {missingSkills?.map((s: string) => (
                <Badge key={s} variant="destructive">{s}</Badge>
              ))}
              {(!missingSkills || missingSkills.length === 0) && (
                <p className="text-sm text-muted-foreground">No major gaps found!</p>
              )}
            </CardContent>
          </Card>
        </motion.div>
      )}
    </div>
  )
}

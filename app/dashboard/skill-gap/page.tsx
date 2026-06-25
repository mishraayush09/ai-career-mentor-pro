"use client"

import { useEffect, useState } from "react"
import { PageHeader } from "@/components/page-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts"
import { CheckCircle2, XCircle, Lightbulb, UploadCloud, RefreshCw } from "lucide-react"
import { useResumeProfile } from "@/lib/resume-context"

export default function SkillGapPage() {
  const { hasResume } = useResumeProfile()
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!hasResume) {
      setLoading(false)
      return
    }

    const fetchGap = async () => {
      setLoading(true)
      setError(null)
      try {
        const res = await fetch("/api/resume/skill-gap", { method: "POST" })
        const json = await res.json()
        if (json.error) {
          setError(json.error)
        } else {
          setData(json)
        }
      } catch (err) {
        setError("Failed to run skill gap analysis.")
      } finally {
        setLoading(false)
      }
    }

    fetchGap()
  }, [hasResume])

  if (!hasResume) {
    return (
      <div>
        <PageHeader
          title="Skill Gap Analysis"
          description="Understand which skills you have, which you're missing, and what to learn next."
        />
        <div className="mt-8 flex flex-col items-center justify-center gap-4 rounded-xl border border-dashed border-border bg-muted/30 py-24 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-primary/10">
            <UploadCloud className="size-6 text-primary" />
          </div>
          <div className="max-w-md">
            <h3 className="text-lg font-bold text-foreground">No resume found</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Please upload your resume to see your personalised skill gap analysis against your target role.
            </p>
          </div>
          <Button className="mt-4" render={<Link href="/dashboard/resume" />}>
            Upload Resume
          </Button>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div>
        <PageHeader
          title="Skill Gap Analysis"
          description="Understand which skills you have, which you're missing, and what to learn next."
        />
        <div className="flex h-64 items-center justify-center">
          <RefreshCw className="size-6 animate-spin text-muted-foreground" />
        </div>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div>
        <PageHeader
          title="Skill Gap Analysis"
          description="Understand which skills you have, which you're missing, and what to learn next."
        />
        <div className="mt-8 rounded-xl border border-destructive/20 bg-destructive/5 p-6 text-center text-destructive">
          {error || "Something went wrong."}
        </div>
      </div>
    )
  }

  const { matchedSkills, missingSkills, recommendedSkills } = data

  return (
    <div>
      <PageHeader
        title="Skill Gap Analysis"
        description="Understand which skills you have, which you're missing, and what to learn next."
      />

      <div className="grid gap-6 lg:grid-cols-3">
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
              <p className="text-sm text-muted-foreground">No skills found.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <XCircle className="size-4 text-destructive" />
              Missing Skills
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {missingSkills?.map((s: string) => (
              <Badge key={s} variant="destructive">{s}</Badge>
            ))}
            {(!missingSkills || missingSkills.length === 0) && (
              <p className="text-sm text-muted-foreground">No major gaps identified.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Lightbulb className="size-4 text-primary" />
              Recommended Skills
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {recommendedSkills?.map((s: any) => (
              <Badge key={s.name} variant="secondary">{s.name}</Badge>
            ))}
            {(!recommendedSkills || recommendedSkills.length === 0) && (
              <p className="text-sm text-muted-foreground">No recommendations at this time.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Learning Priority Score</CardTitle>
        </CardHeader>
        <CardContent>
          {recommendedSkills && recommendedSkills.length > 0 ? (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={recommendedSkills} margin={{ left: -16, right: 8, top: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="name" stroke="var(--muted-foreground)" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis domain={[0, 100]} stroke="var(--muted-foreground)" fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip
                    cursor={{ fill: "var(--muted)" }}
                    contentStyle={{
                      background: "var(--popover)",
                      border: "1px solid var(--border)",
                      borderRadius: "0.75rem",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="priority" fill="var(--color-chart-1)" radius={[6, 6, 0, 0]} barSize={48} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
             <div className="flex h-72 items-center justify-center text-sm text-muted-foreground">
               Not enough data to display learning priorities.
             </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

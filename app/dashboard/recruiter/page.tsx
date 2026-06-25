"use client"

import { useEffect, useState } from "react"
import { PageHeader } from "@/components/page-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { GaugeCircle } from "@/components/gauge-circle"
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
import { CheckCircle2, AlertCircle, TrendingUp, UploadCloud, RefreshCw } from "lucide-react"
import { useResumeProfile } from "@/lib/resume-context"

export default function RecruiterPage() {
  const { hasResume } = useResumeProfile()
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!hasResume) {
      setLoading(false)
      return
    }

    const fetchEval = async () => {
      setLoading(true)
      setError(null)
      try {
        const res = await fetch("/api/resume/recruiter-eval", { method: "POST" })
        const json = await res.json()
        if (json.error) {
          setError(json.error)
        } else {
          setData(json)
        }
      } catch (err) {
        setError("Failed to run recruiter evaluation.")
      } finally {
        setLoading(false)
      }
    }

    fetchEval()
  }, [hasResume])

  if (!hasResume) {
    return (
      <div>
        <PageHeader
          title="Recruiter Insights"
          description="How a recruiter scores your profile — and how much you could earn."
        />
        <div className="mt-8 flex flex-col items-center justify-center gap-4 rounded-xl border border-dashed border-border bg-muted/30 py-24 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-primary/10">
            <UploadCloud className="size-6 text-primary" />
          </div>
          <div className="max-w-md">
            <h3 className="text-lg font-bold text-foreground">No resume found</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Please upload your resume to see an AI-generated recruiter evaluation and salary estimates.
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
          title="Recruiter Insights"
          description="How a recruiter scores your profile — and how much you could earn."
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
          title="Recruiter Insights"
          description="How a recruiter scores your profile — and how much you could earn."
        />
        <div className="mt-8 rounded-xl border border-destructive/20 bg-destructive/5 p-6 text-center text-destructive">
          {error || "Something went wrong."}
        </div>
      </div>
    )
  }

  const { hiringProbability, salaryEstimate, checklist, strengths } = data

  return (
    <div>
      <PageHeader
        title="Recruiter Insights"
        description="How a recruiter scores your profile — and how much you could earn."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Hiring Probability</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-3 pb-8">
            <GaugeCircle value={hiringProbability || 0} size={170} suffix="%" />
            <p className="text-center text-sm text-muted-foreground">
              Based on overall resume quality and market demand.
            </p>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="size-4 text-primary" />
              Salary estimate by level
            </CardTitle>
          </CardHeader>
          <CardContent>
            {salaryEstimate && salaryEstimate.length > 0 ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={salaryEstimate} margin={{ left: 8, right: 8, top: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="level" stroke="var(--muted-foreground)" fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis stroke="var(--muted-foreground)" fontSize={12} tickLine={false} axisLine={false} />
                    <Tooltip
                      cursor={{ fill: "var(--muted)" }}
                      formatter={(value: any) => [value ?? 0, "Estimate"]}
                      contentStyle={{
                        background: "var(--popover)",
                        border: "1px solid var(--border)",
                        borderRadius: "0.75rem",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="salary" fill="var(--color-chart-1)" radius={[6, 6, 0, 0]} barSize={48} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
                Salary estimates unavailable.
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Recruiter checklist</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {checklist?.map((c: any) => (
              <div key={c.label} className="flex items-center gap-3">
                {c.passed ? (
                  <CheckCircle2 className="size-5 shrink-0 text-primary" />
                ) : (
                  <AlertCircle className="size-5 shrink-0 text-destructive" />
                )}
                <span className="text-sm text-foreground">{c.label}</span>
                <Badge variant={c.passed ? "secondary" : "destructive"} className="ml-auto">
                  {c.passed ? "Pass" : "Improve"}
                </Badge>
              </div>
            ))}
            {(!checklist || checklist.length === 0) && (
              <p className="text-sm text-muted-foreground">No checklist data.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Profile strengths</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {strengths?.map((s: any) => (
              <div key={s.label}>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-foreground">{s.label}</span>
                  <span className="font-semibold text-muted-foreground">{s.value}%</span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${s.value}%` }} />
                </div>
              </div>
            ))}
            {(!strengths || strengths.length === 0) && (
              <p className="text-sm text-muted-foreground">No strengths data.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

"use client"

import { useEffect, useState } from "react"
import { PageHeader } from "@/components/page-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { GaugeCircle } from "@/components/gauge-circle"
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts"
import { ShieldCheck, Target, Percent, UploadCloud, RefreshCw } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { useResumeProfile } from "@/lib/resume-context"
import { cn } from "@/lib/utils"

export default function ATSPage() {
  const { hasResume } = useResumeProfile()
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!hasResume) {
      setLoading(false)
      return
    }

    const fetchAnalysis = async () => {
      setLoading(true)
      setError(null)
      try {
        const res = await fetch("/api/resume/ats-analysis", { method: "POST" })
        const json = await res.json()
        if (json.error) {
          setError(json.error)
        } else {
          setData(json)
        }
      } catch (err) {
        setError("Failed to run ATS analysis.")
      } finally {
        setLoading(false)
      }
    }

    fetchAnalysis()
  }, [hasResume])

  if (!hasResume) {
    return (
      <div>
        <PageHeader
          title="ATS Analysis"
          description="See how applicant tracking systems and recruiters read your resume."
        />
        <div className="mt-8 flex flex-col items-center justify-center gap-4 rounded-xl border border-dashed border-border bg-muted/30 py-24 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-primary/10">
            <UploadCloud className="size-6 text-primary" />
          </div>
          <div className="max-w-md">
            <h3 className="text-lg font-bold text-foreground">No resume found</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Please upload your resume to generate a detailed ATS analysis, including keyword coverage and formatting checks.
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
          title="ATS Analysis"
          description="See how applicant tracking systems and recruiters read your resume."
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
          title="ATS Analysis"
          description="See how applicant tracking systems and recruiters read your resume."
        />
        <div className="mt-8 rounded-xl border border-destructive/20 bg-destructive/5 p-6 text-center text-destructive">
          {error || "Something went wrong."}
        </div>
      </div>
    )
  }

  const { atsScore, breakdown, scoreCards, feedback, skillDistribution } = data
  const icons = [Target, ShieldCheck, Percent]

  return (
    <div>
      <PageHeader
        title="ATS Analysis"
        description="See how applicant tracking systems and recruiters read your resume."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle>ATS Score</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-4 pb-8">
            <GaugeCircle value={atsScore || 0} size={180} suffix="" label="out of 100" />
            <p className="text-center text-sm text-muted-foreground">
              {feedback || "Analysis complete."}
            </p>
          </CardContent>
        </Card>

        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle>Keyword Coverage</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={skillDistribution}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={55}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {skillDistribution?.map((entry: any) => (
                      <Cell key={entry.name} fill={entry.fill} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      background: "var(--popover)",
                      border: "1px solid var(--border)",
                      borderRadius: "0.75rem",
                      fontSize: "12px",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 flex justify-center gap-6">
              {skillDistribution?.map((d: any) => (
                <div key={d.name} className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="size-2.5 rounded-full" style={{ background: d.fill }} />
                  {d.name} {d.value}%
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-4 lg:col-span-1">
          {scoreCards?.map((s: any, i: number) => {
            const Icon = icons[i % icons.length]
            return (
              <Card key={s.label} className="gap-2 p-5">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">{s.label}</span>
                  <Icon className="size-4 text-primary" />
                </div>
                <span className="text-3xl font-bold tracking-tight text-foreground">{s.value || 0}%</span>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${s.value || 0}%` }} />
                </div>
              </Card>
            )
          })}
        </div>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Score breakdown</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={breakdown} layout="vertical" margin={{ left: 40, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                <XAxis type="number" domain={[0, 100]} stroke="var(--muted-foreground)" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis dataKey="label" type="category" stroke="var(--muted-foreground)" fontSize={12} width={140} tickLine={false} axisLine={false} />
                <Tooltip
                  cursor={{ fill: "var(--muted)" }}
                  contentStyle={{
                    background: "var(--popover)",
                    border: "1px solid var(--border)",
                    borderRadius: "0.75rem",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="value" fill="var(--color-chart-1)" radius={[0, 6, 6, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

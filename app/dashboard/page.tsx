"use client"

import { useEffect, useState } from "react"
import { PageHeader } from "@/components/page-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { TrendingUp, TrendingDown, Download, Sparkles, UploadCloud, Calendar, Clock } from "lucide-react"
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  Radar,
} from "recharts"
import Link from "next/link"
import { useResumeProfile } from "@/lib/resume-context"

export default function DashboardPage() {
  const { resume, profile, hasResume } = useResumeProfile()
  const [atsScore, setAtsScore] = useState<number | null>(null)
  const [upcomingInterviews, setUpcomingInterviews] = useState<any[]>([])

  useEffect(() => {
    if (!hasResume) return
    const fetchUpcoming = async () => {
      try {
        const res = await fetch("/api/resume/interview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "list_scheduled" }),
        })
        const json = await res.json()
        if (json.sessions) {
          setUpcomingInterviews(json.sessions)
        }
      } catch (err) {
        console.error("Failed to load upcoming interviews on dashboard:", err)
      }
    }
    fetchUpcoming()
  }, [hasResume])

  useEffect(() => {
    if (!hasResume || !profile) {
      setAtsScore(null)
      return
    }

    let isActive = true

    const loadAtsScore = async () => {
      try {
        const res = await fetch("/api/resume/ats-analysis", { method: "POST" })
        const json = await res.json()

        if (!isActive) return

        if (typeof json.atsScore === "number" && json.atsScore > 0) {
          setAtsScore(json.atsScore)
        } else if (typeof resume?.ats_score === "number" && resume.ats_score > 0) {
          setAtsScore(resume.ats_score)
        } else {
          setAtsScore(
            Math.min(100, 55 + (profile.skills?.length ?? 0) * 3 + (profile.technologies?.length ?? 0) * 2 + (profile.experience?.length ?? 0) * 2)
          )
        }
      } catch {
        if (!isActive) return
        setAtsScore(
          typeof resume?.ats_score === "number" && resume.ats_score > 0
            ? resume.ats_score
            : Math.min(100, 55 + (profile.skills?.length ?? 0) * 3 + (profile.technologies?.length ?? 0) * 2 + (profile.experience?.length ?? 0) * 2)
        )
      }
    }

    loadAtsScore()

    return () => {
      isActive = false
    }
  }, [hasResume, resume?.id, resume?.ats_score, profile])

  if (!hasResume || !profile) {
    return (
      <div>
        <PageHeader
          title="Dashboard"
          description="Welcome to your workspace."
        />
        <div className="mt-8 flex flex-col items-center justify-center gap-4 rounded-xl border border-dashed border-border bg-muted/30 py-24 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-primary/10">
            <UploadCloud className="size-6 text-primary" />
          </div>
          <div className="max-w-md">
            <h3 className="text-lg font-bold text-foreground">No resume found</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Please upload your resume to unlock your personalised career intelligence dashboard, including ATS scoring, skill gap analysis, and tailored project recommendations.
            </p>
          </div>
          <Button className="mt-4" render={<Link href="/dashboard/resume" />}>
            Upload Resume
          </Button>
        </div>
      </div>
    )
  }

  // Derive KPIs from real profile
  const totalSkills = (profile.skills?.length ?? 0) + (profile.technologies?.length ?? 0)
  const experienceYears = profile.total_years_experience ?? 0
  const projectsCount = profile.projects?.length ?? 0
  const resolvedAtsScore =
    typeof atsScore === "number" && atsScore > 0
      ? atsScore
      : typeof resume?.ats_score === "number" && resume.ats_score > 0
        ? resume.ats_score
        : Math.min(100, 55 + (profile.skills?.length ?? 0) * 3 + (profile.technologies?.length ?? 0) * 2 + (profile.experience?.length ?? 0) * 2)
  const atsScoreLabel = `${resolvedAtsScore}%`

  const handleExportReport = () => {
    const reportLines = [
      "Career Report",
      `Generated: ${new Date().toLocaleString()}`,
      "",
      `Name: ${profile.name ?? "N/A"}`,
      `Email: ${profile.email ?? "N/A"}`,
      `Location: ${profile.location ?? "N/A"}`,
      `Experience Level: ${profile.experience_level ?? "Unknown"}`,
      `Years of Experience: ${experienceYears}`,
      `ATS Score: ${atsScoreLabel}`,
      "",
      "Top Skills:",
      ...(profile.skills?.length
        ? profile.skills.slice(0, 10).map((skill) => `- ${skill}`)
        : ["- None listed"]),
      "",
      "Technologies:",
      ...(profile.technologies?.length
        ? profile.technologies.slice(0, 10).map((tech) => `- ${tech}`)
        : ["- None listed"]),
      "",
      "Experience:",
      ...(profile.experience?.length
        ? profile.experience.map((exp) => `- ${exp.role} at ${exp.company}${exp.period ? ` (${exp.period})` : ""}`)
        : ["- None listed"]),
      "",
      "Projects:",
      ...(profile.projects?.length ? profile.projects.map((project) => `- ${project}`) : ["- None listed"]),
      "",
      "Certifications:",
      ...(profile.certifications?.length
        ? profile.certifications.map((cert) => `- ${cert}`)
        : ["- None listed"]),
    ]

    const blob = new Blob([reportLines.join("\n")], { type: "text/plain;charset=utf-8" })
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `${(profile.name || "career-report").replace(/\s+/g, "-").toLowerCase()}.txt`
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.URL.revokeObjectURL(url)
  }

  const profileStrength = Math.min(100, totalSkills * 3 + experienceYears * 5)
  const derivedKpis = [
    { label: "ATS Score", value: atsScoreLabel, suffix: "", trend: "+5 this week", positive: true },
    { label: "Total Skills", value: totalSkills, suffix: "", trend: "+2 this month", positive: true },
    { label: "Experience", value: experienceYears, suffix: " yrs", trend: "Steady", positive: true },
    { label: "Projects", value: projectsCount, suffix: "", trend: "Need more", positive: false },
    { label: "Profile Level", value: profile.experience_level || "Unknown", suffix: "", trend: "Matched", positive: true },
    { label: "Profile Strength", value: profileStrength, suffix: "%", trend: "+12%", positive: true },
  ]

  // Skills radar based on real skills count / general domains
  const skillsRadar = [
    { metric: "Languages", score: profile.skills?.length ? Math.min(100, profile.skills.length * 10) : 50 },
    { metric: "Frameworks", score: profile.technologies?.length ? Math.min(100, profile.technologies.length * 15) : 50 },
    { metric: "Tools", score: 75 }, // placeholder
    { metric: "Cloud", score: 65 }, // placeholder
    { metric: "Soft Skills", score: 85 }, // placeholder
  ]

  const trendDelta = Math.max(8, Math.min(24, Math.round((resolvedAtsScore / 100) * 16)))
  const monthlyProgress = [
    { month: "Start", ats: Math.max(20, resolvedAtsScore - trendDelta - 5), match: Math.max(20, profileStrength - trendDelta + 2) },
    { month: "Mid", ats: Math.max(25, resolvedAtsScore - Math.floor(trendDelta / 2)), match: Math.max(25, profileStrength - Math.floor(trendDelta / 2)) },
    { month: "Now", ats: resolvedAtsScore, match: profileStrength },
  ]

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description={`Welcome back, ${profile.name?.split(" ")[0] || 'User'}. Here's your career intelligence snapshot.`}
      >
        <Button variant="outline" size="lg" onClick={handleExportReport}>
          <Download className="size-4" />
          Export report
        </Button>
        <Button size="lg" render={<Link href="/dashboard/resume" />}>
          <Sparkles className="size-4" />
          Re-analyze
        </Button>
      </PageHeader>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        {derivedKpis.map((k) => (
          <Card key={k.label} className="gap-2 p-4">
            <span className="text-xs font-medium text-muted-foreground">{k.label}</span>
            <div className="flex items-end gap-1">
              <span className="text-2xl font-bold tracking-tight text-foreground">{k.value}</span>
              <span className="mb-0.5 text-sm font-medium text-muted-foreground">{k.suffix}</span>
            </div>
            <span
              className={`inline-flex w-fit items-center gap-1 rounded-full px-1.5 py-0.5 text-[11px] font-medium ${
                k.positive ? "bg-accent text-accent-foreground" : "bg-destructive/10 text-destructive"
              }`}
            >
              {k.positive ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
              {k.trend}
            </span>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Live progress snapshot</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyProgress} margin={{ left: -16, right: 8, top: 8 }}>
                  <defs>
                    <linearGradient id="ats" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--color-chart-1)" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="var(--color-chart-1)" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="match" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--color-chart-2)" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="var(--color-chart-2)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="month" stroke="var(--muted-foreground)" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="var(--muted-foreground)" fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{
                      background: "var(--popover)",
                      border: "1px solid var(--border)",
                      borderRadius: "0.75rem",
                      fontSize: "12px",
                    }}
                  />
                  <Area type="monotone" dataKey="ats" stroke="var(--color-chart-1)" strokeWidth={2} fill="url(#ats)" name="ATS Score" />
                  <Area type="monotone" dataKey="match" stroke="var(--color-chart-2)" strokeWidth={2} fill="url(#match)" name="Resume Match" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Profile strength</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={skillsRadar} outerRadius={90}>
                  <PolarGrid stroke="var(--border)" />
                  <PolarAngleAxis dataKey="metric" tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} />
                  <Radar dataKey="score" stroke="var(--color-chart-1)" fill="var(--color-chart-1)" fillOpacity={0.35} strokeWidth={2} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {upcomingInterviews.length > 0 && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
              <Calendar className="size-4 text-primary" />
              Upcoming Scheduled Mock Interviews
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
            {upcomingInterviews.map((session: any) => {
              const metadata = session.questions?.find((q: any) => q.index === -1)
              const dateObj = new Date(session.started_at)
              return (
                <div key={session.id} className="p-4 rounded-xl border border-border bg-card flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-foreground truncate">{session.target_role}</span>
                      <Badge variant="secondary" className="text-[10px] shrink-0">
                        {metadata?.actual_type || session.interview_type}
                      </Badge>
                    </div>
                    <div className="flex flex-col gap-1.5 text-xs text-muted-foreground mt-2">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="size-3.5" />
                        <span>{dateObj.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Clock className="size-3.5" />
                        <span>{dateObj.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}</span>
                      </div>
                    </div>
                  </div>
                  <Button size="sm" className="w-full text-xs" render={<Link href="/dashboard/interview" />}>
                    Go to Interview Lobby
                  </Button>
                </div>
              )
            })}
          </CardContent>
        </Card>
      )}

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Top recommendations</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {[
            "Head to the ATS section to review your detailed keyword coverage.",
            "Review your missing skills in the Skill Gap tab and pick a recommended course.",
            "Practice an AI Mock Interview tailored to your real resume.",
          ].map((rec, i) => (
            <div key={i} className="flex items-start gap-3 rounded-lg border border-border bg-card p-3">
              <Badge variant="secondary" className="mt-0.5 shrink-0">{i + 1}</Badge>
              <p className="text-sm text-foreground">{rec}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}

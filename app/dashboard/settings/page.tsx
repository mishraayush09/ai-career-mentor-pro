"use client"

import { useState } from "react"
import { PageHeader } from "@/components/page-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { candidate } from "@/lib/data"
import { User, Bell, CreditCard, Sparkles } from "lucide-react"
import { useResumeProfile } from "@/lib/resume-context"

export default function SettingsPage() {
  const { profile } = useResumeProfile()
  const [prefs, setPrefs] = useState({
    weeklyReport: true,
    jobAlerts: true,
    interviewReminders: false,
    productUpdates: true,
  })

  const name = profile?.name || "User Name"
  const title = profile?.experience_level || "Professional"
  const email = profile?.email || "user@example.com"
  const location = profile?.location || "Unknown Location"
  const initials = name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()

  return (
    <div>
      <PageHeader title="Settings" description="Manage your profile, preferences, and subscription." />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="size-4 text-primary" />
              Profile
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            <div className="flex items-center gap-4">
              <span className="flex size-16 items-center justify-center rounded-2xl bg-primary text-xl font-bold text-primary-foreground">
                {initials}
              </span>
              <Button variant="outline">Change photo</Button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="name">Full name</Label>
                <Input id="name" defaultValue={name} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="title">Current title</Label>
                <Input id="title" defaultValue={title} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" defaultValue={email} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="location">Location</Label>
                <Input id="location" defaultValue={location} />
              </div>
            </div>
            <div className="flex justify-end">
              <Button>Save changes</Button>
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="size-4 text-primary" />
                Subscription
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Current plan</span>
                <Badge>
                  <Sparkles className="size-3" />
                  Pro
                </Badge>
              </div>
              <Separator />
              <p className="text-sm text-muted-foreground">
                Unlimited analyses, AI interviews, and recruiter insights. Renews on Jul 1, 2026.
              </p>
              <Button variant="outline" className="w-full">Manage billing</Button>
            </CardContent>
          </Card>
        </div>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="size-4 text-primary" />
              Notifications
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col">
            {(
              [
                ["weeklyReport", "Weekly progress report", "A summary of your ATS and match score trends."],
                ["jobAlerts", "Job match alerts", "Get notified when a role strongly matches your profile."],
                ["interviewReminders", "Interview reminders", "Reminders to practice mock interviews."],
                ["productUpdates", "Product updates", "News about new features and improvements."],
              ] as const
            ).map(([key, title, desc], i, arr) => (
              <div key={key}>
                <div className="flex items-center justify-between py-3">
                  <div>
                    <p className="text-sm font-medium text-foreground">{title}</p>
                    <p className="text-xs text-muted-foreground">{desc}</p>
                  </div>
                  <Switch
                    checked={prefs[key]}
                    onCheckedChange={(v) => setPrefs((p) => ({ ...p, [key]: v }))}
                  />
                </div>
                {i < arr.length - 1 && <Separator />}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

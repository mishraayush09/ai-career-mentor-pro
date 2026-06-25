'use client'

import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Loader2, TrendingUp, Target, Award, BookOpen, Laptop, Zap, CheckCircle2, ChevronRight, AlertCircle, Save } from 'lucide-react'
import type { ParsedProfile } from '@/lib/resume'

interface CareerSuggestionsResult {
  bestMatchingRoles: Array<{ role: string; matchScore: number; reason: string }>
  certifications: Array<{ name: string; provider: string; reason: string }>
  courses: Array<{ name: string; platform: string; reason: string }>
  technologies: Array<{ name: string; category: string; reason: string }>
  portfolioImprovements: string[]
  improvementPriorityList: Array<{ priority: number; item: string; impact: string }>
}

interface OneClickResult {
  original: ParsedProfile
  improved: ParsedProfile
  changesSummary: string[]
}

export function CareerSuggestionsTab({ 
  onProfileUpdate 
}: { 
  onProfileUpdate?: (profile: ParsedProfile) => void 
}) {
  const [loadingSuggestions, setLoadingSuggestions] = useState(false)
  const [loadingImprove, setLoadingImprove] = useState(false)
  const [suggestions, setSuggestions] = useState<CareerSuggestionsResult | null>(null)
  const [improveResult, setImproveResult] = useState<OneClickResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  const getSuggestions = async () => {
    setLoadingSuggestions(true)
    setError(null)
    try {
      const response = await fetch('/api/resume/career-suggestions', { method: 'POST' })
      if (!response.ok) throw new Error('Failed to get career suggestions')
      const data = await response.json()
      if (data.error) throw new Error(data.error)
      setSuggestions(data)
    } catch (err: any) {
      setError(err.message || 'An error occurred.')
    } finally {
      setLoadingSuggestions(false)
    }
  }

  const handleOneClickImprove = async () => {
    setLoadingImprove(true)
    setError(null)
    try {
      const response = await fetch('/api/resume/one-click-improve', { method: 'POST' })
      if (!response.ok) throw new Error('Failed to improve resume')
      const data = await response.json()
      if (data.error) throw new Error(data.error)
      setImproveResult(data)
    } catch (err: any) {
      setError(err.message || 'An error occurred.')
    } finally {
      setLoadingImprove(false)
    }
  }

  const applyImprovements = () => {
    if (!improveResult) return
    
    // Save to localStorage as a version
    try {
      const versionsStr = localStorage.getItem('resume_versions') || '[]'
      const versions = JSON.parse(versionsStr)
      versions.push({
        id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        profile: improveResult.improved,
        source: 'One-Click AI Improve',
      })
      localStorage.setItem('resume_versions', JSON.stringify(versions))
      
      alert("Improvements Applied & Saved: Your new resume version has been saved to Version History.")

      if (onProfileUpdate) {
        onProfileUpdate(improveResult.improved)
      }
      
      // Clear the improve result to go back to main view
      setImproveResult(null)
    } catch (err) {
      alert("Error saving version: Could not save to local storage.")
    }
  }

  const getImpactColor = (impact: string) => {
    switch (impact.toLowerCase()) {
      case 'high': return 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400'
      case 'medium': return 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
      case 'low': return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
      default: return 'bg-muted text-muted-foreground'
    }
  }

  // --- One-Click Improve View ---
  if (improveResult || loadingImprove) {
    return (
      <div className="space-y-6">
        <Button variant="ghost" onClick={() => setImproveResult(null)} disabled={loadingImprove}>
          &larr; Back to Career AI
        </Button>

        {loadingImprove ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
              <Zap className="h-12 w-12 text-primary animate-pulse mb-6" />
              <h3 className="text-xl font-bold mb-2">Reimagining Your Resume...</h3>
              <p className="text-sm text-muted-foreground max-w-[400px]">
                Our AI is currently rewriting your summary, enhancing your bullet points with the STAR method, and optimizing your skills. This takes about 15-30 seconds.
              </p>
              <div className="w-full max-w-[300px] mt-8 bg-muted rounded-full h-2 overflow-hidden">
                <div className="bg-primary h-full animate-[progress_20s_ease-in-out_infinite]" style={{ width: '50%' }}></div>
              </div>
            </CardContent>
          </Card>
        ) : improveResult && (
          <Card className="border-primary/50 shadow-md">
            <CardHeader className="bg-primary/5 pb-8">
              <div className="flex flex-col md:flex-row justify-between md:items-center gap-4">
                <div>
                  <CardTitle className="text-2xl flex items-center gap-2 text-primary">
                    <CheckCircle2 className="h-6 w-6" /> Resume Improved!
                  </CardTitle>
                  <CardDescription className="text-base mt-2">
                    Review the changes made by the AI. You can apply these to create a new version of your resume.
                  </CardDescription>
                </div>
                <Button size="lg" onClick={applyImprovements} className="gap-2 shrink-0">
                  <Save className="h-4 w-4" /> Save as New Version
                </Button>
              </div>
            </CardHeader>
            <CardContent className="-mt-4">
              <Card className="shadow-none border-dashed mb-6 bg-background">
                <CardHeader className="py-4">
                  <CardTitle className="text-base font-semibold flex items-center gap-2">
                    <Zap className="h-4 w-4 text-amber-500" /> Summary of Changes
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  <ul className="space-y-2">
                    {improveResult.changesSummary.map((change, i) => (
                      <li key={i} className="flex gap-2 text-sm text-muted-foreground">
                        <span className="text-primary mt-0.5">•</span>
                        <span>{change}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>

              {/* Diff View Simulation */}
              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <h4 className="font-semibold text-destructive flex items-center gap-2">Original Profile Summary</h4>
                  <div className="p-4 bg-destructive/5 rounded-md text-sm text-muted-foreground line-through opacity-70">
                    {improveResult.original.summary || 'No summary'}
                  </div>
                  
                  <h4 className="font-semibold text-destructive flex items-center gap-2 mt-6">Original Experience</h4>
                  <div className="space-y-4">
                    {improveResult.original.experience?.map((exp, i) => (
                      <div key={i} className="p-4 bg-destructive/5 rounded-md text-sm text-muted-foreground opacity-70">
                        <div className="font-medium mb-2">{exp.role} at {exp.company}</div>
                        <ul className="list-disc pl-4 space-y-1">
                          {exp.bullets?.map((b, j) => <li key={j}>{b}</li>)}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="font-semibold text-emerald-600 flex items-center gap-2">Improved Profile Summary</h4>
                  <div className="p-4 bg-emerald-500/10 rounded-md text-sm text-foreground font-medium">
                    {improveResult.improved.summary}
                  </div>

                  <h4 className="font-semibold text-emerald-600 flex items-center gap-2 mt-6">Improved Experience (STAR)</h4>
                  <div className="space-y-4">
                    {improveResult.improved.experience?.map((exp, i) => (
                      <div key={i} className="p-4 bg-emerald-500/10 rounded-md text-sm text-foreground">
                        <div className="font-medium mb-2 text-emerald-700 dark:text-emerald-400">{exp.role} at {exp.company}</div>
                        <ul className="list-disc pl-4 space-y-2">
                          {exp.bullets?.map((b, j) => <li key={j} className="leading-relaxed">{b}</li>)}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    )
  }

  // --- Main Career AI View ---
  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-md bg-destructive/15 p-4 text-sm text-destructive flex items-center gap-2">
          <AlertCircle className="h-4 w-4" />
          {error}
        </div>
      )}

      {/* Hero Banner for One Click Improve */}
      <Card className="bg-gradient-to-r from-primary/10 via-primary/5 to-background border-primary/20 overflow-hidden relative">
        <div className="absolute right-0 top-0 opacity-10 pointer-events-none">
          <Zap className="h-64 w-64 -mt-16 -mr-16" />
        </div>
        <CardContent className="p-8 sm:p-10">
          <div className="max-w-[600px] space-y-4 relative z-10">
            <Badge className="bg-primary/20 text-primary hover:bg-primary/30 border-none">AI Magic</Badge>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">One-Click Resume Polish</h2>
            <p className="text-muted-foreground text-lg leading-relaxed">
              Let our most advanced AI model rewrite your entire resume instantly. It will apply the STAR methodology, fix all grammar, and optimize your keywords—while keeping your facts 100% accurate.
            </p>
            <div className="pt-4">
              <Button size="lg" className="w-full sm:w-auto text-base gap-2" onClick={handleOneClickImprove}>
                <Zap className="h-5 w-5" /> Improve My Resume Now
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {!suggestions && !loadingSuggestions && (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <div className="rounded-full bg-muted p-4 mb-4">
              <Target className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold mb-2">Career Path Mapping</h3>
            <p className="text-sm text-muted-foreground max-w-[500px] mb-6">
              Get personalized suggestions for roles, certifications, and skills to learn next based on your current resume.
            </p>
            <Button variant="outline" onClick={getSuggestions}>
              Generate Career Map
            </Button>
          </CardContent>
        </Card>
      )}

      {loadingSuggestions && (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary mb-4" />
            <p className="text-sm text-muted-foreground">Mapping your career trajectory...</p>
          </CardContent>
        </Card>
      )}

      {suggestions && !loadingSuggestions && (
        <div className="grid gap-6 md:grid-cols-2">
          {/* Priority List */}
          <Card className="md:col-span-2 border-primary/20 bg-primary/5">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <AlertCircle className="h-5 w-5 text-primary" /> Top Priorities for Growth
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {suggestions.improvementPriorityList.map((item, i) => (
                  <div key={i} className="bg-background p-4 rounded-lg border shadow-sm space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-muted-foreground">Priority {item.priority}</span>
                      <Badge variant="outline" className={`border-none ${getImpactColor(item.impact)}`}>
                        {item.impact} Impact
                      </Badge>
                    </div>
                    <p className="text-sm font-medium">{item.item}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Roles */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-blue-500" /> Recommended Roles
              </CardTitle>
              <CardDescription>Based on your current skill set</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {suggestions.bestMatchingRoles.map((role, i) => (
                <div key={i} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="font-semibold text-foreground">{role.role}</h4>
                    <Badge variant="secondary" className="bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">
                      {role.matchScore}% Match
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">{role.reason}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Tech */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Laptop className="h-5 w-5 text-emerald-500" /> Technologies to Learn
              </CardTitle>
              <CardDescription>To bridge the gap to your next role</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {suggestions.technologies.map((tech, i) => (
                <div key={i} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="font-semibold text-foreground">{tech.name}</h4>
                    <span className="text-xs text-muted-foreground uppercase">{tech.category}</span>
                  </div>
                  <p className="text-sm text-muted-foreground">{tech.reason}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Certifications */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Award className="h-5 w-5 text-amber-500" /> Certifications
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {suggestions.certifications.map((cert, i) => (
                <div key={i} className="space-y-1 border-l-2 border-amber-200 dark:border-amber-900 pl-4">
                  <h4 className="font-semibold text-sm">{cert.name}</h4>
                  <p className="text-xs text-amber-600 dark:text-amber-500 font-medium mb-1">{cert.provider}</p>
                  <p className="text-sm text-muted-foreground">{cert.reason}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Courses & Portfolio */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-purple-500" /> Learning & Portfolio
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <h4 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Suggested Courses</h4>
                {suggestions.courses.map((course, i) => (
                  <div key={i} className="space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-medium">{course.name}</span>
                      <Badge variant="outline" className="text-xs shrink-0">{course.platform}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">{course.reason}</p>
                  </div>
                ))}
              </div>
              
              <div className="pt-4 border-t space-y-3">
                <h4 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Portfolio Tips</h4>
                <ul className="space-y-2">
                  {suggestions.portfolioImprovements.map((tip, i) => (
                    <li key={i} className="flex gap-2 text-sm text-muted-foreground">
                      <ChevronRight className="h-4 w-4 shrink-0 text-purple-500" />
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}

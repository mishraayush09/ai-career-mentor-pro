'use client'

import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Loader2, Briefcase, Code, AlertCircle, TrendingUp, Cpu } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

interface ProjectAnalysis {
  title: string
  quality: number
  difficultyLevel: 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert'
  technicalFeedback: string
  missingTechnologies: string[]
  recruiterImpression: string
  improvedDescription: string
  betterBulletPoints: string[]
}

interface ProjectAnalysisResult {
  projects: ProjectAnalysis[]
  message?: string
}

export function ProjectAnalysisTab() {
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<ProjectAnalysisResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  const analyzeProjects = async () => {
    setLoading(true)
    setError(null)
    try {
      const response = await fetch('/api/resume/project-analysis', { method: 'POST' })
      if (!response.ok) throw new Error('Analysis failed')
      const data = await response.json()
      if (data.error) throw new Error(data.error)
      setResult(data)
    } catch (err: any) {
      setError(err.message || 'An error occurred during analysis.')
    } finally {
      setLoading(false)
    }
  }

  const getDifficultyColor = (level: string) => {
    switch (level) {
      case 'Beginner': return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 border-blue-200 dark:border-blue-800'
      case 'Intermediate': return 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 border-amber-200 dark:border-amber-800'
      case 'Advanced': return 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400 border-orange-200 dark:border-orange-800'
      case 'Expert': return 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400 border-rose-200 dark:border-rose-800'
      default: return 'bg-muted text-muted-foreground'
    }
  }

  const getQualityColor = (quality: number) => {
    if (quality >= 80) return 'text-emerald-500'
    if (quality >= 60) return 'text-amber-500'
    return 'text-destructive'
  }

  if (!result && !loading && !error) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
          <div className="rounded-full bg-primary/10 p-3 mb-4">
            <Code className="h-6 w-6 text-primary" />
          </div>
          <h3 className="text-lg font-semibold mb-2">Project Portfolio Analysis</h3>
          <p className="text-sm text-muted-foreground max-w-[500px] mb-6">
            Get technical feedback on your projects, understand how recruiters view them, and receive improved descriptions and bullet points.
          </p>
          <Button onClick={analyzeProjects}>
            Analyze All Projects
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-md bg-destructive/15 p-4 text-sm text-destructive flex items-center gap-2">
          <AlertCircle className="h-4 w-4" />
          {error}
        </div>
      )}

      {loading && (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary mb-4" />
            <p className="text-sm text-muted-foreground animate-pulse">Evaluating your projects technically...</p>
          </CardContent>
        </Card>
      )}

      {result?.message && (
        <div className="rounded-md bg-muted p-4 text-sm flex items-center gap-2">
          <Briefcase className="h-4 w-4" />
          {result.message}
        </div>
      )}

      {result?.projects && result.projects.length > 0 && !loading && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold">Project Analysis Results ({result.projects.length})</h3>
            <Button variant="outline" size="sm" onClick={analyzeProjects}>
              Re-analyze
            </Button>
          </div>

          <div className="grid gap-6">
            {result.projects.map((project, idx) => (
              <Card key={idx} className="overflow-hidden">
                <div className="bg-muted/40 p-4 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h4 className="font-semibold text-lg flex items-center gap-2">
                      <Code className="h-5 w-5 text-primary" /> {project.title}
                    </h4>
                    <div className="flex gap-3 mt-2">
                      <Badge variant="outline" className={getDifficultyColor(project.difficultyLevel)}>
                        {project.difficultyLevel} Complexity
                      </Badge>
                      <Badge variant="outline" className="bg-background">
                        Quality Score: <span className={`ml-1 font-bold ${getQualityColor(project.quality)}`}>{project.quality}/100</span>
                      </Badge>
                    </div>
                  </div>
                </div>

                <CardContent className="p-0 grid md:grid-cols-2 divide-y md:divide-y-0 md:divide-x">
                  {/* Left Column: Feedback */}
                  <div className="p-6 space-y-6">
                    <div className="space-y-2">
                      <h5 className="text-sm font-semibold flex items-center gap-2 text-primary">
                        <Cpu className="h-4 w-4" /> Technical Feedback
                      </h5>
                      <p className="text-sm text-muted-foreground leading-relaxed">
                        {project.technicalFeedback}
                      </p>
                    </div>

                    <div className="space-y-2">
                      <h5 className="text-sm font-semibold flex items-center gap-2 text-amber-600 dark:text-amber-500">
                        <Briefcase className="h-4 w-4" /> Recruiter Impression
                      </h5>
                      <p className="text-sm text-muted-foreground leading-relaxed">
                        {project.recruiterImpression}
                      </p>
                    </div>

                    {project.missingTechnologies && project.missingTechnologies.length > 0 && (
                      <div className="space-y-2">
                        <h5 className="text-sm font-semibold">Suggested Tech Stack Additions</h5>
                        <div className="flex flex-wrap gap-2">
                          {project.missingTechnologies.map((tech, i) => (
                            <Badge key={i} variant="secondary" className="bg-primary/10 hover:bg-primary/20 text-primary border-none">
                              + {tech}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Right Column: Improvements */}
                  <div className="p-6 space-y-6 bg-primary/5">
                    <div className="space-y-2">
                      <h5 className="text-sm font-semibold flex items-center gap-2 text-emerald-600 dark:text-emerald-500">
                        <TrendingUp className="h-4 w-4" /> Improved Description
                      </h5>
                      <div className="p-3 bg-background rounded-md border text-sm text-muted-foreground italic">
                        "{project.improvedDescription}"
                      </div>
                    </div>

                    <div className="space-y-2">
                      <h5 className="text-sm font-semibold">Stronger Bullet Points</h5>
                      <ul className="space-y-2">
                        {project.betterBulletPoints.map((bullet, i) => (
                          <li key={i} className="flex gap-2 text-sm">
                            <span className="text-emerald-500 mt-0.5">•</span>
                            <span className="text-muted-foreground leading-relaxed">{bullet}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

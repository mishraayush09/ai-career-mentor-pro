'use client'

import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Loader2, CheckCircle2, XCircle, AlertCircle, Sparkles } from 'lucide-react'
import { GaugeCircle } from '@/components/gauge-circle'
import { Progress } from '@/components/ui/progress'

interface QualityAnalysisResult {
  overallScore: number
  strengths: string[]
  weaknesses: string[]
  professionalism: { score: number; feedback: string }
  readability: { score: number; feedback: string }
  grammar: { score: number; feedback: string }
  resumeLength: { verdict: 'appropriate' | 'too_short' | 'too_long'; feedback: string }
  formattingSuggestions: string[]
  sectionCompleteness: Array<{ section: string; present: boolean; quality: number; feedback: string }>
}

export function QualityAnalysisTab() {
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<QualityAnalysisResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  const runAnalysis = async () => {
    setLoading(true)
    setError(null)
    try {
      const response = await fetch('/api/resume/quality-analysis', { method: 'POST' })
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

  if (!result && !loading && !error) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
          <div className="rounded-full bg-primary/10 p-3 mb-4">
            <Sparkles className="h-6 w-6 text-primary" />
          </div>
          <h3 className="text-lg font-semibold mb-2">AI Quality Analysis</h3>
          <p className="text-sm text-muted-foreground max-w-[500px] mb-6">
            Get a comprehensive evaluation of your resume's overall quality, professionalism, readability, and grammar.
          </p>
          <Button onClick={runAnalysis}>
            Run Full Analysis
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
            <p className="text-sm text-muted-foreground animate-pulse">Analyzing resume quality...</p>
          </CardContent>
        </Card>
      )}

      {result && !loading && (
        <div className="grid gap-6 md:grid-cols-12">
          {/* Overall Score */}
          <Card className="md:col-span-4 flex flex-col items-center justify-center text-center p-6 bg-gradient-to-br from-background to-muted/50 border-primary/20">
            <h3 className="text-lg font-semibold mb-4">Overall Quality</h3>
            <div className="h-32 w-32 flex items-center justify-center">
              <GaugeCircle
                value={result.overallScore}
                size={120}
              />
            </div>
            <p className="text-sm text-muted-foreground mt-4">
              Based on professionalism, readability, completeness, and content strength.
            </p>
            <Button variant="outline" className="mt-6 w-full" onClick={runAnalysis}>
              Re-analyze
            </Button>
          </Card>

          {/* Strengths & Weaknesses */}
          <div className="md:col-span-8 grid gap-4 grid-cols-1 sm:grid-cols-2">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" /> Strengths
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm">
                  {result.strengths.map((s, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="text-emerald-500 mt-0.5">•</span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2 text-destructive">
                  <XCircle className="h-4 w-4" /> Areas for Improvement
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm">
                  {result.weaknesses.map((w, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="text-destructive mt-0.5">•</span>
                      <span>{w}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>

          {/* Detailed Scores */}
          <Card className="md:col-span-12">
            <CardHeader>
              <CardTitle>Detailed Evaluation</CardTitle>
              <CardDescription>Breakdown of specific resume attributes</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {[
                { label: 'Professionalism', data: result.professionalism },
                { label: 'Readability', data: result.readability },
                { label: 'Grammar & Clarity', data: result.grammar },
              ].map((item, i) => (
                <div key={i} className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium">{item.label}</span>
                    <span className="text-muted-foreground">{item.data.score}/100</span>
                  </div>
                  <Progress value={item.data.score} className="h-2" />
                  <p className="text-sm text-muted-foreground">{item.data.feedback}</p>
                </div>
              ))}

              <div className="pt-4 border-t space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-medium text-sm">Resume Length</h4>
                  <span className="text-xs font-medium px-2 py-1 rounded-full bg-primary/10 text-primary uppercase">
                    {result.resumeLength.verdict.replace('_', ' ')}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">{result.resumeLength.feedback}</p>
              </div>
            </CardContent>
          </Card>

          {/* Section Completeness */}
          <Card className="md:col-span-12">
            <CardHeader>
              <CardTitle>Section Completeness</CardTitle>
              <CardDescription>Analysis of required resume sections</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {result.sectionCompleteness.map((section, i) => (
                  <div key={i} className="flex gap-3 items-start p-3 rounded-lg border bg-card">
                    {section.present ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-medium text-sm">{section.section}</span>
                        {section.present && (
                          <span className="text-xs text-muted-foreground">{section.quality}/100</span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-2" title={section.feedback}>
                        {section.feedback}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Formatting Suggestions */}
          {result.formattingSuggestions.length > 0 && (
            <Card className="md:col-span-12">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-primary" /> Formatting Suggestions
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3">
                  {result.formattingSuggestions.map((s, i) => (
                    <li key={i} className="flex gap-3 text-sm items-start">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border bg-muted text-xs font-medium">
                        {i + 1}
                      </span>
                      <span className="mt-0.5 leading-relaxed">{s}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  )
}

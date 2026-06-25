'use client'

import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Loader2, Briefcase, Star, ArrowRight, AlertCircle, Copy, Check } from 'lucide-react'

interface EnhancedExperience {
  role: string
  company: string
  originalBullets: string[]
  enhancedBullets: string[]
  methodology: string
}

interface EnhanceResult {
  experiences: EnhancedExperience[]
  message?: string
}

export function ExperienceEnhancementTab() {
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<EnhanceResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null)

  const enhanceExperience = async () => {
    setLoading(true)
    setError(null)
    try {
      const response = await fetch('/api/resume/enhance-experience', { method: 'POST' })
      if (!response.ok) throw new Error('Enhancement failed')
      const data = await response.json()
      if (data.error) throw new Error(data.error)
      setResult(data)
    } catch (err: any) {
      setError(err.message || 'An error occurred during enhancement.')
    } finally {
      setLoading(false)
    }
  }

  const copyToClipboard = (bullets: string[], index: number) => {
    const text = bullets.map(b => `• ${b}`).join('\n')
    navigator.clipboard.writeText(text)
    setCopiedIndex(index)
    setTimeout(() => setCopiedIndex(null), 2000)
  }

  if (!result && !loading && !error) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
          <div className="rounded-full bg-primary/10 p-3 mb-4">
            <Briefcase className="h-6 w-6 text-primary" />
          </div>
          <h3 className="text-lg font-semibold mb-2">STAR Methodology Enhancement</h3>
          <p className="text-sm text-muted-foreground max-w-[600px] mb-6">
            Transform your standard work experience bullet points into powerful, results-driven statements using the STAR (Situation, Task, Action, Result) methodology.
          </p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm text-muted-foreground w-full max-w-[600px] mb-8 text-center">
            <div className="p-3 bg-muted rounded-md"><strong className="text-foreground block mb-1">S</strong>ituation</div>
            <div className="p-3 bg-muted rounded-md"><strong className="text-foreground block mb-1">T</strong>ask</div>
            <div className="p-3 bg-muted rounded-md"><strong className="text-foreground block mb-1">A</strong>ction</div>
            <div className="p-3 bg-muted rounded-md"><strong className="text-foreground block mb-1">R</strong>esult</div>
          </div>
          <Button onClick={enhanceExperience}>
            <Star className="mr-2 h-4 w-4" /> Enhance All Experience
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
            <p className="text-sm text-muted-foreground animate-pulse">Rewriting your experience into STAR format...</p>
          </CardContent>
        </Card>
      )}

      {result?.message && (
        <div className="rounded-md bg-muted p-4 text-sm flex items-center gap-2">
          <AlertCircle className="h-4 w-4" />
          {result.message}
        </div>
      )}

      {result?.experiences && result.experiences.length > 0 && !loading && (
        <div className="space-y-8">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold">Enhanced Work Experience</h3>
              <p className="text-sm text-muted-foreground">Compare your original bullets with the STAR methodology version.</p>
            </div>
            <Button variant="outline" size="sm" onClick={enhanceExperience}>
              Re-enhance
            </Button>
          </div>

          <div className="space-y-6">
            {result.experiences.map((exp, idx) => (
              <Card key={idx}>
                <CardHeader className="bg-muted/30 border-b pb-4">
                  <div className="flex justify-between items-start">
                    <div>
                      <CardTitle className="text-lg">{exp.role}</CardTitle>
                      <CardDescription className="text-base font-medium mt-1">{exp.company}</CardDescription>
                    </div>
                    <Button 
                      variant="secondary" 
                      size="sm" 
                      onClick={() => copyToClipboard(exp.enhancedBullets, idx)}
                      className="gap-2"
                    >
                      {copiedIndex === idx ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                      {copiedIndex === idx ? 'Copied!' : 'Copy Enhanced'}
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="grid md:grid-cols-2 divide-y md:divide-y-0 md:divide-x">
                    {/* Original */}
                    <div className="p-6 bg-destructive/5 space-y-4">
                      <h4 className="text-sm font-semibold flex items-center gap-2 text-destructive">
                        Original <ArrowRight className="h-4 w-4 md:hidden" />
                      </h4>
                      {exp.originalBullets && exp.originalBullets.length > 0 ? (
                        <ul className="space-y-3">
                          {exp.originalBullets.map((bullet, i) => (
                            <li key={i} className="flex gap-2 text-sm text-muted-foreground">
                              <span className="mt-0.5 opacity-50">•</span>
                              <span>{bullet}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-sm text-muted-foreground italic opacity-70">No bullets provided originally.</p>
                      )}
                    </div>

                    {/* Enhanced */}
                    <div className="p-6 bg-emerald-500/5 space-y-4 relative">
                      <h4 className="text-sm font-semibold flex items-center gap-2 text-emerald-600 dark:text-emerald-500">
                        <Star className="h-4 w-4" /> STAR Enhanced
                      </h4>
                      <ul className="space-y-4">
                        {exp.enhancedBullets.map((bullet, i) => {
                          // Highlight action verbs (first word)
                          const words = bullet.split(' ')
                          const firstWord = words[0]
                          const rest = words.slice(1).join(' ')
                          
                          return (
                            <li key={i} className="flex gap-2 text-sm">
                              <span className="text-emerald-500 mt-0.5">•</span>
                              <span className="text-foreground leading-relaxed">
                                <strong className="text-emerald-700 dark:text-emerald-400 font-semibold">{firstWord}</strong> {rest}
                              </span>
                            </li>
                          )
                        })}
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

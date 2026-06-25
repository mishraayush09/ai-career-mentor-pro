'use client'

import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Loader2, Wand2, Copy, Check, ChevronRight, AlertCircle, Sparkles } from 'lucide-react'

interface SectionAnalysisResult {
  section: string
  currentContent: string
  analysis: string
  problems: string[]
  suggestions: string[]
  improvedVersion: string
}

interface RewriteResult {
  original: string
  rewritten: string
  changes: string[]
}

const SECTIONS = [
  { id: 'summary', label: 'Profile Summary' },
  { id: 'skills', label: 'Skills' },
  { id: 'experience', label: 'Work Experience' },
  { id: 'projects', label: 'Projects' },
  { id: 'education', label: 'Education' },
  { id: 'certifications', label: 'Certifications' },
  { id: 'achievements', label: 'Achievements' },
]

const REWRITE_ACTIONS = [
  { id: 'improve', label: 'Improve General Quality' },
  { id: 'professional', label: 'Make More Professional' },
  { id: 'action_verbs', label: 'Use Strong Action Verbs' },
  { id: 'shorten', label: 'Make Concise (Shorten)' },
  { id: 'expand', label: 'Add Detail (Expand)' },
  { id: 'grammar', label: 'Fix Grammar & Spelling' },
  { id: 'rewrite', label: 'Complete Rewrite' },
]

export function SectionAnalysisTab() {
  const [selectedSection, setSelectedSection] = useState<string>('summary')
  const [analyzing, setAnalyzing] = useState(false)
  const [rewriting, setRewriting] = useState(false)
  const [analysisResult, setAnalysisResult] = useState<SectionAnalysisResult | null>(null)
  const [rewriteResult, setRewriteResult] = useState<RewriteResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const handleAnalyze = async () => {
    setAnalyzing(true)
    setError(null)
    setRewriteResult(null)
    try {
      const response = await fetch('/api/resume/section-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ section: selectedSection }),
      })
      if (!response.ok) throw new Error('Analysis failed')
      const data = await response.json()
      if (data.error) throw new Error(data.error)
      setAnalysisResult(data)
    } catch (err: any) {
      setError(err.message || 'An error occurred during analysis.')
    } finally {
      setAnalyzing(false)
    }
  }

  const handleRewrite = async (actionId: string, contentToRewrite: string) => {
    setRewriting(true)
    setError(null)
    try {
      const response = await fetch('/api/resume/rewrite-section', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ section: selectedSection, action: actionId, content: contentToRewrite }),
      })
      if (!response.ok) throw new Error('Rewrite failed')
      const data = await response.json()
      if (data.error) throw new Error(data.error)
      setRewriteResult(data)
    } catch (err: any) {
      setError(err.message || 'An error occurred during rewrite.')
    } finally {
      setRewriting(false)
    }
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const currentLabel = SECTIONS.find((s) => s.id === selectedSection)?.label || ''

  return (
    <div className="space-y-6">
      {/* Controls */}
      <Card>
        <CardContent className="pt-6 flex flex-col sm:flex-row items-end gap-4">
          <div className="space-y-2 flex-1 w-full">
            <label className="text-sm font-medium">Select Section to Analyze</label>
            <Select value={selectedSection} onValueChange={(v) => { if (v) { setSelectedSection(v); setAnalysisResult(null); setRewriteResult(null); } }}>
              <SelectTrigger>
                <SelectValue placeholder="Select a section" />
              </SelectTrigger>
              <SelectContent>
                {SECTIONS.map((s) => (
                  <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button onClick={handleAnalyze} disabled={analyzing} className="w-full sm:w-auto">
            {analyzing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Wand2 className="mr-2 h-4 w-4" />}
            Analyze Section
          </Button>
        </CardContent>
      </Card>

      {error && (
        <div className="rounded-md bg-destructive/15 p-4 text-sm text-destructive flex items-center gap-2">
          <AlertCircle className="h-4 w-4" />
          {error}
        </div>
      )}

      {/* Results */}
      {analysisResult && (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Left Column: Analysis */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">{currentLabel} Analysis</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <h4 className="text-sm font-semibold">Current Content</h4>
                  <div className="p-3 bg-muted rounded-md text-sm whitespace-pre-wrap max-h-40 overflow-y-auto">
                    {analysisResult.currentContent}
                  </div>
                </div>
                
                <div className="space-y-2">
                  <h4 className="text-sm font-semibold text-primary">AI Assessment</h4>
                  <p className="text-sm text-muted-foreground">{analysisResult.analysis}</p>
                </div>

                {analysisResult.problems.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-sm font-semibold text-destructive">Issues Found</h4>
                    <ul className="text-sm space-y-1">
                      {analysisResult.problems.map((p, i) => (
                        <li key={i} className="flex gap-2 text-muted-foreground">
                          <span className="text-destructive">•</span> {p}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {analysisResult.suggestions.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-sm font-semibold text-emerald-500">Suggestions</h4>
                    <ul className="text-sm space-y-1">
                      {analysisResult.suggestions.map((s, i) => (
                        <li key={i} className="flex gap-2 text-muted-foreground">
                          <span className="text-emerald-500">•</span> {s}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Targeted Rewrite Tools</CardTitle>
                <CardDescription>Apply a specific writing style or fix to this section</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {REWRITE_ACTIONS.map((action) => (
                    <Button 
                      key={action.id} 
                      variant="outline" 
                      size="sm"
                      disabled={rewriting}
                      onClick={() => handleRewrite(action.id, analysisResult.currentContent)}
                    >
                      {action.label}
                    </Button>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right Column: Improved Version */}
          <div className="space-y-6">
            <Card className="h-full flex flex-col">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-lg text-primary flex items-center gap-2">
                  <Sparkles className="h-5 w-5" /> 
                  {rewriteResult ? 'Custom Rewritten Version' : 'AI Improved Version'}
                </CardTitle>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  onClick={() => copyToClipboard(rewriteResult ? rewriteResult.rewritten : analysisResult.improvedVersion)}
                  title="Copy to clipboard"
                >
                  {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                </Button>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col">
                {rewriting ? (
                  <div className="flex-1 flex flex-col items-center justify-center py-12 text-center text-muted-foreground">
                    <Loader2 className="h-8 w-8 animate-spin mb-4 text-primary" />
                    <p>Rewriting content...</p>
                  </div>
                ) : (
                  <>
                    <Textarea 
                      readOnly 
                      className="min-h-[250px] flex-1 resize-none bg-primary/5 focus-visible:ring-1 text-sm leading-relaxed"
                      value={rewriteResult ? rewriteResult.rewritten : analysisResult.improvedVersion}
                    />
                    
                    {rewriteResult && (
                      <div className="mt-4 space-y-2 p-4 bg-muted/50 rounded-lg border">
                        <h4 className="text-sm font-semibold flex items-center gap-2">
                          <ChevronRight className="h-4 w-4" /> Changes Applied
                        </h4>
                        <ul className="text-xs space-y-1 pl-6">
                          {rewriteResult.changes.map((c, i) => (
                            <li key={i} className="list-disc text-muted-foreground">{c}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                )}
              </CardContent>
              <CardFooter className="border-t bg-muted/20 pt-4">
                <p className="text-xs text-muted-foreground w-full text-center">
                  Review the changes carefully before updating your actual resume.
                </p>
              </CardFooter>
            </Card>
          </div>
        </div>
      )}
    </div>
  )
}

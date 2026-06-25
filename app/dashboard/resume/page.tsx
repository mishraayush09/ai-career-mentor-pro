'use client'

import {
  useState,
  useRef,
  useCallback,
  useEffect,
  type DragEvent,
  type ChangeEvent,
} from 'react'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { motion, AnimatePresence } from 'framer-motion'
import {
  UploadCloud,
  FileText,
  Mail,
  Phone,
  MapPin,
  Link2,
  Code2,
  GraduationCap,
  Briefcase,
  Award,
  FolderGit2,
  Cpu,
  Loader2,
  CheckCircle2,
  AlertCircle,
  X,
  RefreshCw,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import {
  ACCEPTED_EXTENSIONS,
  ACCEPTED_LABEL,
  MAX_FILE_SIZE_BYTES,
  formatFileSize,
  validateResumeFile,
  type ParsedProfile,
  type ResumeRecord,
} from '@/lib/resume'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { QualityAnalysisTab } from './components/quality-analysis-tab'
import { SectionAnalysisTab } from './components/section-analysis-tab'
import { ProjectAnalysisTab } from './components/project-analysis-tab'
import { ExperienceEnhancementTab } from './components/experience-enhancement-tab'
import { ResumeTemplatesTab } from './components/resume-templates-tab'
import { VersionHistoryTab } from './components/version-history-tab'
import { CareerSuggestionsTab } from './components/career-suggestions-tab'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type UploadPhase =
  | 'idle'
  | 'selected'
  | 'uploading'
  | 'processing'
  | 'done'
  | 'error'

const POLL_INTERVAL_MS  = 3_000   // how often to poll while status !== 'ready'
const POLL_MAX_ATTEMPTS = 40      // 40 × 3 s = 2 min max wait

// ---------------------------------------------------------------------------
// Page component
// ---------------------------------------------------------------------------

export default function ResumePage() {
  const [phase, setPhase]               = useState<UploadPhase>('idle')
  const [progress, setProgress]         = useState(0)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [validationError, setValidationError] = useState<string | null>(null)
  const [uploadError, setUploadError]   = useState<string | null>(null)
  const [isDragging, setIsDragging]     = useState(false)
  const [resume, setResume]             = useState<ResumeRecord | null>(null)
  const [expandedRoles, setExpandedRoles] = useState<Set<number>>(new Set())

  const fileInputRef   = useRef<HTMLInputElement>(null)
  const pollTimerRef   = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pollCountRef   = useRef(0)

  // On mount: load the most recent resume and start polling if not yet ready
  useEffect(() => {
    fetchLatestResume()
    return () => { if (pollTimerRef.current) clearTimeout(pollTimerRef.current) }
  }, [])

  // ── Polling ────────────────────────────────────────────────────────────────

  function schedulePoll(resumeId: string) {
    if (pollTimerRef.current) clearTimeout(pollTimerRef.current)
    pollCountRef.current = 0

    function tick() {
      pollCountRef.current++
      pollTimerRef.current = setTimeout(async () => {
        try {
          const res  = await fetch('/api/resume/list')
          if (!res.ok) return
          const json = await res.json()
          const latest: ResumeRecord | undefined = json.resumes?.[0]

          if (!latest || latest.id !== resumeId) return

          if (latest.status === 'ready') {
            setResume(latest)
            setPhase('done')
            return
          }

          if (latest.status === 'failed') {
            setResume(latest)
            setUploadError(latest.error_message ?? 'Processing failed. Please re-upload.')
            setPhase('error')
            return
          }

          // Still processing — continue unless we've hit the limit
          if (pollCountRef.current < POLL_MAX_ATTEMPTS) {
            tick()
          } else {
            setUploadError('Processing is taking longer than expected. Refresh to check progress.')
          }
        } catch {
          if (pollCountRef.current < POLL_MAX_ATTEMPTS) tick()
        }
      }, POLL_INTERVAL_MS)
    }

    tick()
  }

  async function fetchLatestResume() {
    try {
      const res  = await fetch('/api/resume/list')
      if (!res.ok) return
      const json = await res.json()
      const latest: ResumeRecord | undefined = json.resumes?.[0]
      if (!latest) return

      setResume(latest)
      if (latest.status === 'ready') {
        setPhase('done')
      } else if (latest.status === 'failed') {
        setUploadError(latest.error_message ?? 'Processing failed.')
        setPhase('error')
      } else {
        setPhase('processing')
        schedulePoll(latest.id)
      }
    } catch {
      // Non-critical
    }
  }

  // ── File selection ─────────────────────────────────────────────────────────

  function handleFileChosen(file: File) {
    setUploadError(null)
    const err = validateResumeFile(file)
    if (err) {
      setValidationError(err)
      setSelectedFile(null)
      setPhase('idle')
      return
    }
    setValidationError(null)
    setSelectedFile(file)
    setPhase('selected')
  }

  function handleInputChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) handleFileChosen(file)
    e.target.value = ''
  }

  // ── Drag-and-drop ──────────────────────────────────────────────────────────

  const handleDragOver = useCallback((e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault()
    setIsDragging(false)
  }, [])

  const handleDrop = useCallback((e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) handleFileChosen(file)
  }, [])  // eslint-disable-line react-hooks/exhaustive-deps

  // ── Upload ─────────────────────────────────────────────────────────────────

  async function handleUpload() {
    if (!selectedFile) return
    setPhase('uploading')
    setProgress(0)
    setUploadError(null)

    const formData = new FormData()
    formData.append('file', selectedFile)

    try {
      const result = await uploadWithProgress('/api/resume/upload', formData, setProgress)

      if (!result.ok) {
        const body = await result.json().catch(() => ({}))
        throw new Error((body as { error?: string }).error ?? `Server error ${result.status}`)
      }

      const json      = await result.json()
      const newResume = (json as { resume: ResumeRecord }).resume

      setResume(newResume)
      setProgress(100)
      setSelectedFile(null)
      setPhase('processing')
      schedulePoll(newResume.id)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Upload failed. Please try again.'
      setUploadError(message)
      setPhase('error')
    }
  }

  function handleClearSelection() {
    setSelectedFile(null)
    setValidationError(null)
    setUploadError(null)
    if (resume) {
      setPhase(resume.status === 'ready' ? 'done' : 'processing')
    } else {
      setPhase('idle')
    }
    setProgress(0)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  function handleReupload() {
    if (pollTimerRef.current) clearTimeout(pollTimerRef.current)
    setPhase('idle')
    setSelectedFile(null)
    setValidationError(null)
    setUploadError(null)
    setProgress(0)
    if (fileInputRef.current) fileInputRef.current.value = ''
    fileInputRef.current?.click()
  }

  function toggleRole(index: number) {
    setExpandedRoles((prev) => {
      const next = new Set(prev)
      next.has(index) ? next.delete(index) : next.add(index)
      return next
    })
  }

  // ── Derived values ─────────────────────────────────────────────────────────

  const profile       = resume?.parsed_profile ?? null
  const displayName   = profile?.name ?? resume?.original_filename?.replace(/\.[^.]+$/, '') ?? '—'
  const initials      = displayName
    .split(/[\s_\-]+/).filter(Boolean).slice(0, 2)
    .map((w: string) => w[0].toUpperCase()).join('')

  const isUploading   = phase === 'uploading'
  const isProcessing  = phase === 'processing'
  const showProfile   = (phase === 'done' || phase === 'processing') && resume !== null
  const showLoading   = isUploading || isProcessing

  const processingLabel =
    resume?.status === 'embedding' ? 'Generating embeddings…'
    : resume?.status === 'parsing' ? 'Extracting profile…'
    : isUploading                  ? 'Uploading resume…'
    : 'Processing resume…'

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-8 pb-16">
      <PageHeader
        title="Resume Analysis"
        description="Upload a PDF, DOCX, or TXT resume and we'll extract a complete candidate profile."
      />

      <div className="grid gap-6 lg:grid-cols-3">

        {/* ── Upload card ── */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle>Upload resume</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">

            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_EXTENSIONS}
              className="hidden"
              onChange={handleInputChange}
              aria-hidden="true"
            />

            {/* Drop zone */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              disabled={isUploading}
              className={[
                'flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors',
                isDragging
                  ? 'border-primary/70 bg-primary/5'
                  : 'border-border bg-muted/40 hover:border-primary/40 hover:bg-accent/40',
                isUploading ? 'pointer-events-none opacity-60' : '',
              ].join(' ')}
              aria-label="Upload resume — click or drag a file here"
            >
              <span className="flex size-12 items-center justify-center rounded-full bg-accent text-accent-foreground">
                <UploadCloud className="size-6" />
              </span>
              <span className="text-sm font-medium text-foreground">
                {isDragging ? 'Drop to upload' : 'Drop your resume here'}
              </span>
              <span className="text-xs text-muted-foreground">
                {ACCEPTED_LABEL} · max {formatFileSize(MAX_FILE_SIZE_BYTES)}
              </span>
            </button>

            {/* Validation error */}
            {validationError && (
              <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{validationError}</span>
              </div>
            )}

            {/* Upload / processing error */}
            {uploadError && (phase === 'error') && (
              <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span className="flex-1">{uploadError}</span>
              </div>
            )}

            {/* Selected file row */}
            {selectedFile && phase === 'selected' && (
              <div className="flex items-center gap-3 rounded-lg border border-border bg-card p-3">
                <FileText className="size-5 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">{selectedFile.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatFileSize(selectedFile.size)} · Ready to upload
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleClearSelection}
                  aria-label="Remove selected file"
                  className="flex size-6 items-center justify-center rounded text-muted-foreground hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              </div>
            )}

            {/* Uploading row + progress */}
            {isUploading && selectedFile && (
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-3 rounded-lg border border-border bg-card p-3">
                  <FileText className="size-5 shrink-0 text-primary" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">{selectedFile.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatFileSize(selectedFile.size)} · Uploading…
                    </p>
                  </div>
                  <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" />
                </div>
                <Progress value={progress} aria-label="Upload progress" />
              </div>
            )}

            {/* Stored resume row */}
            {resume && !isUploading && phase !== 'selected' && phase !== 'idle' && (
              <div className="flex items-center gap-3 rounded-lg border border-border bg-card p-3">
                <FileText className="size-5 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">
                    {resume.original_filename}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatFileSize(resume.file_size_bytes)} ·{' '}
                    {isProcessing
                      ? processingLabel
                      : new Date(resume.created_at).toLocaleDateString('en-IN', {
                          day: 'numeric', month: 'short', year: 'numeric',
                        })}
                  </p>
                </div>
                {isProcessing
                  ? <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" />
                  : <CheckCircle2 className="size-4 shrink-0 text-primary" />
                }
              </div>
            )}

            {/* Parsed metadata badges */}
            {resume && phase === 'done' && profile && (
              <div className="flex flex-wrap gap-1.5">
                {resume.page_count != null && (
                  <Badge variant="secondary">{resume.page_count} page{resume.page_count !== 1 ? 's' : ''}</Badge>
                )}
                {profile.experience_level && (
                  <Badge variant="secondary">{profile.experience_level}</Badge>
                )}
                {profile.total_years_experience != null && (
                  <Badge variant="secondary">{profile.total_years_experience} yrs exp</Badge>
                )}
                {profile.skills.length > 0 && (
                  <Badge variant="secondary">{profile.skills.length} skills</Badge>
                )}
                {profile.technologies && profile.technologies.length > 0 && (
                  <Badge variant="secondary">{profile.technologies.length} technologies</Badge>
                )}
              </div>
            )}

            {/* Action buttons */}
            {(phase === 'idle' || phase === 'error') && (
              <Button onClick={() => fileInputRef.current?.click()}>
                <UploadCloud className="size-4" />
                Choose file
              </Button>
            )}
            {phase === 'selected' && (
              <Button onClick={handleUpload}>
                <UploadCloud className="size-4" />
                Upload resume
              </Button>
            )}
            {isUploading && (
              <Button disabled>
                <Loader2 className="size-4 animate-spin" />
                Uploading… {progress}%
              </Button>
            )}
            {(phase === 'done' || isProcessing) && (
              <Button variant="outline" onClick={handleReupload}>
                <RefreshCw className="size-4" />
                Upload new resume
              </Button>
            )}
          </CardContent>
        </Card>

        {/* ── Right panel ── */}
        <div className="lg:col-span-2">
          <AnimatePresence mode="wait">

            {/* Empty */}
            {!showProfile && !showLoading && (
              <motion.div
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex h-full min-h-[320px] items-center justify-center rounded-xl border border-dashed border-border bg-card"
              >
                <div className="flex flex-col items-center gap-3 text-muted-foreground">
                  <UploadCloud className="size-10 text-border" />
                  <p className="text-sm">Upload a resume to see your profile here.</p>
                </div>
              </motion.div>
            )}

            {/* Loading */}
            {showLoading && (
              <motion.div
                key="loading"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex h-full min-h-[320px] items-center justify-center rounded-xl border border-border bg-card"
              >
                <div className="flex flex-col items-center gap-3 text-muted-foreground">
                  <Loader2 className="size-8 animate-spin text-primary" />
                  <p className="text-sm">{processingLabel}</p>
                  <p className="text-xs text-muted-foreground/60">
                    {isProcessing ? 'This usually takes 10–20 seconds.' : ''}
                  </p>
                </div>
              </motion.div>
            )}

            {/* Profile */}
            {showProfile && (
              <motion.div
                key="profile"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex flex-col gap-6"
              >
                {/* Identity */}
                <Card>
                  <CardContent className="flex flex-col gap-5 pt-6 sm:flex-row sm:items-start">
                    <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-primary text-xl font-bold text-primary-foreground">
                      {initials}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-xl font-bold text-foreground">{displayName}</h2>
                        {isProcessing && (
                          <Badge variant="secondary" className="gap-1">
                            <Loader2 className="size-3 animate-spin" />
                            Analysing
                          </Badge>
                        )}
                        {profile?.experience_level && (
                          <Badge>{profile.experience_level}</Badge>
                        )}
                      </div>

                      {profile ? (
                        <>
                          {(profile.email || profile.phone || profile.location) && (
                            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                              {profile.email && (
                                <span className="flex items-center gap-1.5">
                                  <Mail className="size-3.5" />{profile.email}
                                </span>
                              )}
                              {profile.phone && (
                                <span className="flex items-center gap-1.5">
                                  <Phone className="size-3.5" />{profile.phone}
                                </span>
                              )}
                              {profile.location && (
                                <span className="flex items-center gap-1.5">
                                  <MapPin className="size-3.5" />{profile.location}
                                </span>
                              )}
                            </div>
                          )}

                          {(profile.linkedin_url || profile.github_url) && (
                            <div className="mt-2 flex flex-wrap gap-3">
                              {profile.linkedin_url && (
                                <a
                                  href={profile.linkedin_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex items-center gap-1 text-xs text-primary hover:underline"
                                >
                                  <Link2 className="size-3.5" />LinkedIn
                                </a>
                              )}
                              {profile.github_url && (
                                <a
                                  href={profile.github_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex items-center gap-1 text-xs text-primary hover:underline"
                                >
                                  <Code2 className="size-3.5" />GitHub
                                </a>
                              )}
                            </div>
                          )}

                          {profile.summary && (
                            <p className="mt-3 text-sm text-muted-foreground leading-relaxed">
                              {profile.summary}
                            </p>
                          )}
                        </>
                      ) : (
                        <p className="mt-1 text-sm text-muted-foreground">
                          {resume?.original_filename} · profile extraction in progress…
                        </p>
                      )}
                    </div>
                  </CardContent>
                </Card>

                {profile ? (
                  <>
                    {/* Experience */}
                    {profile.experience.length > 0 && (
                      <Card>
                        <CardHeader>
                          <CardTitle className="flex items-center gap-2 text-sm">
                            <Briefcase className="size-4 text-primary" />
                            Experience
                            {profile.total_years_experience != null && (
                              <span className="ml-auto text-xs font-normal text-muted-foreground">
                                {profile.total_years_experience} yrs total
                              </span>
                            )}
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-4">
                          {profile.experience.map((x, i) => {
                            const expanded  = expandedRoles.has(i)
                            const hasBullets = x.bullets && x.bullets.length > 0
                            return (
                              <div key={i} className="flex flex-col gap-1">
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <p className="text-sm font-semibold text-foreground">
                                      {x.role}
                                      {x.company && (
                                        <span className="font-normal text-muted-foreground"> · {x.company}</span>
                                      )}
                                    </p>
                                    <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                                      {x.period   && <span>{x.period}</span>}
                                      {x.location && (
                                        <span className="flex items-center gap-1">
                                          <MapPin className="size-3" />{x.location}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  {hasBullets && (
                                    <button
                                      type="button"
                                      onClick={() => toggleRole(i)}
                                      className="mt-0.5 flex shrink-0 items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                                    >
                                      {expanded
                                        ? <ChevronUp className="size-3.5" />
                                        : <ChevronDown className="size-3.5" />}
                                      {expanded ? 'Less' : 'More'}
                                    </button>
                                  )}
                                </div>
                                {x.summary && (
                                  <p className="text-sm text-muted-foreground">{x.summary}</p>
                                )}
                                {hasBullets && expanded && (
                                  <ul className="mt-1 flex flex-col gap-1 pl-4">
                                    {x.bullets!.map((b, bi) => (
                                      <li key={bi} className="list-disc text-sm text-muted-foreground">
                                        {b}
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </div>
                            )
                          })}
                        </CardContent>
                      </Card>
                    )}

                    <div className="grid gap-6 sm:grid-cols-2">
                      {/* Education */}
                      {profile.education.length > 0 && (
                        <ProfileSection icon={GraduationCap} title="Education">
                          {profile.education.map((e, i) => (
                            <div key={i}>
                              <p className="text-sm font-medium text-foreground">{e.degree}</p>
                              <p className="text-xs text-muted-foreground">
                                {e.school}{e.year ? ` · ${e.year}` : ''}
                              </p>
                            </div>
                          ))}
                        </ProfileSection>
                      )}

                      {/* Certifications */}
                      {profile.certifications.length > 0 && (
                        <ProfileSection icon={Award} title="Certifications">
                          {profile.certifications.map((c) => (
                            <p key={c} className="text-sm text-foreground">{c}</p>
                          ))}
                        </ProfileSection>
                      )}

                      {/* Projects */}
                      {profile.projects.length > 0 && (
                        <ProfileSection icon={FolderGit2} title="Projects" className="sm:col-span-2">
                          <div className="flex flex-wrap gap-2">
                            {profile.projects.map((p) => (
                              <Badge key={p} variant="secondary">{p}</Badge>
                            ))}
                          </div>
                        </ProfileSection>
                      )}
                    </div>

                    {/* Skills */}
                    {profile.skills.length > 0 && (
                      <Card>
                        <CardHeader>
                          <CardTitle className="flex items-center gap-2 text-sm">
                            <Award className="size-4 text-primary" />
                            Skills
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="flex flex-wrap gap-2">
                          {profile.skills.map((s) => (
                            <Badge key={s}>{s}</Badge>
                          ))}
                        </CardContent>
                      </Card>
                    )}

                    {/* Technologies */}
                    {profile.technologies && profile.technologies.length > 0 && (
                      <Card>
                        <CardHeader>
                          <CardTitle className="flex items-center gap-2 text-sm">
                            <Cpu className="size-4 text-primary" />
                            Technologies & Tools
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="flex flex-wrap gap-2">
                          {profile.technologies.map((t) => (
                            <Badge key={t} variant="outline">{t}</Badge>
                          ))}
                        </CardContent>
                      </Card>
                    )}
                  </>
                ) : (
                  /* Skeleton placeholders while parsing */
                  <div className="grid gap-6 sm:grid-cols-2">
                    {['Experience', 'Education', 'Skills', 'Technologies'].map((title) => (
                      <Card
                        key={title}
                        className={title === 'Experience' || title === 'Skills' ? 'sm:col-span-2' : ''}
                      >
                        <CardHeader>
                          <CardTitle className="text-sm text-muted-foreground">{title}</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="flex flex-col gap-2">
                            {[45, 65, 50].map((w, i) => (
                              <div
                                key={i}
                                className="h-3 animate-pulse rounded-full bg-muted"
                                style={{ width: `${w}%` }}
                              />
                            ))}
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </motion.div>
            )}

          </AnimatePresence>
        </div>

      </div>

      {/* ── AI Features Tabs (Only shown when profile is ready) ── */}
      {showProfile && profile && (
        <div className="mt-8 border-t pt-8">
          <Tabs defaultValue="quality" className="w-full">
            <TabsList className="w-full justify-start overflow-x-auto rounded-none border-b bg-transparent p-0 mb-6 flex-nowrap hide-scrollbar">
              <TabsTrigger value="quality" className="data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none border-b-2 border-transparent rounded-none px-6 py-3 font-semibold whitespace-nowrap">Quality Analysis</TabsTrigger>
              <TabsTrigger value="section" className="data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none border-b-2 border-transparent rounded-none px-6 py-3 font-semibold whitespace-nowrap">Section Analysis</TabsTrigger>
              <TabsTrigger value="projects" className="data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none border-b-2 border-transparent rounded-none px-6 py-3 font-semibold whitespace-nowrap">Projects</TabsTrigger>
              <TabsTrigger value="experience" className="data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none border-b-2 border-transparent rounded-none px-6 py-3 font-semibold whitespace-nowrap">Experience (STAR)</TabsTrigger>
              <TabsTrigger value="career" className="data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none border-b-2 border-transparent rounded-none px-6 py-3 font-semibold whitespace-nowrap">Career AI</TabsTrigger>
              <TabsTrigger value="templates" className="data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none border-b-2 border-transparent rounded-none px-6 py-3 font-semibold whitespace-nowrap">Templates & Export</TabsTrigger>
              <TabsTrigger value="versions" className="data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none border-b-2 border-transparent rounded-none px-6 py-3 font-semibold whitespace-nowrap">Version History</TabsTrigger>
            </TabsList>
            
            <div className="min-h-[500px]">
              <TabsContent value="quality" className="focus-visible:outline-none mt-0">
                <QualityAnalysisTab />
              </TabsContent>
              
              <TabsContent value="section" className="focus-visible:outline-none mt-0">
                <SectionAnalysisTab />
              </TabsContent>
              
              <TabsContent value="projects" className="focus-visible:outline-none mt-0">
                <ProjectAnalysisTab />
              </TabsContent>
              
              <TabsContent value="experience" className="focus-visible:outline-none mt-0">
                <ExperienceEnhancementTab />
              </TabsContent>

              <TabsContent value="career" className="focus-visible:outline-none mt-0">
                <CareerSuggestionsTab onProfileUpdate={(p) => setResume(prev => prev ? { ...prev, parsed_profile: p as any } : null)} />
              </TabsContent>
              
              <TabsContent value="templates" className="focus-visible:outline-none mt-0">
                <ResumeTemplatesTab profile={profile} />
              </TabsContent>
              
              <TabsContent value="versions" className="focus-visible:outline-none mt-0">
                <VersionHistoryTab currentProfile={profile} onRestore={(p) => setResume(prev => prev ? { ...prev, parsed_profile: p as any } : null)} />
              </TabsContent>
            </div>
          </Tabs>
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// ProfileSection helper
// ---------------------------------------------------------------------------

function ProfileSection({
  icon: Icon,
  title,
  children,
  className,
}: {
  icon: typeof Mail
  title: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sm">
          <Icon className="size-4 text-primary" />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">{children}</CardContent>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// uploadWithProgress — XHR wrapper for real byte-level progress events
// ---------------------------------------------------------------------------

function uploadWithProgress(
  url: string,
  formData: FormData,
  onProgress: (pct: number) => void
): Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()

    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100))
    })

    xhr.addEventListener('load', () => {
      const text = xhr.responseText
      resolve({
        ok:     xhr.status >= 200 && xhr.status < 300,
        status: xhr.status,
        json:   () => {
          try   { return Promise.resolve(JSON.parse(text)) }
          catch { return Promise.reject(new Error('Invalid JSON response')) }
        },
      })
    })

    xhr.addEventListener('error',   () => reject(new Error('Network error during upload.')))
    xhr.addEventListener('abort',   () => reject(new Error('Upload was cancelled.')))
    xhr.addEventListener('timeout', () => reject(new Error('Upload timed out.')))

    xhr.timeout = 120_000
    xhr.open('POST', url)
    xhr.send(formData)
  })
}

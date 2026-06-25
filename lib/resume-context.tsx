'use client'

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from 'react'
import type { ParsedProfile, ResumeRecord } from '@/lib/resume'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface ResumeProfileState {
  /** The full resume row from the database */
  resume: ResumeRecord | null
  /** Shortcut to resume.parsed_profile (typed) */
  profile: ParsedProfile | null
  /** True while the initial fetch is in flight */
  loading: boolean
  /** Error message if the fetch fails */
  error: string | null
  /** Whether the user has a resume ready (convenience boolean) */
  hasResume: boolean
  /** Re-fetch from the server (e.g. after a new upload) */
  refetch: () => Promise<void>
}

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------

const ResumeProfileContext = createContext<ResumeProfileState | null>(null)

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------

export function ResumeProfileProvider({ children }: { children: ReactNode }) {
  const [resume, setResume] = useState<ResumeRecord | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchResume = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/resume/list')
      if (!res.ok) {
        // 401 is normal when not logged in — don't treat as error
        if (res.status !== 401) {
          setError('Failed to load resume data.')
        }
        setResume(null)
        return
      }
      const json = await res.json()
      const latest: ResumeRecord | undefined = json.resumes?.[0]

      if (latest && latest.status === 'ready') {
        setResume(latest)
      } else {
        setResume(latest ?? null)
      }
    } catch {
      setError('Failed to load resume data.')
      setResume(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchResume()
  }, [fetchResume])

  const profile = (resume?.parsed_profile as unknown as ParsedProfile) ?? null
  const hasResume = resume !== null && resume.status === 'ready' && profile !== null

  return (
    <ResumeProfileContext.Provider
      value={{ resume, profile, loading, error, hasResume, refetch: fetchResume }}
    >
      {children}
    </ResumeProfileContext.Provider>
  )
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export function useResumeProfile(): ResumeProfileState {
  const ctx = useContext(ResumeProfileContext)
  if (!ctx) {
    throw new Error('useResumeProfile must be used within a <ResumeProfileProvider>')
  }
  return ctx
}

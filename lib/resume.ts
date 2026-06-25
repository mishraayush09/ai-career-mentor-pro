// ─────────────────────────────────────────────────────────────────────────────
// lib/resume.ts
// Shared constants, types, and pure helpers for resume upload.
// Imported by the API route (server) and the page component (client).
// ─────────────────────────────────────────────────────────────────────────────

// ---------------------------------------------------------------------------
// Accepted file types
// ---------------------------------------------------------------------------

export const ACCEPTED_MIME_TYPES: Record<string, string> = {
  'application/pdf': 'PDF',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'DOCX',
  'text/plain': 'TXT',
}

// Extensions shown in the file-input accept attribute
export const ACCEPTED_EXTENSIONS = '.pdf,.docx,.txt'

// Human-readable label for UI
export const ACCEPTED_LABEL = 'PDF, DOCX, or TXT'

// ---------------------------------------------------------------------------
// File size limit: 10 MB (matches the storage bucket policy in migration 06)
// ---------------------------------------------------------------------------
export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024 // 10 MB

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

// ---------------------------------------------------------------------------
// Client-side validation (runs before the upload request is sent)
// Returns a human-readable error string, or null if valid.
// ---------------------------------------------------------------------------
export function validateResumeFile(file: File): string | null {
  if (!Object.keys(ACCEPTED_MIME_TYPES).includes(file.type)) {
    // Fall back to extension check for browsers that mis-report MIME types
    const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
    if (!['pdf', 'docx', 'txt'].includes(ext)) {
      return `Unsupported file type. Please upload a ${ACCEPTED_LABEL} file.`
    }
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return `File is too large (${formatFileSize(file.size)}). Maximum size is ${formatFileSize(MAX_FILE_SIZE_BYTES)}.`
  }

  if (file.size === 0) {
    return 'The selected file is empty.'
  }

  return null
}

// ---------------------------------------------------------------------------
// Derive MIME type from filename extension when the browser reports a generic
// or empty MIME (common with .docx on some systems)
// ---------------------------------------------------------------------------
export function normaliseMimeType(file: File): string {
  if (file.type && Object.keys(ACCEPTED_MIME_TYPES).includes(file.type)) {
    return file.type
  }
  const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
  const extMap: Record<string, string> = {
    pdf:  'application/pdf',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    txt:  'text/plain',
  }
  return extMap[ext] ?? file.type ?? 'application/octet-stream'
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type ResumeStatus = 'pending' | 'parsing' | 'embedding' | 'ready' | 'failed'

export interface ParsedEducation {
  degree: string
  school: string
  year?:  string
}

export interface ParsedExperience {
  role:      string
  company:   string
  period?:   string
  location?: string
  summary?:  string
  /** Key achievement bullet points extracted from the role */
  bullets?:  string[]
}

export interface ParsedProfile {
  name?:          string
  email?:         string
  phone?:         string
  location?:      string
  summary?:       string
  linkedin_url?:  string
  github_url?:    string
  /** Hard technical skills only — no soft skills */
  skills:         string[]
  /** Broader technology list including frameworks, tools, platforms */
  technologies:   string[]
  experience:     ParsedExperience[]
  education:      ParsedEducation[]
  certifications: string[]
  projects:       string[]
  /** Inferred seniority: "Junior" | "Mid" | "Senior" | "Lead" | "Principal" */
  experience_level?:       string
  /** Sum of non-overlapping work periods in years */
  total_years_experience?: number
}

export interface ResumeRecord {
  id:                string
  user_id:           string
  storage_path:      string
  original_filename: string
  file_size_bytes:   number
  mime_type:         string
  status:            ResumeStatus
  error_message:     string | null
  parsed_profile:    ParsedProfile | null
  ats_score:         number | null
  /** Set by the process route after PDF text extraction */
  page_count:        number | null
  created_at:        string
  updated_at:        string
}

// Shape returned by the upload API route
export interface UploadResult {
  resume: ResumeRecord
}

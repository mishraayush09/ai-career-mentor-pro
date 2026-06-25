// ─────────────────────────────────────────────────────────────────────────────
// lib/resume-processor.ts
// Server-only. Text extraction + cleaning + AI-powered structured parsing.
//
// Exported API:
//   extractText(buffer, mimeType, filename)  — bytes → raw text + pageCount
//   cleanText(raw)                           — strip artefacts, normalise
//   extractAndClean(buffer, mimeType, name)  — extractText + cleanText combined
//   parseWithAI(cleanedText)                 — Groq → structured ParsedProfile
//   chunkText(cleanedText, filename)         — split into RAG chunks
//   processResume(buffer, mimeType, name)    — full pipeline (all steps)
//
// Only imported by server-side API routes. Never bundled to the browser.
// ─────────────────────────────────────────────────────────────────────────────

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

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
  name?:                   string
  email?:                  string
  phone?:                  string
  location?:               string
  summary?:                string
  linkedin_url?:           string
  github_url?:             string
  /** Hard technical skills only — no soft skills */
  skills:                  string[]
  /** Broader technology list: tools, frameworks, platforms, cloud services */
  technologies:            string[]
  experience:              ParsedExperience[]
  education:               ParsedEducation[]
  certifications:          string[]
  projects:                string[]
  /** Inferred: "Junior" | "Mid" | "Senior" | "Lead" | "Principal" */
  experience_level?:       string
  /** Sum of non-overlapping work periods in years */
  total_years_experience?: number
}

export interface ResumeChunk {
  chunk_index:   number
  content:       string
  token_count:   number
  section_label: string | null
  metadata:      Record<string, unknown>
}

/** Result of text extraction + cleaning only (no AI) */
export interface ExtractionResult {
  raw_text:   string
  page_count: number
}

/** Result of the full pipeline (extraction + AI parse + chunking) */
export interface ProcessingResult extends ExtractionResult {
  parsed_profile: ParsedProfile
  chunks:         ResumeChunk[]
}

// ---------------------------------------------------------------------------
// 1. Text extraction — PDF / DOCX / TXT
// ---------------------------------------------------------------------------

export async function extractText(
  buffer: Buffer,
  mimeType: string,
  filename: string
): Promise<{ text: string; pageCount: number }> {
  const ext = filename.split('.').pop()?.toLowerCase() ?? ''

  // ── PDF ────────────────────────────────────────────────────────────────────
  if (mimeType === 'application/pdf' || ext === 'pdf') {
    // Dynamic import prevents Next.js from bundling pdf-parse's test fixtures
    // and avoids edge-runtime incompatibilities.
    const pdfParse = (await import('pdf-parse')).default
    const result   = await pdfParse(buffer)
    return {
      text:      result.text,
      pageCount: result.numpages,
    }
  }

  // ── DOCX ───────────────────────────────────────────────────────────────────
  if (
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    ext === 'docx'
  ) {
    const mammoth   = await import('mammoth')
    const result    = await mammoth.extractRawText({ buffer })
    // DOCX has no native page count — estimate at 400 words per page
    const wordCount = result.value.split(/\s+/).filter(Boolean).length
    return {
      text:      result.value,
      pageCount: Math.max(1, Math.ceil(wordCount / 400)),
    }
  }

  // ── TXT ────────────────────────────────────────────────────────────────────
  if (mimeType === 'text/plain' || ext === 'txt') {
    const text      = buffer.toString('utf-8')
    const wordCount = text.split(/\s+/).filter(Boolean).length
    return {
      text,
      pageCount: Math.max(1, Math.ceil(wordCount / 400)),
    }
  }

  throw new Error(
    'Only PDF, DOCX, and TXT files are supported.'
  )
}

// ---------------------------------------------------------------------------
// 2. Text cleaning
// Strips extraction artefacts while preserving structure signals (blank lines,
// section headings) that the AI parser relies on for segmentation.
// ---------------------------------------------------------------------------

export function cleanText(raw: string): string {
  return raw
    // Normalise line endings
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    // Remove non-printable control characters (keep \n and \t)
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    // Collapse runs of spaces/tabs to a single space (preserve newlines)
    .replace(/[ \t]+/g, ' ')
    // Strip trailing whitespace from each line
    .replace(/ +$/gm, '')
    // Strip leading whitespace from each line (PDF indentation artefacts)
    .replace(/^ +/gm, '')
    // Collapse 3+ consecutive blank lines to exactly 2
    .replace(/\n{3,}/g, '\n\n')
    // Remove lone page numbers on their own line
    .replace(/^\d+\s*$/gm, '')
    // Remove "Page N of M" headers/footers
    .replace(/^(Page|PAGE)\s+\d+.*$/gm, '')
    // Remove bare URLs on their own line (common PDF header/footer artefacts)
    .replace(/^https?:\/\/\S+$/gm, '')
    // Decode common PDF ligature characters
    .replace(/ﬁ/g, 'fi').replace(/ﬂ/g, 'fl')
    .replace(/ﬀ/g, 'ff').replace(/ﬃ/g, 'ffi').replace(/ﬄ/g, 'ffl')
    // Strip zero-width characters and BOM
    .replace(/[\uFEFF\u200B\u200C\u200D\u00AD]/g, '')
    // Remove decorative divider lines (4+ repeated hyphens/underscores/equals)
    .replace(/^[-_=*]{4,}\s*$/gm, '')
    .trim()
}

// ---------------------------------------------------------------------------
// 3. Combined extract + clean
// Exported separately so the process route can persist text before
// attempting AI parsing — decoupling extraction from AI failure.
// ---------------------------------------------------------------------------

export async function extractAndClean(
  buffer: Buffer,
  mimeType: string,
  filename: string
): Promise<ExtractionResult> {
  const { text: rawText, pageCount } = await extractText(buffer, mimeType, filename)

  if (!rawText || rawText.trim().length < 20) {
    throw new Error(
      'Could not extract readable text from this file. ' +
      'If it is a scanned PDF, please upload a text-based version.'
    )
  }

  const cleaned = cleanText(rawText)

  if (cleaned.length < 20) {
    throw new Error(
      'The file appears to contain only images or non-selectable text. ' +
      'Please upload a text-based PDF or DOCX file.'
    )
  }

  return { raw_text: cleaned, page_count: pageCount }
}

// ---------------------------------------------------------------------------
// 4. AI-powered structured extraction — skills, education, experience, etc.
//    Uses Groq (llama-3.3-70b-versatile).
// ---------------------------------------------------------------------------

const EXTRACTION_SYSTEM_PROMPT = `You are a precise resume parser. Extract structured data from the resume text provided.

Return ONLY a valid JSON object matching this exact schema. No markdown, no explanation, no preamble.

{
  "name": "string or null",
  "email": "string or null",
  "phone": "string or null",
  "location": "string or null",
  "summary": "string or null — professional summary/objective section verbatim or condensed",
  "linkedin_url": "string or null — full LinkedIn URL if present",
  "github_url": "string or null — full GitHub URL if present",
  "skills": ["array of hard technical skills only — no soft skills like 'communication' or 'teamwork'"],
  "technologies": ["array of all technical tools, frameworks, platforms, languages, cloud services — broader than skills"],
  "experience": [
    {
      "role": "job title",
      "company": "company name",
      "period": "date range as written e.g. 'Jan 2021 — Present'",
      "location": "city/country or Remote if present",
      "summary": "1-2 sentence summary of the role",
      "bullets": ["array of key achievement bullets from the role"]
    }
  ],
  "education": [
    {
      "degree": "full degree name e.g. B.Tech Computer Science",
      "school": "institution name",
      "year": "graduation year or date range"
    }
  ],
  "certifications": ["array of certification names exactly as written"],
  "projects": ["array of project names or titles — include tech stack in parens if mentioned"],
  "experience_level": "one of: Junior | Mid | Senior | Lead | Principal — infer from years and roles",
  "total_years_experience": number_or_null
}

Rules:
- skills: programming languages, databases, frameworks, methodologies. Maximum 30 items.
- technologies: wider set — all tools, IDEs, cloud platforms, APIs. Maximum 50 items.
- Do not duplicate between skills and technologies.
- experience_level: < 2 yrs = Junior, 2-5 = Mid, 5-9 = Senior, 9-14 = Lead, 15+ = Principal.
- total_years_experience: sum of non-overlapping work periods. Null if unclear.
- For any field you cannot find, use null (scalars) or [] (arrays).
- Return only the JSON — no backticks, no "json" prefix, no surrounding text.`

export async function parseWithAI(cleanedText: string): Promise<ParsedProfile> {
  const apiKey = process.env.GROQ_API_KEY
  if (!apiKey) {
    throw new Error(
      'GROQ_API_KEY is not set. Add it to .env.local to enable AI resume parsing.'
    )
  }

  // Truncate to ~12 000 chars — well within context window for any resume
  const truncated = cleanedText.slice(0, 12_000)

  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      max_tokens: 2048,
      messages: [
        { role: 'system', content: EXTRACTION_SYSTEM_PROMPT },
        { role: 'user',   content: `Parse this resume:\n\n${truncated}` },
      ],
    }),
  })

  if (!response.ok) {
    const errText = await response.text()
    throw new Error(`Groq API error (${response.status}): ${errText.slice(0, 200)}`)
  }

  const data = await response.json()
  const raw  = (data.choices?.[0]?.message?.content ?? '').trim()

  // Strip any accidental markdown fences the model may emit
  const json = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim()

  let parsed: Record<string, unknown>
  try {
    parsed = JSON.parse(json)
  } catch {
    throw new Error(`AI returned invalid JSON. First 300 chars: ${raw.slice(0, 300)}`)
  }

  return coerceParsedProfile(parsed)
}

// Safely coerce the raw AI JSON into a typed ParsedProfile
function coerceParsedProfile(raw: Record<string, unknown>): ParsedProfile {
  function str(v: unknown): string | undefined {
    return typeof v === 'string' && v.trim() ? v.trim() : undefined
  }
  function strArr(v: unknown): string[] {
    if (!Array.isArray(v)) return []
    return v
      .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
      .map((x) => x.trim())
  }

  const experience: ParsedExperience[] = Array.isArray(raw.experience)
    ? raw.experience
        .filter((e): e is Record<string, unknown> => typeof e === 'object' && e !== null)
        .map((e) => ({
          role:     str(e.role)    ?? 'Unknown Role',
          company:  str(e.company) ?? 'Unknown Company',
          period:   str(e.period),
          location: str(e.location),
          summary:  str(e.summary),
          bullets:  strArr(e.bullets),
        }))
    : []

  const education: ParsedEducation[] = Array.isArray(raw.education)
    ? raw.education
        .filter((e): e is Record<string, unknown> => typeof e === 'object' && e !== null)
        .map((e) => ({
          degree: str(e.degree) ?? 'Unknown Degree',
          school: str(e.school) ?? 'Unknown School',
          year:   str(e.year),
        }))
    : []

  return {
    name:                   str(raw.name),
    email:                  str(raw.email),
    phone:                  str(raw.phone),
    location:               str(raw.location),
    summary:                str(raw.summary),
    linkedin_url:           str(raw.linkedin_url),
    github_url:             str(raw.github_url),
    skills:                 strArr(raw.skills).slice(0, 30),
    technologies:           strArr(raw.technologies).slice(0, 50),
    experience,
    education,
    certifications:         strArr(raw.certifications),
    projects:               strArr(raw.projects),
    experience_level:       str(raw.experience_level),
    total_years_experience: typeof raw.total_years_experience === 'number'
                              ? raw.total_years_experience
                              : undefined,
  }
}

// ---------------------------------------------------------------------------
// 5. Chunking for RAG
// Target: ~512 tokens (~400 words) per chunk with ~50-word overlap.
// ---------------------------------------------------------------------------

const TARGET_WORDS  = 400
const OVERLAP_WORDS = 50

function estimateTokens(text: string): number {
  return Math.ceil(text.split(/\s+/).filter(Boolean).length / 0.75)
}

const SECTION_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'summary',        regex: /^(SUMMARY|OBJECTIVE|PROFILE|ABOUT ME?|PROFESSIONAL SUMMARY)/im },
  { label: 'experience',     regex: /^(EXPERIENCE|WORK EXPERIENCE|EMPLOYMENT|PROFESSIONAL EXPERIENCE|WORK HISTORY)/im },
  { label: 'education',      regex: /^(EDUCATION|ACADEMIC|QUALIFICATIONS)/im },
  { label: 'skills',         regex: /^(SKILLS|TECHNICAL SKILLS|CORE COMPETENCIES|COMPETENCIES|KEY SKILLS)/im },
  { label: 'certifications', regex: /^(CERTIFICATIONS?|CERTIFICATES?|CREDENTIALS?|LICENSES?)/im },
  { label: 'projects',       regex: /^(PROJECTS?|PERSONAL PROJECTS?|NOTABLE PROJECTS?|KEY PROJECTS?)/im },
  { label: 'publications',   regex: /^(PUBLICATIONS?|RESEARCH|PAPERS?)/im },
  { label: 'awards',         regex: /^(AWARDS?|HONOURS?|HONORS?|ACHIEVEMENTS?|RECOGNITION)/im },
  { label: 'languages',      regex: /^(LANGUAGES?|SPOKEN LANGUAGES?)/im },
  { label: 'interests',      regex: /^(INTERESTS?|HOBBIES|EXTRACURRICULAR)/im },
]

function detectSectionLabel(text: string): string | null {
  for (const { label, regex } of SECTION_PATTERNS) {
    if (regex.test(text)) return label
  }
  return null
}

export function chunkText(cleanedText: string, resumeFilename: string): ResumeChunk[] {
  const words  = cleanedText.split(/\s+/).filter(Boolean)
  const chunks: ResumeChunk[] = []
  let   index  = 0
  let   start  = 0

  while (start < words.length) {
    const end        = Math.min(start + TARGET_WORDS, words.length)
    const chunkWords = words.slice(Math.max(0, start - OVERLAP_WORDS), end)
    const content    = chunkWords.join(' ')

    if (content.trim().length > 0) {
      chunks.push({
        chunk_index:   index,
        content,
        token_count:   estimateTokens(content),
        section_label: detectSectionLabel(content),
        metadata: {
          filename:    resumeFilename,
          word_start:  Math.max(0, start - OVERLAP_WORDS),
          word_end:    end,
          has_overlap: start > 0,
        },
      })
      index++
    }

    start = end
  }

  return chunks
}

// ---------------------------------------------------------------------------
// 6. Full pipeline orchestrator
//    Note: the process route calls extractAndClean + parseWithAI + chunkText
//    independently to persist text before AI runs. This function is a
//    convenience wrapper for cases where all steps should succeed together.
// ---------------------------------------------------------------------------

export async function processResume(
  buffer: Buffer,
  mimeType: string,
  filename: string
): Promise<ProcessingResult> {
  const { raw_text: cleaned, page_count: pageCount } =
    await extractAndClean(buffer, mimeType, filename)

  const parsedProfile = await parseWithAI(cleaned)
  const chunks        = chunkText(cleaned, filename)

  return {
    raw_text:       cleaned,
    page_count:     pageCount,
    parsed_profile: parsedProfile,
    chunks,
  }
}

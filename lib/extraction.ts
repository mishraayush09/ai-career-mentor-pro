// lib/extraction.ts
// Server-only helpers.
// Converts a raw ParsedProfile (from the AI) into:
//   - ExtractionRecord   — maps 1:1 to resume_extractions columns (flat arrays + JSONB)
//   - EnrichmentData     — structured objects for projects, certifications, technologies
//
// buildExtractionRecord() produces both in one call.
// No I/O — fully testable in isolation.

import type { ParsedProfile, ParsedEducation, ParsedExperience } from '@/lib/resume-processor'

// ---------------------------------------------------------------------------
// Enrichment types — structured objects stored in resume_extractions.enrichment
// ---------------------------------------------------------------------------

export type TechnologyCategory =
  | 'language'
  | 'framework'
  | 'platform'
  | 'tool'
  | 'database'
  | 'cloud'
  | 'other'

export type TechnologyProficiency =
  | 'beginner'
  | 'intermediate'
  | 'advanced'
  | 'expert'

export interface EnrichedTechnology {
  name:         string
  category:     TechnologyCategory
  /** Inferred from context: how prominent/central is this technology? */
  proficiency:  TechnologyProficiency
}

export interface EnrichedCertification {
  name:           string
  /** Issuing body extracted from parenthetical or common patterns */
  issuer:         string | null
  /** Date string as written */
  date:           string | null
  credential_id:  string | null
  url:            string | null
}

export interface EnrichedProject {
  title:        string
  /** Technologies mentioned in the project title (in parens or after dash) */
  technologies: string[]
  description:  string | null
  url:          string | null
}

export interface EnrichmentData {
  projects:       EnrichedProject[]
  certifications: EnrichedCertification[]
  technologies:   EnrichedTechnology[]
}

// ---------------------------------------------------------------------------
// Full extraction record — maps to all columns in resume_extractions
// ---------------------------------------------------------------------------

export interface ExtractionRecord {
  /** Hard technical skills only — no soft skills (max 30) */
  skills:                  string[]
  /** Broader flat technology list: tools, platforms, cloud services (max 50) */
  technologies:            string[]
  education:               ParsedEducation[]
  experience:              ParsedExperience[]
  /** Flat certification name strings (max 20) */
  certifications:          string[]
  /** Flat project title strings (max 30) */
  projects:                string[]
  experience_level:        string | null
  total_years_experience:  number | null
  /** Structured enrichment — stored in resume_extractions.enrichment JSONB */
  enrichment:              EnrichmentData
}

// ---------------------------------------------------------------------------
// Main builder — called by /api/resume/process and /api/resume/[id]/extraction
// ---------------------------------------------------------------------------

export function buildExtractionRecord(profile: ParsedProfile): ExtractionRecord {
  const flatSkills   = dedupeAndTrim(profile.skills        ?? []).slice(0, 30)
  const flatTech     = dedupeAndTrim(profile.technologies   ?? []).slice(0, 50)
  const flatCerts    = dedupeAndTrim(profile.certifications ?? [])
  const flatProjects = dedupeAndTrim(profile.projects       ?? [])

  return {
    skills:                 flatSkills,
    technologies:           flatTech,
    education:              normaliseEducation(profile.education   ?? []),
    experience:             normaliseExperience(profile.experience ?? []),
    certifications:         flatCerts,
    projects:               flatProjects,
    experience_level:       validateExperienceLevel(profile.experience_level),
    total_years_experience: normaliseYears(profile.total_years_experience),
    enrichment: {
      projects:       buildEnrichedProjects(flatProjects),
      certifications: buildEnrichedCertifications(flatCerts),
      technologies:   buildEnrichedTechnologies(flatTech),
    },
  }
}

// ---------------------------------------------------------------------------
// Enrichment builders
// ---------------------------------------------------------------------------

/**
 * Parses flat project strings into structured objects.
 *
 * Input patterns handled:
 *   "Customer churn prediction (XGBoost, Python)"
 *   "Real-time dashboard — Power BI, SQL"
 *   "github.com/user/repo — NLP sentiment classifier"
 */
function buildEnrichedProjects(titles: string[]): EnrichedProject[] {
  return titles.map((raw): EnrichedProject => {
    // Extract URL if present
    const urlMatch = raw.match(/https?:\/\/\S+/i)
    const url      = urlMatch ? urlMatch[0] : null
    const withoutUrl = raw.replace(/https?:\/\/\S+/gi, '').trim()

    // Extract parenthetical tech stack: "Title (Tech1, Tech2)"
    const parenMatch = withoutUrl.match(/^(.+?)\s*\(([^)]+)\)\s*$/)
    if (parenMatch) {
      const title = parenMatch[1].trim()
      const techs = parenMatch[2].split(/[,;]/).map((t) => t.trim()).filter(Boolean)
      return { title, technologies: techs, description: null, url }
    }

    // Extract dash-separated tech: "Title — Tech1, Tech2" or "Title - Tech1"
    const dashMatch = withoutUrl.match(/^(.+?)\s*[—–-]\s*(.+)$/)
    if (dashMatch) {
      const title = dashMatch[1].trim()
      const rest  = dashMatch[2].trim()
      // Heuristic: if rest has commas and short tokens it's a tech list
      const tokens = rest.split(/[,;]/).map((t) => t.trim()).filter(Boolean)
      const looksLikeTechList = tokens.every((t) => t.split(/\s+/).length <= 4)
      if (looksLikeTechList && tokens.length > 0) {
        return { title, technologies: tokens, description: null, url }
      }
      return { title, technologies: [], description: rest, url }
    }

    return { title: withoutUrl, technologies: [], description: null, url }
  })
}

/**
 * Parses flat certification strings into structured objects.
 *
 * Input patterns handled:
 *   "AWS Certified Solutions Architect — Associate"
 *   "Google Data Analytics Professional Certificate"
 *   "SnowPro Core (Snowflake, 2024)"
 *   "Certified Kubernetes Administrator (CKA) — CNCF"
 */
function buildEnrichedCertifications(names: string[]): EnrichedCertification[] {
  // Well-known issuer keyword map — order matters (more specific first)
  const ISSUER_PATTERNS: Array<{ regex: RegExp; issuer: string }> = [
    { regex: /\bAWS\b|\bAmazon Web Services\b/i,            issuer: 'Amazon Web Services' },
    { regex: /\bGoogle\b/i,                                  issuer: 'Google' },
    { regex: /\bMicrosoft\b|\bAzure\b|\bMCSA\b|\bMCSE\b/i,  issuer: 'Microsoft' },
    { regex: /\bSnowflake\b|\bSnowPro\b/i,                   issuer: 'Snowflake' },
    { regex: /\bdbt\b/i,                                     issuer: 'dbt Labs' },
    { regex: /\bHashiCorp\b|\bTerraform\b/i,                 issuer: 'HashiCorp' },
    { regex: /\bCKA\b|\bCKAD\b|\bCKS\b|\bKubernetes\b/i,    issuer: 'CNCF' },
    { regex: /\bCisco\b|\bCCNA\b|\bCCNP\b/i,                 issuer: 'Cisco' },
    { regex: /\bOracle\b|\bOCA\b|\bOCP\b/i,                  issuer: 'Oracle' },
    { regex: /\bTableau\b/i,                                  issuer: 'Tableau' },
    { regex: /\bDataBricks\b/i,                               issuer: 'Databricks' },
    { regex: /\bLinux Foundation\b/i,                         issuer: 'Linux Foundation' },
    { regex: /\bISC2\b|\bCISSP\b|\bCSSP\b/i,                 issuer: 'ISC2' },
    { regex: /\bPMP\b|\bPMI\b/i,                              issuer: 'PMI' },
    { regex: /\bCoursera\b/i,                                 issuer: 'Coursera' },
    { regex: /\budemy\b/i,                                    issuer: 'Udemy' },
  ]

  // Date patterns
  const DATE_REGEX = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s*\d{4}\b|\b\d{4}\b/i

  return names.map((raw): EnrichedCertification => {
    let name        = raw.trim()
    let issuer:     string | null = null
    let date:       string | null = null
    let credId:     string | null = null
    let url:        string | null = null

    // Extract URL
    const urlMatch = name.match(/https?:\/\/\S+/i)
    if (urlMatch) { url = urlMatch[0]; name = name.replace(urlMatch[0], '').trim() }

    // Extract issuer from dash suffix: "Cert Name — Issuer"
    const dashMatch = name.match(/^(.+?)\s*[—–]\s*(.+)$/)
    if (dashMatch) {
      name   = dashMatch[1].trim()
      issuer = dashMatch[2].trim()
    }

    // Extract parenthetical: "(Issuer, YYYY)" or "(Issuer)"
    const parenMatch = name.match(/^(.+?)\s*\(([^)]+)\)\s*$/)
    if (parenMatch) {
      const inner = parenMatch[2]
      name = parenMatch[1].trim()
      // Is it a date?
      if (DATE_REGEX.test(inner)) {
        date = inner.match(DATE_REGEX)![0]
        const rest = inner.replace(DATE_REGEX, '').replace(/^[\s,]+|[\s,]+$/g, '')
        if (rest && !issuer) issuer = rest || null
      } else if (!issuer) {
        issuer = inner.trim()
      }
    }

    // Infer issuer from name if not already found
    if (!issuer) {
      for (const { regex, issuer: knownIssuer } of ISSUER_PATTERNS) {
        if (regex.test(name)) { issuer = knownIssuer; break }
      }
    }

    // Extract standalone year from name as date
    if (!date) {
      const yearMatch = name.match(/\b(20\d{2}|19\d{2})\b/)
      if (yearMatch) { date = yearMatch[1]; name = name.replace(yearMatch[0], '').trim() }
    }

    // Clean trailing punctuation left by removals
    name = name.replace(/[\s,—–-]+$/, '').trim()

    return { name, issuer, date, credential_id: credId, url }
  })
}

/**
 * Categorises flat technology strings into structured objects with
 * category and inferred proficiency.
 */
function buildEnrichedTechnologies(techs: string[]): EnrichedTechnology[] {
  return techs.map((name): EnrichedTechnology => ({
    name,
    category:    classifyTechnology(name),
    proficiency: inferProficiency(name),
  }))
}

// ---------------------------------------------------------------------------
// Technology classification heuristics
// ---------------------------------------------------------------------------

const TECH_CATEGORIES: Array<{ category: TechnologyCategory; patterns: RegExp }> = [
  {
    category: 'language',
    patterns: /^(Python|JavaScript|TypeScript|Java|C\+\+|C#|Go|Rust|Ruby|PHP|Swift|Kotlin|Scala|R\b|MATLAB|Perl|Dart|Elixir|Haskell|Lua|Julia|SQL|PL\/SQL|T-SQL|Bash|Shell|PowerShell|VBA|COBOL|Fortran|Assembly)$/i,
  },
  {
    category: 'framework',
    patterns: /^(React|Next\.?js|Vue|Angular|Svelte|Express|FastAPI|Django|Flask|Spring|Laravel|Rails|NestJS|Nuxt|Remix|Gatsby|Astro|Pandas|NumPy|Scikit-learn|TensorFlow|PyTorch|Keras|Spark|Hadoop|dbt|Airflow|Luigi|Prefect|Dagster|Celery|GraphQL|gRPC|tRPC|Tailwind|Bootstrap|Material.?UI|Ant.?Design|Chakra)$/i,
  },
  {
    category: 'database',
    patterns: /^(PostgreSQL|MySQL|SQLite|MariaDB|MongoDB|Redis|Cassandra|DynamoDB|Elasticsearch|CouchDB|Neo4j|Firestore|Snowflake|BigQuery|Redshift|Databricks|Teradata|Oracle DB|SQL Server|Aurora|Cosmos DB|InfluxDB|TimescaleDB|ClickHouse|Pinecone|Weaviate|pgvector)$/i,
  },
  {
    category: 'cloud',
    patterns: /^(AWS|GCP|Azure|Google Cloud|Heroku|Vercel|Netlify|DigitalOcean|Cloudflare|Firebase|Supabase|PlanetScale|Fly\.io|Railway|Render)$/i,
  },
  {
    category: 'platform',
    patterns: /^(Linux|Ubuntu|macOS|Windows|Docker|Kubernetes|Terraform|Ansible|Helm|Vagrant|Nginx|Apache|Jenkins|GitHub Actions|GitLab CI|CircleCI|Travis CI|ArgoCD|Prometheus|Grafana|Datadog|Sentry|New Relic|Splunk|Tableau|Power BI|Looker|Metabase|Jupyter|Databricks)$/i,
  },
  {
    category: 'tool',
    patterns: /^(Git|GitHub|GitLab|Bitbucket|Jira|Confluence|Notion|Figma|Postman|Insomnia|VS Code|IntelliJ|PyCharm|WebStorm|Vim|Emacs|Webpack|Vite|esbuild|Babel|ESLint|Prettier|Jest|Pytest|Cypress|Playwright|Selenium|k6|Locust|npm|yarn|pnpm|pip|Conda|Poetry|Make|CMake)$/i,
  },
]

function classifyTechnology(name: string): TechnologyCategory {
  for (const { category, patterns } of TECH_CATEGORIES) {
    if (patterns.test(name.trim())) return category
  }
  return 'other'
}

// Proficiency inferred from category — most resumes don't state proficiency
// explicitly. We mark all as 'intermediate' by default; the AI extraction
// prompt can be enhanced in a future phase to extract explicit proficiency.
function inferProficiency(_name: string): TechnologyProficiency {
  return 'intermediate'
}

// ---------------------------------------------------------------------------
// Shared normalisation helpers
// ---------------------------------------------------------------------------

export function dedupeAndTrim(arr: string[]): string[] {
  const seen = new Set<string>()
  return arr
    .map((s) => (typeof s === 'string' ? s.trim() : ''))
    .filter((s) => {
      if (!s) return false
      const key = s.toLowerCase()
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
}

export function validateExperienceLevel(raw: string | undefined): string | null {
  const valid = ['Junior', 'Mid', 'Senior', 'Lead', 'Principal']
  if (!raw) return null
  const trimmed = raw.trim()
  return valid.includes(trimmed) ? trimmed : null
}

export function normaliseYears(raw: number | undefined): number | null {
  if (typeof raw !== 'number' || isNaN(raw) || raw < 0) return null
  return Math.min(Math.round(raw * 10) / 10, 50)
}

export function normaliseEducation(raw: ParsedEducation[]): ParsedEducation[] {
  return raw
    .filter((e) => e && typeof e === 'object')
    .map((e) => ({
      degree: (e.degree ?? '').trim(),
      school: (e.school ?? '').trim(),
      ...(e.year ? { year: e.year.trim() } : {}),
    }))
    .filter((e) => e.degree.length > 0 || e.school.length > 0)
}

export function normaliseExperience(raw: ParsedExperience[]): ParsedExperience[] {
  return raw
    .filter((e) => e && typeof e === 'object')
    .map((e) => ({
      role:    (e.role    ?? '').trim(),
      company: (e.company ?? '').trim(),
      ...(e.period   ? { period:   e.period.trim()   } : {}),
      ...(e.location ? { location: e.location.trim() } : {}),
      ...(e.summary  ? { summary:  e.summary.trim()  } : {}),
      ...(Array.isArray(e.bullets) && e.bullets.length > 0
        ? { bullets: e.bullets.map((b: string) => b.trim()).filter(Boolean) }
        : {}),
    }))
    .filter((e) => e.role.length > 0 || e.company.length > 0)
}

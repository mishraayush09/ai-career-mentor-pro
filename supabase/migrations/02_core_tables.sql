-- =============================================================================
-- MIGRATION 02: Core Tables — profiles · resumes · resume_chunks · resume_embeddings
-- Project : AI Career Mentor Pro
-- Run order: SECOND — requires 01_extensions_and_functions.sql
-- =============================================================================

-- ---------------------------------------------------------------------------
-- TABLE: public.profiles
-- One row per authenticated user. Mirrors auth.users but owned by the app.
-- Populated automatically via handle_new_user() trigger.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.profiles (
    -- Identity
    id                  uuid            PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email               text            NOT NULL,

    -- Display
    full_name           text,
    avatar_url          text,

    -- Professional info (editable in /dashboard/settings)
    current_title       text,
    location            text,
    phone               text,
    linkedin_url        text,
    github_url          text,
    website_url         text,
    bio                 text,

    -- Subscription
    plan                public.subscription_plan NOT NULL DEFAULT 'free',
    plan_expires_at     timestamptz,
    stripe_customer_id  text            UNIQUE,

    -- Notification preferences (persists /dashboard/settings toggles)
    notify_weekly_report        boolean NOT NULL DEFAULT true,
    notify_job_alerts           boolean NOT NULL DEFAULT true,
    notify_interview_reminders  boolean NOT NULL DEFAULT false,
    notify_product_updates      boolean NOT NULL DEFAULT true,

    -- Audit
    created_at          timestamptz     NOT NULL DEFAULT NOW(),
    updated_at          timestamptz     NOT NULL DEFAULT NOW(),

    -- Constraints
    CONSTRAINT profiles_email_check     CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
    CONSTRAINT profiles_linkedin_check  CHECK (linkedin_url IS NULL OR linkedin_url ~* '^https?://'),
    CONSTRAINT profiles_github_check    CHECK (github_url   IS NULL OR github_url   ~* '^https?://'),
    CONSTRAINT profiles_website_check   CHECK (website_url  IS NULL OR website_url  ~* '^https?://')
);

COMMENT ON TABLE  public.profiles IS 'Extended user profile. One row per auth.users row.';
COMMENT ON COLUMN public.profiles.id IS 'FK to auth.users.id — same UUID, no surrogate key needed.';
COMMENT ON COLUMN public.profiles.plan IS 'Subscription tier. Validated against stripe_customer_id on upgrade.';

-- Indexes
CREATE INDEX IF NOT EXISTS profiles_email_idx
    ON public.profiles (email);

CREATE INDEX IF NOT EXISTS profiles_plan_idx
    ON public.profiles (plan)
    WHERE plan <> 'free';  -- partial: only paying users need fast plan lookups

-- Auto-maintain updated_at
CREATE TRIGGER profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- Wire auth.users → profiles auto-creation
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user();


-- ---------------------------------------------------------------------------
-- TABLE: public.resumes
-- One row per uploaded PDF. Tracks the full processing pipeline state.
-- A user can have multiple resumes; the most recent 'ready' one is "active".
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.resumes (
    id                  uuid            PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id             uuid            NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,

    -- Storage
    storage_path        text            NOT NULL,   -- Supabase Storage path: {user_id}/{uuid}.pdf
    storage_bucket      text            NOT NULL DEFAULT 'resumes',
    original_filename   text            NOT NULL,
    file_size_bytes     bigint          NOT NULL,
    mime_type           text            NOT NULL DEFAULT 'application/pdf',

    -- Pipeline state
    status              public.resume_status NOT NULL DEFAULT 'pending',
    error_message       text,                       -- populated on status = 'failed'

    -- Parsed content (populated after parsing step)
    raw_text            text,                       -- full extracted plain text
    page_count          int,

    -- Structured profile (populated after AI extraction step)
    parsed_profile      jsonb,          -- { name, email, phone, location, summary, experience[], education[], skills[], certifications[], projects[] }
    parsed_at           timestamptz,

    -- Computed scores (populated by /api/ats/analyze)
    ats_score           smallint        CHECK (ats_score BETWEEN 0 AND 100),
    ats_breakdown       jsonb,          -- { keyword_coverage, formatting, recruiter_readiness, section_completeness, quantified_impact }
    ats_analyzed_at     timestamptz,

    -- Audit
    created_at          timestamptz     NOT NULL DEFAULT NOW(),
    updated_at          timestamptz     NOT NULL DEFAULT NOW(),

    -- Constraints
    CONSTRAINT resumes_file_size_check   CHECK (file_size_bytes > 0 AND file_size_bytes <= 10485760),  -- max 10 MB
    CONSTRAINT resumes_mime_check        CHECK (mime_type IN ('application/pdf')),
    CONSTRAINT resumes_storage_path_unique UNIQUE (storage_path),
    CONSTRAINT resumes_ats_score_requires_breakdown CHECK (
        (ats_score IS NULL AND ats_breakdown IS NULL) OR
        (ats_score IS NOT NULL AND ats_breakdown IS NOT NULL)
    )
);

COMMENT ON TABLE  public.resumes IS 'Uploaded resumes. Each row tracks a full PDF from upload → parse → embed → score.';
COMMENT ON COLUMN public.resumes.storage_path IS 'Path inside the "resumes" Supabase Storage bucket.';
COMMENT ON COLUMN public.resumes.parsed_profile IS 'AI-extracted structured JSON profile used across all dashboard pages.';
COMMENT ON COLUMN public.resumes.ats_breakdown IS 'Per-dimension ATS scores as JSON. Rendered in /dashboard/ats.';

-- Indexes
CREATE INDEX IF NOT EXISTS resumes_user_id_idx
    ON public.resumes (user_id);

CREATE INDEX IF NOT EXISTS resumes_user_status_idx
    ON public.resumes (user_id, status);

CREATE INDEX IF NOT EXISTS resumes_user_created_idx
    ON public.resumes (user_id, created_at DESC);  -- for "get latest resume" queries

CREATE INDEX IF NOT EXISTS resumes_status_pending_idx
    ON public.resumes (status, created_at)
    WHERE status IN ('pending', 'parsing', 'embedding');  -- partial: pipeline worker queue

CREATE INDEX IF NOT EXISTS resumes_parsed_profile_gin_idx
    ON public.resumes USING gin (parsed_profile);  -- fast JSON path queries on skills, experience

-- Auto-maintain updated_at
CREATE TRIGGER resumes_updated_at
    BEFORE UPDATE ON public.resumes
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();


-- ---------------------------------------------------------------------------
-- TABLE: public.resume_chunks
-- Stores semantically meaningful chunks of a resume's raw text.
-- Each chunk becomes one embedding vector in resume_embeddings.
-- Chunking strategy: ~512 tokens with 64-token overlap.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.resume_chunks (
    id                  uuid            PRIMARY KEY DEFAULT uuid_generate_v4(),
    resume_id           uuid            NOT NULL REFERENCES public.resumes(id) ON DELETE CASCADE,
    user_id             uuid            NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,

    -- Chunk content
    chunk_index         int             NOT NULL,   -- 0-based position in the document
    content             text            NOT NULL,
    token_count         int,                        -- approximate token count for context budgeting
    section_label       text,           -- e.g. 'experience', 'education', 'skills', 'summary'

    -- Metadata for retrieval filtering
    metadata            jsonb           NOT NULL DEFAULT '{}',
    -- e.g. { "page": 1, "section": "experience", "company": "Flipkart", "year_start": 2021 }

    -- Audit
    created_at          timestamptz     NOT NULL DEFAULT NOW(),

    -- Constraints
    CONSTRAINT resume_chunks_content_not_empty  CHECK (length(trim(content)) > 0),
    CONSTRAINT resume_chunks_index_positive     CHECK (chunk_index >= 0),
    CONSTRAINT resume_chunks_unique_position    UNIQUE (resume_id, chunk_index)
);

COMMENT ON TABLE  public.resume_chunks IS 'Chunked text segments of a parsed resume. One chunk → one embedding.';
COMMENT ON COLUMN public.resume_chunks.section_label IS 'Coarse section classification used to filter chunks during RAG retrieval.';
COMMENT ON COLUMN public.resume_chunks.metadata IS 'Arbitrary key/value bag for advanced filtering (year, company, role, page).';

-- Indexes
CREATE INDEX IF NOT EXISTS resume_chunks_resume_id_idx
    ON public.resume_chunks (resume_id);

CREATE INDEX IF NOT EXISTS resume_chunks_user_id_idx
    ON public.resume_chunks (user_id);

CREATE INDEX IF NOT EXISTS resume_chunks_resume_index_idx
    ON public.resume_chunks (resume_id, chunk_index);

CREATE INDEX IF NOT EXISTS resume_chunks_section_idx
    ON public.resume_chunks (resume_id, section_label)
    WHERE section_label IS NOT NULL;

CREATE INDEX IF NOT EXISTS resume_chunks_metadata_gin_idx
    ON public.resume_chunks USING gin (metadata);

CREATE INDEX IF NOT EXISTS resume_chunks_content_trgm_idx
    ON public.resume_chunks USING gin (content gin_trgm_ops);  -- full text ILIKE search


-- ---------------------------------------------------------------------------
-- TABLE: public.resume_embeddings
-- Stores the vector embedding for each resume chunk.
-- Separated from resume_chunks to keep the chunks table lean and allow
-- independent re-embedding without re-chunking.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.resume_embeddings (
    id                  uuid            PRIMARY KEY DEFAULT uuid_generate_v4(),
    chunk_id            uuid            NOT NULL UNIQUE REFERENCES public.resume_chunks(id) ON DELETE CASCADE,
    resume_id           uuid            NOT NULL REFERENCES public.resumes(id) ON DELETE CASCADE,

    -- The vector (1536 dims = text-embedding-3-small / ada-002)
    -- Change to vector(3072) if using text-embedding-3-large
    embedding           vector(1536)    NOT NULL,

    -- Which model generated this embedding (for cache invalidation on model upgrade)
    model               text            NOT NULL DEFAULT 'text-embedding-3-small',

    -- Audit
    created_at          timestamptz     NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE  public.resume_embeddings IS 'pgvector embeddings for semantic similarity search over resume chunks.';
COMMENT ON COLUMN public.resume_embeddings.embedding IS '1536-dim vector. Cosine distance used for similarity (operator <=>).';
COMMENT ON COLUMN public.resume_embeddings.model IS 'Embedding model identifier. Used to invalidate and regenerate on model change.';

-- Indexes
CREATE INDEX IF NOT EXISTS resume_embeddings_chunk_id_idx
    ON public.resume_embeddings (chunk_id);

CREATE INDEX IF NOT EXISTS resume_embeddings_resume_id_idx
    ON public.resume_embeddings (resume_id);

-- IVFFlat index for approximate nearest-neighbour search.
-- lists = sqrt(total_rows). Start with 100; tune after data grows.
-- IMPORTANT: only create after data is loaded (empty table → poor list distribution).
-- Uncomment and run as a separate migration once you have >10k rows.
-- CREATE INDEX IF NOT EXISTS resume_embeddings_vector_idx
--     ON public.resume_embeddings USING ivfflat (embedding vector_cosine_ops)
--     WITH (lists = 100);

-- HNSW index — faster query, slower build, higher memory. Preferred for <1M rows.
CREATE INDEX IF NOT EXISTS resume_embeddings_hnsw_idx
    ON public.resume_embeddings USING hnsw (embedding vector_cosine_ops)
    WITH (m = 16, ef_construction = 64);

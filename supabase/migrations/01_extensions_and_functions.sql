-- =============================================================================
-- MIGRATION 01: Extensions & Shared Utility Functions
-- Project : AI Career Mentor Pro
-- Run order: FIRST — all other migrations depend on this
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Extensions
-- ---------------------------------------------------------------------------

-- UUID generation (used as all primary keys)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- pgvector: stores 1536-dim OpenAI / 3072-dim embeddings for semantic search
CREATE EXTENSION IF NOT EXISTS "vector";

-- pg_trgm: enables fast ILIKE / trigram search on resume text and messages
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- moddatetime: automatically maintains updated_at columns
CREATE EXTENSION IF NOT EXISTS "moddatetime";

-- ---------------------------------------------------------------------------
-- Shared ENUM types
-- ---------------------------------------------------------------------------

-- Resume processing pipeline state
CREATE TYPE public.resume_status AS ENUM (
    'pending',       -- uploaded, not yet parsed
    'parsing',       -- PDF text extraction in progress
    'embedding',     -- chunk embeddings being generated
    'ready',         -- fully processed, available for analysis
    'failed'         -- unrecoverable error during processing
);

-- Subscription / access tiers
CREATE TYPE public.subscription_plan AS ENUM (
    'free',
    'pro',
    'enterprise'
);

-- Interview session states
CREATE TYPE public.interview_status AS ENUM (
    'configured',    -- role + type selected, not started
    'in_progress',   -- questions generated, user answering
    'completed',     -- all answers submitted
    'abandoned'      -- session left incomplete
);

-- Interview types (mirrors frontend interviewTypes array)
CREATE TYPE public.interview_type AS ENUM (
    'Technical',
    'HR',
    'Behavioral',
    'Managerial'
);

-- Conversation roles for chat messages
CREATE TYPE public.message_role AS ENUM (
    'user',
    'assistant',
    'system'
);

-- Learning resource types
CREATE TYPE public.resource_type AS ENUM (
    'course',
    'certification',
    'book',
    'project',
    'tutorial',
    'video'
);

-- Learning progress states
CREATE TYPE public.progress_status AS ENUM (
    'not_started',
    'in_progress',
    'completed',
    'skipped'
);

-- ---------------------------------------------------------------------------
-- Utility: updated_at trigger function
-- Applied to every table that has an updated_at column.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Utility: auto-create profile on auth.users insert
-- Fires after Supabase Auth creates a new user row.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    INSERT INTO public.profiles (
        id,
        email,
        full_name,
        avatar_url
    )
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(
            NEW.raw_user_meta_data->>'full_name',
            NEW.raw_user_meta_data->>'name',
            split_part(NEW.email, '@', 1)
        ),
        NEW.raw_user_meta_data->>'avatar_url'
    )
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Utility: cosine similarity search helper for resume_embeddings
-- Returns the top-k most similar chunks for a given query embedding.
-- Called by the /api/chat route to inject resume context.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.match_resume_chunks(
    p_query_embedding   vector(1536),
    p_resume_id         uuid,
    p_match_threshold   float   DEFAULT 0.70,
    p_match_count       int     DEFAULT 8
)
RETURNS TABLE (
    chunk_id    uuid,
    chunk_index int,
    content     text,
    similarity  float
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    SELECT
        rc.id           AS chunk_id,
        rc.chunk_index,
        rc.content,
        1 - (re.embedding <=> p_query_embedding) AS similarity
    FROM   public.resume_embeddings re
    JOIN   public.resume_chunks     rc ON rc.id = re.chunk_id
    WHERE  rc.resume_id = p_resume_id
      AND  1 - (re.embedding <=> p_query_embedding) >= p_match_threshold
    ORDER  BY re.embedding <=> p_query_embedding
    LIMIT  p_match_count;
END;
$$;

-- ---------------------------------------------------------------------------
-- Utility: return the authenticated user's active (most recent ready) resume
-- Used by multiple API routes to avoid repeating the same query.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.get_active_resume(p_user_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT id
    FROM   public.resumes
    WHERE  user_id = p_user_id
      AND  status  = 'ready'
    ORDER  BY created_at DESC
    LIMIT  1;
$$;

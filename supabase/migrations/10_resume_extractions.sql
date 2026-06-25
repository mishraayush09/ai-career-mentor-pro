-- =============================================================================
-- MIGRATION 10: Resume Extraction Tables & Profile Columns
-- Project : AI Career Mentor Pro
-- Run order: After migration 05 (RLS policies)
--
-- Adds:
--   1. public.resume_extractions   — normalized per-resume extraction record
--      Stores skills[], education[], experience[] as queryable JSONB,
--      linked to both resumes and profiles. One row per resume.
--
--   2. profiles.extracted_skills   — denormalised current skill set
--      Flattened from the user's most recent ready resume. Updated on each
--      successful extraction. Used by ATS, skill-gap, and job-match pages
--      for fast queries without needing to parse JSONB every time.
--
-- Why a separate table instead of only using resumes.parsed_profile?
--   - resume_extractions can be updated independently (e.g. user corrects a skill)
--   - allows future queries like "all users with Spark skill" across the platform
--   - separates the raw AI output (parsed_profile) from the vetted extraction
--   - RLS on resume_extractions mirrors the resumes table ownership model
-- =============================================================================

-- ---------------------------------------------------------------------------
-- TABLE: public.resume_extractions
-- One row per resume. Created/updated by /api/resume/[id]/extraction.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.resume_extractions (
    id                      uuid        PRIMARY KEY DEFAULT uuid_generate_v4(),
    resume_id               uuid        NOT NULL UNIQUE
                                        REFERENCES public.resumes(id) ON DELETE CASCADE,
    user_id                 uuid        NOT NULL
                                        REFERENCES public.profiles(id) ON DELETE CASCADE,

    -- ── Skills ──────────────────────────────────────────────────────────────
    -- Hard technical skills (max 30): languages, frameworks, methodologies
    skills                  text[]      NOT NULL DEFAULT '{}',
    -- Broader technology list: tools, platforms, cloud services (max 50)
    technologies            text[]      NOT NULL DEFAULT '{}',

    -- ── Education ───────────────────────────────────────────────────────────
    -- Array of { degree, school, year? } objects
    education               jsonb       NOT NULL DEFAULT '[]',

    -- ── Experience ──────────────────────────────────────────────────────────
    -- Array of { role, company, period?, location?, summary?, bullets[] }
    experience              jsonb       NOT NULL DEFAULT '[]',

    -- ── Certifications & Projects ────────────────────────────────────────────
    certifications          text[]      NOT NULL DEFAULT '{}',
    projects                text[]      NOT NULL DEFAULT '{}',

    -- ── Inferred career metadata ─────────────────────────────────────────────
    experience_level        text        CHECK (experience_level IN
                                          ('Junior','Mid','Senior','Lead','Principal')),
    total_years_experience  numeric(4,1),

    -- ── Source tracking ──────────────────────────────────────────────────────
    -- Which AI model generated this extraction (for cache invalidation)
    extraction_model        text        NOT NULL DEFAULT 'claude-sonnet-4-6',
    extracted_at            timestamptz NOT NULL DEFAULT NOW(),

    -- Audit
    created_at              timestamptz NOT NULL DEFAULT NOW(),
    updated_at              timestamptz NOT NULL DEFAULT NOW(),

    -- Constraints
    CONSTRAINT resume_extractions_years_positive
        CHECK (total_years_experience IS NULL OR total_years_experience >= 0)
);

COMMENT ON TABLE  public.resume_extractions IS
    'Normalized extraction record for each processed resume. One row per resume.';
COMMENT ON COLUMN public.resume_extractions.skills IS
    'Hard technical skills extracted by AI. Subset of technologies.';
COMMENT ON COLUMN public.resume_extractions.technologies IS
    'All tools, frameworks, platforms. Superset of skills.';
COMMENT ON COLUMN public.resume_extractions.education IS
    'JSON array: [{degree, school, year}]. Queryable with jsonb operators.';
COMMENT ON COLUMN public.resume_extractions.experience IS
    'JSON array: [{role, company, period, location, summary, bullets[]}].';

-- Indexes
CREATE INDEX IF NOT EXISTS resume_extractions_resume_id_idx
    ON public.resume_extractions (resume_id);

CREATE INDEX IF NOT EXISTS resume_extractions_user_id_idx
    ON public.resume_extractions (user_id);

CREATE INDEX IF NOT EXISTS resume_extractions_user_updated_idx
    ON public.resume_extractions (user_id, updated_at DESC);

-- GIN indexes for array containment queries:
--   e.g. WHERE skills @> ARRAY['Python','SQL']
CREATE INDEX IF NOT EXISTS resume_extractions_skills_gin_idx
    ON public.resume_extractions USING gin (skills);

CREATE INDEX IF NOT EXISTS resume_extractions_technologies_gin_idx
    ON public.resume_extractions USING gin (technologies);

CREATE INDEX IF NOT EXISTS resume_extractions_certifications_gin_idx
    ON public.resume_extractions USING gin (certifications);

-- GIN index for JSONB path queries on education and experience
CREATE INDEX IF NOT EXISTS resume_extractions_education_gin_idx
    ON public.resume_extractions USING gin (education);

CREATE INDEX IF NOT EXISTS resume_extractions_experience_gin_idx
    ON public.resume_extractions USING gin (experience);

-- updated_at trigger
CREATE TRIGGER resume_extractions_updated_at
    BEFORE UPDATE ON public.resume_extractions
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- ── RLS ───────────────────────────────────────────────────────────────────────

ALTER TABLE public.resume_extractions ENABLE ROW LEVEL SECURITY;

CREATE POLICY resume_extractions_select_owner
    ON public.resume_extractions FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY resume_extractions_insert_owner
    ON public.resume_extractions FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY resume_extractions_update_owner
    ON public.resume_extractions FOR UPDATE
    USING      (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY resume_extractions_delete_owner
    ON public.resume_extractions FOR DELETE
    USING (auth.uid() = user_id);


-- ---------------------------------------------------------------------------
-- Add denormalised extraction columns to profiles
-- These are updated by a trigger whenever resume_extractions changes.
-- Allows O(1) skill lookups without joining through resumes.
-- ---------------------------------------------------------------------------

ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS extracted_skills        text[]  NOT NULL DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS extracted_technologies  text[]  NOT NULL DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS extracted_certifications text[] NOT NULL DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS experience_level        text    CHECK (experience_level IN
                                                       ('Junior','Mid','Senior','Lead','Principal')),
    ADD COLUMN IF NOT EXISTS total_years_experience  numeric(4,1),
    ADD COLUMN IF NOT EXISTS active_resume_id        uuid    REFERENCES public.resumes(id)
                                                     ON DELETE SET NULL;

COMMENT ON COLUMN public.profiles.extracted_skills IS
    'Denormalised from the user''s most recent resume_extractions row. Updated by trigger.';
COMMENT ON COLUMN public.profiles.active_resume_id IS
    'The most recently processed resume. Set by the extraction trigger.';

CREATE INDEX IF NOT EXISTS profiles_extracted_skills_gin_idx
    ON public.profiles USING gin (extracted_skills);

CREATE INDEX IF NOT EXISTS profiles_extracted_technologies_gin_idx
    ON public.profiles USING gin (extracted_technologies);

CREATE INDEX IF NOT EXISTS profiles_experience_level_idx
    ON public.profiles (experience_level)
    WHERE experience_level IS NOT NULL;


-- ---------------------------------------------------------------------------
-- Trigger: sync profiles denormalised columns after a resume_extractions
-- INSERT or UPDATE. Only fires when this extraction is for the user's
-- most recent ready resume (determined by the resume's created_at).
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.handle_resume_extraction_synced()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_resume_created_at timestamptz;
    v_latest_resume_id  uuid;
BEGIN
    -- Look up when this resume was created
    SELECT created_at INTO v_resume_created_at
    FROM   public.resumes
    WHERE  id = NEW.resume_id;

    -- Look up the user's current active_resume_id creation timestamp
    SELECT r.created_at INTO v_latest_resume_id
    FROM   public.profiles p
    LEFT JOIN public.resumes r ON r.id = p.active_resume_id
    WHERE  p.id = NEW.user_id;

    -- Only update the profile if this resume is newer than the current active one
    -- (or there is no active resume yet)
    IF v_latest_resume_id IS NULL OR v_resume_created_at >= v_latest_resume_id THEN
        UPDATE public.profiles
        SET
            extracted_skills        = NEW.skills,
            extracted_technologies  = NEW.technologies,
            extracted_certifications = NEW.certifications,
            experience_level        = NEW.experience_level,
            total_years_experience  = NEW.total_years_experience,
            active_resume_id        = NEW.resume_id,
            updated_at              = NOW()
        WHERE id = NEW.user_id;
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER resume_extraction_synced
    AFTER INSERT OR UPDATE ON public.resume_extractions
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_resume_extraction_synced();

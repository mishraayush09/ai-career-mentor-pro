-- =============================================================================
-- MIGRATION 11: Resume Enrichment — Projects · Certifications · Technologies
-- Project : AI Career Mentor Pro
-- Run order: After migration 10 (resume_extractions)
--
-- Adds:
--   1. resume_extractions.enrichment JSONB
--      Stores fully structured objects for projects, certifications, and
--      technologies — richer than the existing text[] columns.
--
--   2. profiles.extracted_projects text[]
--      Denormalised project titles from the active resume.
--      (extracted_technologies and extracted_certifications already exist
--      from migration 10; this adds the missing projects column.)
--
--   3. GIN index on resume_extractions.projects
--      Was missing from migration 10.
--
--   4. Updated sync trigger
--      Extends handle_resume_extraction_synced() to also sync
--      extracted_projects into profiles.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Add enrichment JSONB column to resume_extractions
--    Stores structured objects; the flat text[] columns remain as the
--    queryable/indexable surface for containment queries.
-- ---------------------------------------------------------------------------

ALTER TABLE public.resume_extractions
    ADD COLUMN IF NOT EXISTS enrichment jsonb NOT NULL DEFAULT '{}';

COMMENT ON COLUMN public.resume_extractions.enrichment IS
$$Structured enrichment data:
{
  "projects": [
    { "title": "...", "description": "...", "technologies": [...], "url": "..." }
  ],
  "certifications": [
    { "name": "...", "issuer": "...", "date": "...", "credential_id": "...", "url": "..." }
  ],
  "technologies": [
    { "name": "...", "category": "language|framework|platform|tool|database|cloud|other",
      "proficiency": "beginner|intermediate|advanced|expert" }
  ]
}
$$;

-- ---------------------------------------------------------------------------
-- 2. Add extracted_projects to profiles
--    (extracted_technologies and extracted_certifications already exist)
-- ---------------------------------------------------------------------------

ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS extracted_projects text[] NOT NULL DEFAULT '{}';

COMMENT ON COLUMN public.profiles.extracted_projects IS
    'Denormalised project titles from the user''s active resume extraction.';

-- GIN index for project containment queries on profiles
CREATE INDEX IF NOT EXISTS profiles_extracted_projects_gin_idx
    ON public.profiles USING gin (extracted_projects);

-- ---------------------------------------------------------------------------
-- 3. GIN index on resume_extractions.projects (missing from migration 10)
-- ---------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS resume_extractions_projects_gin_idx
    ON public.resume_extractions USING gin (projects);

-- GIN index on the enrichment JSONB for path queries
CREATE INDEX IF NOT EXISTS resume_extractions_enrichment_gin_idx
    ON public.resume_extractions USING gin (enrichment);

-- ---------------------------------------------------------------------------
-- 4. Replace the sync trigger to include projects
--    Drop and recreate so the function body is updated atomically.
-- ---------------------------------------------------------------------------

DROP TRIGGER IF EXISTS resume_extraction_synced ON public.resume_extractions;

CREATE OR REPLACE FUNCTION public.handle_resume_extraction_synced()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_resume_created_at  timestamptz;
    v_active_created_at  timestamptz;
BEGIN
    -- Fetch the creation timestamp of the resume being extracted
    SELECT created_at INTO v_resume_created_at
    FROM   public.resumes
    WHERE  id = NEW.resume_id;

    -- Fetch the creation timestamp of the user's current active resume
    SELECT r.created_at INTO v_active_created_at
    FROM   public.profiles p
    LEFT JOIN public.resumes r ON r.id = p.active_resume_id
    WHERE  p.id = NEW.user_id;

    -- Only update the profile if this resume is newer than (or equal to) the
    -- current active resume. Prevents an older re-process from clobbering
    -- more recent data.
    IF v_active_created_at IS NULL OR v_resume_created_at >= v_active_created_at THEN
        UPDATE public.profiles
        SET
            extracted_skills         = NEW.skills,
            extracted_technologies   = NEW.technologies,
            extracted_certifications = NEW.certifications,
            extracted_projects       = NEW.projects,          -- added in migration 11
            experience_level         = NEW.experience_level,
            total_years_experience   = NEW.total_years_experience,
            active_resume_id         = NEW.resume_id,
            updated_at               = NOW()
        WHERE id = NEW.user_id;
    END IF;

    RETURN NEW;
END;
$$;

-- Re-attach trigger
CREATE TRIGGER resume_extraction_synced
    AFTER INSERT OR UPDATE ON public.resume_extractions
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_resume_extraction_synced();

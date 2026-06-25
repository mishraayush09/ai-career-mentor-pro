-- =============================================================================
-- MIGRATION 04: Interview & Job-Match Tables
-- Project : AI Career Mentor Pro
-- Run order: FOURTH — requires 01, 02, 03
-- =============================================================================

-- ---------------------------------------------------------------------------
-- TABLE: public.interview_sessions
-- One row per mock interview session started on /dashboard/interview.
-- Questions are stored as JSONB to avoid a separate questions table.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.interview_sessions (
    id                  uuid            PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id             uuid            NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    resume_id           uuid            REFERENCES public.resumes(id) ON DELETE SET NULL,
    career_goal_id      uuid            REFERENCES public.career_goals(id) ON DELETE SET NULL,

    -- Configuration (mirrors frontend selectors)
    target_role         text            NOT NULL,
    interview_type      public.interview_type NOT NULL,
    status              public.interview_status NOT NULL DEFAULT 'configured',

    -- Questions (array of objects, populated by /api/interview/generate)
    questions           jsonb           NOT NULL DEFAULT '[]',
    -- [{ "index": 0, "question": "...", "category": "Technical" }]

    -- Answers (array of objects, populated progressively as user submits)
    answers             jsonb           NOT NULL DEFAULT '[]',
    -- [{ "index": 0, "answer": "...", "submitted_at": "...", "ai_feedback": "...", "score": 82 }]

    -- Aggregate scores (computed after all answers evaluated)
    overall_score       smallint        CHECK (overall_score BETWEEN 0 AND 100),
    score_breakdown     jsonb,
    -- { "technical_knowledge": 88, "communication": 76, "confidence": 82, "problem_solving": 90 }
    ai_summary          text,           -- paragraph summary of performance
    strengths           text[],         -- top 2-3 strengths observed
    improvements        text[],         -- top 2-3 areas to improve

    -- Timing
    started_at          timestamptz,
    completed_at        timestamptz,

    -- Audit
    created_at          timestamptz     NOT NULL DEFAULT NOW(),
    updated_at          timestamptz     NOT NULL DEFAULT NOW(),

    -- Constraints
    CONSTRAINT interview_sessions_role_length   CHECK (length(trim(target_role)) >= 2),
    CONSTRAINT interview_sessions_score_requires_breakdown CHECK (
        (overall_score IS NULL AND score_breakdown IS NULL) OR
        (overall_score IS NOT NULL AND score_breakdown IS NOT NULL)
    ),
    CONSTRAINT interview_sessions_completion_logic CHECK (
        (status <> 'completed' AND completed_at IS NULL) OR
        (status = 'completed'  AND completed_at IS NOT NULL)
    )
);

COMMENT ON TABLE  public.interview_sessions IS 'Mock interview sessions. Questions and answers stored as JSONB arrays.';
COMMENT ON COLUMN public.interview_sessions.questions IS 'AI-generated questions. [{index, question, category}]';
COMMENT ON COLUMN public.interview_sessions.answers   IS 'User answers with AI feedback. [{index, answer, submitted_at, ai_feedback, score}]';
COMMENT ON COLUMN public.interview_sessions.score_breakdown IS 'Per-dimension scores matching the radar chart on the frontend.';

-- Indexes
CREATE INDEX IF NOT EXISTS interview_sessions_user_id_idx
    ON public.interview_sessions (user_id);

CREATE INDEX IF NOT EXISTS interview_sessions_user_created_idx
    ON public.interview_sessions (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS interview_sessions_status_idx
    ON public.interview_sessions (user_id, status)
    WHERE status IN ('in_progress', 'configured');  -- partial: active sessions only

CREATE INDEX IF NOT EXISTS interview_sessions_role_idx
    ON public.interview_sessions (user_id, target_role);

CREATE INDEX IF NOT EXISTS interview_sessions_resume_id_idx
    ON public.interview_sessions (resume_id)
    WHERE resume_id IS NOT NULL;

-- Auto-maintain updated_at
CREATE TRIGGER interview_sessions_updated_at
    BEFORE UPDATE ON public.interview_sessions
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- Trigger: auto-set started_at when first question is answered
CREATE OR REPLACE FUNCTION public.handle_interview_session_status()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    -- Auto-set started_at on first transition to in_progress
    IF OLD.status = 'configured' AND NEW.status = 'in_progress' AND NEW.started_at IS NULL THEN
        NEW.started_at = NOW();
    END IF;

    -- Auto-set completed_at on completion
    IF NEW.status = 'completed' AND NEW.completed_at IS NULL THEN
        NEW.completed_at = NOW();
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER interview_session_status_transitions
    BEFORE UPDATE OF status ON public.interview_sessions
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_interview_session_status();


-- ---------------------------------------------------------------------------
-- TABLE: public.job_match_analyses
-- Stores the result of each "Analyze match" action on /dashboard/job-match.
-- Keeps history so users can compare multiple JDs against their resume.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.job_match_analyses (
    id                  uuid            PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id             uuid            NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    resume_id           uuid            REFERENCES public.resumes(id) ON DELETE SET NULL,
    career_goal_id      uuid            REFERENCES public.career_goals(id) ON DELETE SET NULL,

    -- Input
    job_title           text,           -- extracted from JD by AI
    company_name        text,           -- extracted from JD by AI
    job_description_raw text            NOT NULL,   -- full paste from user
    job_description_hash text           NOT NULL,   -- SHA-256 for dedup

    -- Results (populated by /api/job-match)
    match_score         smallint        NOT NULL CHECK (match_score BETWEEN 0 AND 100),
    gap_score           smallint        NOT NULL CHECK (gap_score  BETWEEN 0 AND 100),

    matched_skills      text[]          NOT NULL DEFAULT '{}',
    missing_skills      text[]          NOT NULL DEFAULT '{}',
    nice_to_have_skills text[]          NOT NULL DEFAULT '{}',

    -- Confidence per job board (mirrors frontend jobSources)
    source_predictions  jsonb           NOT NULL DEFAULT '[]',
    -- [{ "source": "LinkedIn", "confidence": 71 }, ...]

    -- AI narrative
    fit_summary         text,           -- 2-3 sentence fit assessment
    recommendation      text,           -- e.g. "Apply with tailored cover letter"

    -- Audit
    created_at          timestamptz     NOT NULL DEFAULT NOW(),

    -- Constraints
    CONSTRAINT job_match_score_gap_sum CHECK (match_score + gap_score <= 100),
    CONSTRAINT job_match_jd_not_empty   CHECK (length(trim(job_description_raw)) >= 50),
    CONSTRAINT job_match_hash_length    CHECK (length(job_description_hash) = 64)  -- SHA-256 hex
);

COMMENT ON TABLE  public.job_match_analyses IS 'Stored results of job-description match analyses. History preserved per user.';
COMMENT ON COLUMN public.job_match_analyses.job_description_hash IS 'SHA-256 of the raw JD text. Used to detect and skip duplicate analyses.';
COMMENT ON COLUMN public.job_match_analyses.source_predictions IS 'Likelihood this JD originated from each job board.';

-- Indexes
CREATE INDEX IF NOT EXISTS job_match_user_id_idx
    ON public.job_match_analyses (user_id);

CREATE INDEX IF NOT EXISTS job_match_user_created_idx
    ON public.job_match_analyses (user_id, created_at DESC);  -- history list, newest first

CREATE INDEX IF NOT EXISTS job_match_resume_id_idx
    ON public.job_match_analyses (resume_id)
    WHERE resume_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS job_match_score_idx
    ON public.job_match_analyses (user_id, match_score DESC);  -- best matches first

-- Dedup: prevent re-analyzing the same JD against the same resume
CREATE UNIQUE INDEX IF NOT EXISTS job_match_dedup_idx
    ON public.job_match_analyses (resume_id, job_description_hash)
    WHERE resume_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS job_match_hash_idx
    ON public.job_match_analyses (job_description_hash);

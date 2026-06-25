-- =============================================================================
-- MIGRATION 03: Feature Tables — conversations · messages · career_goals · learning_progress
-- Project : AI Career Mentor Pro
-- Run order: THIRD — requires 01 and 02
-- =============================================================================

-- ---------------------------------------------------------------------------
-- TABLE: public.conversations
-- One row per chatbot session. Groups messages under a named conversation.
-- A user can have multiple concurrent conversations (different topics).
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.conversations (
    id                  uuid            PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id             uuid            NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    resume_id           uuid            REFERENCES public.resumes(id) ON DELETE SET NULL,
    -- ↑ When set, this conversation has resume context injected into the system prompt.
    --   SET NULL so conversations survive resume deletion (history preserved).

    -- Display
    title               text            NOT NULL DEFAULT 'New conversation',
    -- Auto-generated from first user message by the /api/chat route.

    -- Context snapshot at conversation start (denormalised for immutability)
    -- Allows replaying the conversation without re-fetching deleted resumes.
    context_snapshot    jsonb,
    -- e.g. { ats_score: 87, top_missing_skills: ["Spark","dbt"], target_role: "Lead Analytics Engineer" }

    -- Audit
    last_message_at     timestamptz,    -- updated by trigger on messages insert
    message_count       int             NOT NULL DEFAULT 0,  -- denormalised counter
    created_at          timestamptz     NOT NULL DEFAULT NOW(),
    updated_at          timestamptz     NOT NULL DEFAULT NOW(),

    -- Constraints
    CONSTRAINT conversations_title_length CHECK (length(title) BETWEEN 1 AND 200)
);

COMMENT ON TABLE  public.conversations IS 'Chatbot conversation threads. Each row groups a set of messages.';
COMMENT ON COLUMN public.conversations.resume_id IS 'Optional resume providing RAG context. NULL = general career Q&A.';
COMMENT ON COLUMN public.conversations.context_snapshot IS 'Frozen career snapshot at conversation start. Used to restore context.';
COMMENT ON COLUMN public.conversations.last_message_at IS 'Denormalised. Updated by after-insert trigger on messages.';

-- Indexes
CREATE INDEX IF NOT EXISTS conversations_user_id_idx
    ON public.conversations (user_id);

CREATE INDEX IF NOT EXISTS conversations_user_last_message_idx
    ON public.conversations (user_id, last_message_at DESC NULLS LAST);  -- conversation list, newest first

CREATE INDEX IF NOT EXISTS conversations_resume_id_idx
    ON public.conversations (resume_id)
    WHERE resume_id IS NOT NULL;

-- Auto-maintain updated_at
CREATE TRIGGER conversations_updated_at
    BEFORE UPDATE ON public.conversations
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();


-- ---------------------------------------------------------------------------
-- TABLE: public.messages
-- Stores every chat turn. role = 'system' rows are internal (not shown in UI).
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.messages (
    id                  uuid            PRIMARY KEY DEFAULT uuid_generate_v4(),
    conversation_id     uuid            NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
    user_id             uuid            NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,

    -- Content
    role                public.message_role NOT NULL,
    content             text            NOT NULL,

    -- Token accounting (populated by API route after LLM response)
    prompt_tokens       int,
    completion_tokens   int,
    total_tokens        int,

    -- Model metadata
    model               text,           -- e.g. 'claude-sonnet-4-6', 'gpt-4o'
    finish_reason       text,           -- 'stop' | 'length' | 'content_filter'

    -- RAG provenance: which chunks were injected as context for this message
    context_chunk_ids   uuid[],         -- array of resume_chunks.id used

    -- Audit
    created_at          timestamptz     NOT NULL DEFAULT NOW(),

    -- Constraints
    CONSTRAINT messages_content_not_empty  CHECK (length(trim(content)) > 0),
    CONSTRAINT messages_token_counts_valid CHECK (
        (prompt_tokens IS NULL AND completion_tokens IS NULL AND total_tokens IS NULL) OR
        (prompt_tokens >= 0 AND completion_tokens >= 0 AND
         total_tokens = prompt_tokens + completion_tokens)
    )
);

COMMENT ON TABLE  public.messages IS 'Individual chat turns within a conversation.';
COMMENT ON COLUMN public.messages.role IS 'user | assistant | system. System messages not rendered in UI.';
COMMENT ON COLUMN public.messages.context_chunk_ids IS 'resume_chunks injected as RAG context. Enables retrieval provenance.';

-- Indexes
CREATE INDEX IF NOT EXISTS messages_conversation_id_idx
    ON public.messages (conversation_id);

CREATE INDEX IF NOT EXISTS messages_conversation_created_idx
    ON public.messages (conversation_id, created_at ASC);  -- ordered fetch for chat replay

CREATE INDEX IF NOT EXISTS messages_user_id_idx
    ON public.messages (user_id);

CREATE INDEX IF NOT EXISTS messages_role_idx
    ON public.messages (conversation_id, role)
    WHERE role <> 'system';  -- partial: UI only queries user + assistant messages

CREATE INDEX IF NOT EXISTS messages_context_chunks_gin_idx
    ON public.messages USING gin (context_chunk_ids)
    WHERE context_chunk_ids IS NOT NULL;  -- for reverse-lookup: which messages used this chunk?

-- Trigger: keep conversations.last_message_at and message_count in sync
CREATE OR REPLACE FUNCTION public.handle_message_inserted()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    UPDATE public.conversations
    SET
        last_message_at = NEW.created_at,
        message_count   = message_count + 1,
        updated_at      = NOW()
    WHERE id = NEW.conversation_id;
    RETURN NEW;
END;
$$;

CREATE TRIGGER messages_after_insert
    AFTER INSERT ON public.messages
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_message_inserted();


-- ---------------------------------------------------------------------------
-- TABLE: public.career_goals
-- User-defined target roles and associated metadata.
-- Drives the roadmap, skill gap, and project recommendation pages.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.career_goals (
    id                  uuid            PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id             uuid            NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    resume_id           uuid            REFERENCES public.resumes(id) ON DELETE SET NULL,

    -- Goal definition
    target_role         text            NOT NULL,       -- e.g. "Lead Analytics Engineer"
    target_industry     text,                           -- e.g. "Fintech", "E-commerce"
    target_location     text,                           -- e.g. "Remote", "Bengaluru"
    target_salary_min   numeric(12, 2), -- in local currency (INR lakhs, USD thousands, etc.)
    target_salary_max   numeric(12, 2),
    target_timeline_months int,                         -- e.g. 6, 12, 24

    -- AI-computed gap analysis (populated by /api/skill-gap/analyze)
    matched_skills      text[]          NOT NULL DEFAULT '{}',
    missing_skills      text[]          NOT NULL DEFAULT '{}',
    recommended_skills  jsonb           NOT NULL DEFAULT '[]',
    -- e.g. [{ "name": "Apache Spark", "priority": 92, "reason": "..." }]

    -- AI-generated roadmap stages (populated by /api/roadmap/generate)
    roadmap_stages      jsonb           NOT NULL DEFAULT '[]',
    -- e.g. [{ "stage": "Current Skills", "items": [...] }, ...]
    roadmap_generated_at timestamptz,

    -- Status
    is_active           boolean         NOT NULL DEFAULT true,
    -- Only one goal should be active at a time per user; enforced by partial unique index.

    -- Audit
    created_at          timestamptz     NOT NULL DEFAULT NOW(),
    updated_at          timestamptz     NOT NULL DEFAULT NOW(),

    -- Constraints
    CONSTRAINT career_goals_target_role_length  CHECK (length(trim(target_role)) >= 2),
    CONSTRAINT career_goals_salary_range        CHECK (
        target_salary_min IS NULL OR target_salary_max IS NULL OR
        target_salary_max >= target_salary_min
    ),
    CONSTRAINT career_goals_timeline_positive   CHECK (
        target_timeline_months IS NULL OR target_timeline_months > 0
    )
);

COMMENT ON TABLE  public.career_goals IS 'User-defined career targets. Drives skill gap, roadmap, and project pages.';
COMMENT ON COLUMN public.career_goals.matched_skills IS 'Skills from resume that match the target role. Computed by AI.';
COMMENT ON COLUMN public.career_goals.missing_skills IS 'Skills required by target role not found in resume.';
COMMENT ON COLUMN public.career_goals.recommended_skills IS 'Priority-ordered list of skills to learn, with AI rationale.';
COMMENT ON COLUMN public.career_goals.roadmap_stages IS 'Sequential learning/career stages generated by AI.';

-- Indexes
CREATE INDEX IF NOT EXISTS career_goals_user_id_idx
    ON public.career_goals (user_id);

CREATE INDEX IF NOT EXISTS career_goals_user_active_idx
    ON public.career_goals (user_id)
    WHERE is_active = true;

-- Partial unique: only one active goal per user
CREATE UNIQUE INDEX IF NOT EXISTS career_goals_one_active_per_user_idx
    ON public.career_goals (user_id)
    WHERE is_active = true;

CREATE INDEX IF NOT EXISTS career_goals_resume_id_idx
    ON public.career_goals (resume_id)
    WHERE resume_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS career_goals_target_role_trgm_idx
    ON public.career_goals USING gin (target_role gin_trgm_ops);

-- Auto-maintain updated_at
CREATE TRIGGER career_goals_updated_at
    BEFORE UPDATE ON public.career_goals
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- Trigger: deactivate other goals when a new active goal is set
CREATE OR REPLACE FUNCTION public.handle_career_goal_activated()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NEW.is_active = true AND (OLD IS NULL OR OLD.is_active = false) THEN
        UPDATE public.career_goals
        SET    is_active   = false,
               updated_at  = NOW()
        WHERE  user_id = NEW.user_id
          AND  id      <> NEW.id
          AND  is_active = true;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER career_goal_activated
    AFTER INSERT OR UPDATE OF is_active ON public.career_goals
    FOR EACH ROW
    WHEN (NEW.is_active = true)
    EXECUTE FUNCTION public.handle_career_goal_activated();


-- ---------------------------------------------------------------------------
-- TABLE: public.learning_progress
-- Tracks individual learning items (courses, certs, projects) per career goal.
-- Drives the progress indicators on /dashboard/roadmap.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.learning_progress (
    id                  uuid            PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id             uuid            NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    career_goal_id      uuid            NOT NULL REFERENCES public.career_goals(id) ON DELETE CASCADE,

    -- Resource definition
    resource_type       public.resource_type NOT NULL,
    resource_name       text            NOT NULL,
    resource_url        text,
    provider            text,           -- e.g. "Coursera", "AWS", "Udemy"
    skill_tag           text,           -- which missing skill this resource addresses
    estimated_hours     int,            -- study time estimate

    -- Progress
    status              public.progress_status NOT NULL DEFAULT 'not_started',
    progress_pct        smallint        NOT NULL DEFAULT 0
                                        CHECK (progress_pct BETWEEN 0 AND 100),
    started_at          timestamptz,
    completed_at        timestamptz,
    notes               text,           -- user's own notes on this resource

    -- Audit
    created_at          timestamptz     NOT NULL DEFAULT NOW(),
    updated_at          timestamptz     NOT NULL DEFAULT NOW(),

    -- Constraints
    CONSTRAINT learning_progress_name_length    CHECK (length(trim(resource_name)) >= 2),
    CONSTRAINT learning_progress_url_format     CHECK (resource_url IS NULL OR resource_url ~* '^https?://'),
    CONSTRAINT learning_progress_hours_positive CHECK (estimated_hours IS NULL OR estimated_hours > 0),
    CONSTRAINT learning_progress_completed_logic CHECK (
        (status <> 'completed' AND completed_at IS NULL) OR
        (status = 'completed'  AND completed_at IS NOT NULL)
    ),
    CONSTRAINT learning_progress_pct_status_logic CHECK (
        (status = 'completed'  AND progress_pct = 100) OR
        (status = 'not_started' AND progress_pct = 0)  OR
        (status IN ('in_progress', 'skipped'))
    )
);

COMMENT ON TABLE  public.learning_progress IS 'Individual learning item tracking per career goal. Powers the roadmap page.';
COMMENT ON COLUMN public.learning_progress.skill_tag IS 'Which career_goals.missing_skills entry this item addresses.';
COMMENT ON COLUMN public.learning_progress.progress_pct IS '0–100 completion percentage. 100 required when status = completed.';

-- Indexes
CREATE INDEX IF NOT EXISTS learning_progress_user_id_idx
    ON public.learning_progress (user_id);

CREATE INDEX IF NOT EXISTS learning_progress_goal_id_idx
    ON public.learning_progress (career_goal_id);

CREATE INDEX IF NOT EXISTS learning_progress_status_idx
    ON public.learning_progress (user_id, status);

CREATE INDEX IF NOT EXISTS learning_progress_skill_tag_idx
    ON public.learning_progress (career_goal_id, skill_tag)
    WHERE skill_tag IS NOT NULL;

CREATE INDEX IF NOT EXISTS learning_progress_in_progress_idx
    ON public.learning_progress (user_id, updated_at DESC)
    WHERE status = 'in_progress';  -- partial: dashboard "continue learning" widget

-- Auto-maintain updated_at
CREATE TRIGGER learning_progress_updated_at
    BEFORE UPDATE ON public.learning_progress
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- Trigger: auto-set started_at on first progress
CREATE OR REPLACE FUNCTION public.handle_learning_progress_status()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    -- Auto-set started_at when transitioning from not_started
    IF OLD.status = 'not_started' AND NEW.status = 'in_progress' AND NEW.started_at IS NULL THEN
        NEW.started_at = NOW();
    END IF;

    -- Auto-set completed_at when status becomes completed
    IF NEW.status = 'completed' AND NEW.completed_at IS NULL THEN
        NEW.completed_at = NOW();
        NEW.progress_pct = 100;
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER learning_progress_status_transitions
    BEFORE UPDATE OF status ON public.learning_progress
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_learning_progress_status();

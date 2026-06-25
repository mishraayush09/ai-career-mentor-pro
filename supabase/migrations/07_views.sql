-- =============================================================================
-- MIGRATION 07: Views & Materialized Views
-- Project : AI Career Mentor Pro
-- Run order: SEVENTH — requires 02, 03, 04, 05
--
-- Views provide pre-joined, RLS-respecting read interfaces for the API routes.
-- They eliminate repetitive JOIN logic in the application layer.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- VIEW: user_dashboard_summary
-- Powers the main /dashboard page KPI cards and chart data.
-- Returns one row per user; columns mirror the frontend kpis[] array.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE VIEW public.user_dashboard_summary
WITH (security_invoker = true)   -- RLS of underlying tables is enforced
AS
SELECT
    p.id                        AS user_id,
    p.full_name,
    p.current_title,
    p.plan,

    -- Active resume
    r.id                        AS resume_id,
    r.original_filename,
    r.ats_score,
    r.ats_breakdown,
    r.parsed_profile,
    r.status                    AS resume_status,
    r.created_at                AS resume_uploaded_at,

    -- Active career goal
    cg.id                       AS career_goal_id,
    cg.target_role,
    cg.matched_skills,
    cg.missing_skills,
    cg.recommended_skills,

    -- Computed KPIs (derived from latest analysis)
    COALESCE(r.ats_score, 0)    AS ats_score_kpi,

    -- Latest job match score
    (
        SELECT jma.match_score
        FROM   public.job_match_analyses jma
        WHERE  jma.user_id   = p.id
          AND  jma.resume_id = r.id
        ORDER  BY jma.created_at DESC
        LIMIT  1
    )                           AS latest_job_match_score,

    -- Learning progress summary
    (
        SELECT json_build_object(
            'total',       COUNT(*),
            'completed',   COUNT(*) FILTER (WHERE lp.status = 'completed'),
            'in_progress', COUNT(*) FILTER (WHERE lp.status = 'in_progress')
        )
        FROM   public.learning_progress lp
        WHERE  lp.career_goal_id = cg.id
    )                           AS learning_summary,

    -- Most recent interview score
    (
        SELECT overall_score
        FROM   public.interview_sessions ist
        WHERE  ist.user_id = p.id
          AND  ist.status  = 'completed'
        ORDER  BY ist.completed_at DESC
        LIMIT  1
    )                           AS latest_interview_score,

    -- Chat activity
    (
        SELECT COUNT(*)
        FROM   public.conversations c
        WHERE  c.user_id = p.id
    )                           AS total_conversations

FROM       public.profiles           p
LEFT JOIN  public.resumes            r   ON r.id      = public.get_active_resume(p.id)
LEFT JOIN  public.career_goals       cg  ON cg.user_id = p.id AND cg.is_active = true;

COMMENT ON VIEW public.user_dashboard_summary IS
    'Single-row per user summary for the /dashboard page. Uses security_invoker so RLS applies.';


-- ---------------------------------------------------------------------------
-- VIEW: resume_with_chunks_count
-- Used by the resume management UI to show processing state.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE VIEW public.resume_with_chunks_count
WITH (security_invoker = true)
AS
SELECT
    r.*,
    COUNT(DISTINCT rc.id)   AS chunk_count,
    COUNT(DISTINCT re.id)   AS embedding_count,
    -- Processing completeness: 0.0 → 1.0
    CASE
        WHEN r.status = 'ready'    THEN 1.0
        WHEN r.status = 'failed'   THEN 0.0
        WHEN r.status = 'embedding' THEN
            ROUND(
                COUNT(DISTINCT re.id)::numeric /
                NULLIF(COUNT(DISTINCT rc.id), 0),
                2
            )
        ELSE 0.0
    END                     AS processing_progress
FROM       public.resumes            r
LEFT JOIN  public.resume_chunks      rc ON rc.resume_id = r.id
LEFT JOIN  public.resume_embeddings  re ON re.resume_id = r.id
GROUP BY   r.id;

COMMENT ON VIEW public.resume_with_chunks_count IS
    'Resumes with chunk/embedding counts and processing progress (0.0–1.0).';


-- ---------------------------------------------------------------------------
-- VIEW: conversation_with_last_message
-- Used by the chatbot sidebar to render conversation history list.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE VIEW public.conversation_with_last_message
WITH (security_invoker = true)
AS
SELECT
    c.*,
    m.content           AS last_message_content,
    m.role              AS last_message_role
FROM       public.conversations  c
LEFT JOIN  public.messages       m
    ON  m.conversation_id = c.id
    AND m.created_at = (
        SELECT MAX(m2.created_at)
        FROM   public.messages m2
        WHERE  m2.conversation_id = c.id
          AND  m2.role <> 'system'
    );

COMMENT ON VIEW public.conversation_with_last_message IS
    'Conversations with the most recent non-system message content for list previews.';


-- ---------------------------------------------------------------------------
-- VIEW: interview_session_summary
-- Powers the interview history list on /dashboard/interview.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE VIEW public.interview_session_summary
WITH (security_invoker = true)
AS
SELECT
    ist.id,
    ist.user_id,
    ist.target_role,
    ist.interview_type,
    ist.status,
    ist.overall_score,
    ist.score_breakdown,
    ist.strengths,
    ist.improvements,
    ist.started_at,
    ist.completed_at,
    ist.created_at,
    -- Answer completion rate
    jsonb_array_length(ist.answers)     AS answers_submitted,
    jsonb_array_length(ist.questions)   AS questions_total,
    -- Duration in minutes
    CASE
        WHEN ist.completed_at IS NOT NULL AND ist.started_at IS NOT NULL
        THEN EXTRACT(EPOCH FROM (ist.completed_at - ist.started_at)) / 60
        ELSE NULL
    END                                 AS duration_minutes
FROM public.interview_sessions ist;

COMMENT ON VIEW public.interview_session_summary IS
    'Interview sessions with computed completion rate and duration. For the interview history UI.';


-- ---------------------------------------------------------------------------
-- VIEW: learning_progress_by_skill
-- Groups learning items by skill_tag for the roadmap page progress bars.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE VIEW public.learning_progress_by_skill
WITH (security_invoker = true)
AS
SELECT
    lp.user_id,
    lp.career_goal_id,
    lp.skill_tag,
    COUNT(*)                                                AS total_resources,
    COUNT(*) FILTER (WHERE lp.status = 'completed')        AS completed_resources,
    COUNT(*) FILTER (WHERE lp.status = 'in_progress')      AS in_progress_resources,
    ROUND(
        AVG(lp.progress_pct), 0
    )                                                       AS avg_progress_pct,
    -- Aggregate status: 'completed' only when ALL items done
    CASE
        WHEN COUNT(*) = COUNT(*) FILTER (WHERE lp.status = 'completed')
            THEN 'completed'
        WHEN COUNT(*) FILTER (WHERE lp.status IN ('in_progress','completed')) > 0
            THEN 'in_progress'
        ELSE 'not_started'
    END                                                     AS skill_status
FROM public.learning_progress lp
GROUP BY lp.user_id, lp.career_goal_id, lp.skill_tag;

COMMENT ON VIEW public.learning_progress_by_skill IS
    'Aggregates learning_progress by skill_tag. Powers the roadmap page skill progress bars.';

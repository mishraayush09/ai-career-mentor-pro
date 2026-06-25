-- =============================================================================
-- MIGRATION 05: Row Level Security — All Tables
-- Project : AI Career Mentor Pro
-- Run order: FIFTH — requires 02, 03, 04
--
-- Policy naming convention:
--   "{table}_{operation}_{actor}"
--   e.g. "profiles_select_owner", "resumes_insert_owner"
--
-- Design principles:
--   1. RLS enabled on EVERY table — deny-by-default
--   2. Users can only access their own rows (user_id = auth.uid())
--   3. Service role bypasses RLS (for API routes using service key)
--   4. No public/anonymous read access to any user data
--   5. Separate INSERT / SELECT / UPDATE / DELETE policies for clarity
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Helper: reusable inline expression for "this row belongs to current user"
-- We define it as a helper comment — actual auth.uid() is inlined per policy.
-- ---------------------------------------------------------------------------

-- ==========================================================================
-- profiles
-- ==========================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Users can read their own profile
CREATE POLICY profiles_select_owner
    ON public.profiles
    FOR SELECT
    USING (auth.uid() = id);

-- Users can update their own profile
CREATE POLICY profiles_update_owner
    ON public.profiles
    FOR UPDATE
    USING      (auth.uid() = id)
    WITH CHECK (auth.uid() = id);

-- INSERT handled exclusively by handle_new_user() trigger (SECURITY DEFINER)
-- Direct INSERT from client is intentionally blocked to prevent spoofing.
-- No INSERT policy = deny.

-- DELETE not allowed by users — handled by auth.users cascade only
-- No DELETE policy = deny for users (cascade from auth.users handles cleanup).


-- ==========================================================================
-- resumes
-- ==========================================================================

ALTER TABLE public.resumes ENABLE ROW LEVEL SECURITY;

CREATE POLICY resumes_select_owner
    ON public.resumes
    FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY resumes_insert_owner
    ON public.resumes
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY resumes_update_owner
    ON public.resumes
    FOR UPDATE
    USING      (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY resumes_delete_owner
    ON public.resumes
    FOR DELETE
    USING (auth.uid() = user_id);


-- ==========================================================================
-- resume_chunks
-- ==========================================================================

ALTER TABLE public.resume_chunks ENABLE ROW LEVEL SECURITY;

CREATE POLICY resume_chunks_select_owner
    ON public.resume_chunks
    FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY resume_chunks_insert_owner
    ON public.resume_chunks
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);

-- Chunks are immutable after creation — no UPDATE policy.
-- Re-chunking = DELETE all + re-INSERT.

CREATE POLICY resume_chunks_delete_owner
    ON public.resume_chunks
    FOR DELETE
    USING (auth.uid() = user_id);


-- ==========================================================================
-- resume_embeddings
-- ==========================================================================

ALTER TABLE public.resume_embeddings ENABLE ROW LEVEL SECURITY;

-- Embeddings are accessed by joining through resume_chunks.
-- The SELECT policy enforces ownership via sub-select.
CREATE POLICY resume_embeddings_select_owner
    ON public.resume_embeddings
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1
            FROM   public.resume_chunks rc
            WHERE  rc.id      = resume_embeddings.chunk_id
              AND  rc.user_id = auth.uid()
        )
    );

-- INSERT / DELETE allowed for the owner (via their chunk ownership).
-- The API route uses the service role key, so these policies are primarily
-- for defence-in-depth if the anon key is ever mistakenly used.
CREATE POLICY resume_embeddings_insert_owner
    ON public.resume_embeddings
    FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1
            FROM   public.resume_chunks rc
            WHERE  rc.id      = resume_embeddings.chunk_id
              AND  rc.user_id = auth.uid()
        )
    );

CREATE POLICY resume_embeddings_delete_owner
    ON public.resume_embeddings
    FOR DELETE
    USING (
        EXISTS (
            SELECT 1
            FROM   public.resume_chunks rc
            WHERE  rc.id      = resume_embeddings.chunk_id
              AND  rc.user_id = auth.uid()
        )
    );


-- ==========================================================================
-- conversations
-- ==========================================================================

ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;

CREATE POLICY conversations_select_owner
    ON public.conversations
    FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY conversations_insert_owner
    ON public.conversations
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY conversations_update_owner
    ON public.conversations
    FOR UPDATE
    USING      (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY conversations_delete_owner
    ON public.conversations
    FOR DELETE
    USING (auth.uid() = user_id);


-- ==========================================================================
-- messages
-- ==========================================================================

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY messages_select_owner
    ON public.messages
    FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY messages_insert_owner
    ON public.messages
    FOR INSERT
    WITH CHECK (
        auth.uid() = user_id
        AND
        -- Prevent writing to another user's conversation
        EXISTS (
            SELECT 1
            FROM   public.conversations c
            WHERE  c.id      = messages.conversation_id
              AND  c.user_id = auth.uid()
        )
    );

-- Messages are immutable after creation — no UPDATE policy.

CREATE POLICY messages_delete_owner
    ON public.messages
    FOR DELETE
    USING (auth.uid() = user_id);


-- ==========================================================================
-- career_goals
-- ==========================================================================

ALTER TABLE public.career_goals ENABLE ROW LEVEL SECURITY;

CREATE POLICY career_goals_select_owner
    ON public.career_goals
    FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY career_goals_insert_owner
    ON public.career_goals
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY career_goals_update_owner
    ON public.career_goals
    FOR UPDATE
    USING      (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY career_goals_delete_owner
    ON public.career_goals
    FOR DELETE
    USING (auth.uid() = user_id);


-- ==========================================================================
-- learning_progress
-- ==========================================================================

ALTER TABLE public.learning_progress ENABLE ROW LEVEL SECURITY;

CREATE POLICY learning_progress_select_owner
    ON public.learning_progress
    FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY learning_progress_insert_owner
    ON public.learning_progress
    FOR INSERT
    WITH CHECK (
        auth.uid() = user_id
        AND
        -- Enforce the career goal belongs to this user
        EXISTS (
            SELECT 1
            FROM   public.career_goals cg
            WHERE  cg.id      = learning_progress.career_goal_id
              AND  cg.user_id = auth.uid()
        )
    );

CREATE POLICY learning_progress_update_owner
    ON public.learning_progress
    FOR UPDATE
    USING      (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY learning_progress_delete_owner
    ON public.learning_progress
    FOR DELETE
    USING (auth.uid() = user_id);


-- ==========================================================================
-- interview_sessions
-- ==========================================================================

ALTER TABLE public.interview_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY interview_sessions_select_owner
    ON public.interview_sessions
    FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY interview_sessions_insert_owner
    ON public.interview_sessions
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY interview_sessions_update_owner
    ON public.interview_sessions
    FOR UPDATE
    USING      (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY interview_sessions_delete_owner
    ON public.interview_sessions
    FOR DELETE
    USING (auth.uid() = user_id);


-- ==========================================================================
-- job_match_analyses
-- ==========================================================================

ALTER TABLE public.job_match_analyses ENABLE ROW LEVEL SECURITY;

CREATE POLICY job_match_analyses_select_owner
    ON public.job_match_analyses
    FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY job_match_analyses_insert_owner
    ON public.job_match_analyses
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);

-- Analyses are immutable once written — no UPDATE policy.
-- Re-analysis = new row (history is preserved).

CREATE POLICY job_match_analyses_delete_owner
    ON public.job_match_analyses
    FOR DELETE
    USING (auth.uid() = user_id);


-- ==========================================================================
-- Verification query (run after applying to confirm all tables are secured)
-- ==========================================================================

-- SELECT
--     schemaname,
--     tablename,
--     rowsecurity AS rls_enabled,
--     (SELECT count(*) FROM pg_policies p WHERE p.tablename = t.tablename) AS policy_count
-- FROM pg_tables t
-- WHERE schemaname = 'public'
-- ORDER BY tablename;

-- =============================================================================
-- MIGRATION 06: Storage — Bucket Configuration & Access Policies
-- Project : AI Career Mentor Pro
-- Run order: SIXTH — requires 02 (profiles + resumes tables)
--
-- Buckets created:
--   resumes         — private, user-scoped PDF storage
--   avatars         — private, user-scoped profile photos
--
-- Storage path conventions (enforced by INSERT policies):
--   resumes : {user_id}/{resume_uuid}.pdf
--   avatars : {user_id}/avatar.{ext}
--
-- All Supabase Storage RLS policies live in the storage schema and target
-- the storage.objects table.
-- =============================================================================


-- ---------------------------------------------------------------------------
-- BUCKET: resumes
-- Private bucket — no public URL access.
-- Files are served via signed URLs generated server-side by the API routes.
-- ---------------------------------------------------------------------------

INSERT INTO storage.buckets (
    id,
    name,
    public,
    file_size_limit,
    allowed_mime_types
)
VALUES (
    'resumes',
    'resumes',
    false,                          -- NOT public: signed URLs required
    10485760,                       -- 10 MB max per file
    ARRAY['application/pdf']        -- PDF only
)
ON CONFLICT (id) DO UPDATE SET
    public             = EXCLUDED.public,
    file_size_limit    = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;


-- ---------------------------------------------------------------------------
-- BUCKET: avatars
-- Private bucket for profile photo uploads.
-- Served via signed URL or public URL if you later flip public = true.
-- ---------------------------------------------------------------------------

INSERT INTO storage.buckets (
    id,
    name,
    public,
    file_size_limit,
    allowed_mime_types
)
VALUES (
    'avatars',
    'avatars',
    false,                          -- private; change to true for public CDN
    2097152,                        -- 2 MB max per avatar
    ARRAY[
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/gif'
    ]
)
ON CONFLICT (id) DO UPDATE SET
    public             = EXCLUDED.public,
    file_size_limit    = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;


-- ==========================================================================
-- STORAGE RLS: resumes bucket
-- ==========================================================================

-- SELECT (download / generate signed URL)
-- Users can only read files inside their own user_id folder.
CREATE POLICY "resumes_select_owner"
    ON storage.objects
    FOR SELECT
    USING (
        bucket_id = 'resumes'
        AND auth.uid()::text = (storage.foldername(name))[1]
    );

-- INSERT (upload)
-- Path MUST start with the authenticated user's UUID.
-- Enforces: {user_id}/{anything}.pdf
CREATE POLICY "resumes_insert_owner"
    ON storage.objects
    FOR INSERT
    WITH CHECK (
        bucket_id = 'resumes'
        AND auth.uid()::text = (storage.foldername(name))[1]
        AND storage.extension(name) = 'pdf'
        -- Prevent directory traversal: only one level of nesting
        AND array_length(string_to_array(name, '/'), 1) = 2
    );

-- UPDATE (replace / overwrite)
-- Same path ownership check as INSERT.
CREATE POLICY "resumes_update_owner"
    ON storage.objects
    FOR UPDATE
    USING (
        bucket_id = 'resumes'
        AND auth.uid()::text = (storage.foldername(name))[1]
    )
    WITH CHECK (
        bucket_id = 'resumes'
        AND auth.uid()::text = (storage.foldername(name))[1]
    );

-- DELETE
-- Users can delete their own files (e.g. "remove resume" button in settings).
CREATE POLICY "resumes_delete_owner"
    ON storage.objects
    FOR DELETE
    USING (
        bucket_id = 'resumes'
        AND auth.uid()::text = (storage.foldername(name))[1]
    );


-- ==========================================================================
-- STORAGE RLS: avatars bucket
-- ==========================================================================

CREATE POLICY "avatars_select_owner"
    ON storage.objects
    FOR SELECT
    USING (
        bucket_id = 'avatars'
        AND auth.uid()::text = (storage.foldername(name))[1]
    );

CREATE POLICY "avatars_insert_owner"
    ON storage.objects
    FOR INSERT
    WITH CHECK (
        bucket_id = 'avatars'
        AND auth.uid()::text = (storage.foldername(name))[1]
        AND storage.extension(name) IN ('jpg', 'jpeg', 'png', 'webp', 'gif')
        AND array_length(string_to_array(name, '/'), 1) = 2
    );

CREATE POLICY "avatars_update_owner"
    ON storage.objects
    FOR UPDATE
    USING (
        bucket_id = 'avatars'
        AND auth.uid()::text = (storage.foldername(name))[1]
    )
    WITH CHECK (
        bucket_id = 'avatars'
        AND auth.uid()::text = (storage.foldername(name))[1]
    );

CREATE POLICY "avatars_delete_owner"
    ON storage.objects
    FOR DELETE
    USING (
        bucket_id = 'avatars'
        AND auth.uid()::text = (storage.foldername(name))[1]
    );

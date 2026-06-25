-- =============================================================================
-- MIGRATION 09: Development Seed Data
-- Project : AI Career Mentor Pro
-- Run order: LAST — only in development / staging environments
-- WARNING : Never run in production.
--
-- Creates a deterministic test user matching the hardcoded mock data in
-- lib/data.ts so the UI can be verified with real DB rows before auth is wired.
--
-- Test credentials:
--   Email    : aarav.sharma@gmail.com
--   Password : TestPassword123!
--   UUID     : a0000000-0000-0000-0000-000000000001  (hardcoded for reproducibility)
-- =============================================================================

-- NOTE: Supabase Auth users must be created via the Auth API or Dashboard.
-- The INSERT below seeds the public.profiles row only.
-- Use Supabase Dashboard → Authentication → Users → "Add user" to create
-- the auth.users row with the above credentials first.

DO $$
DECLARE
    v_user_id        uuid := 'a0000000-0000-0000-0000-000000000001';
    v_resume_id      uuid := 'b0000000-0000-0000-0000-000000000001';
    v_goal_id        uuid := 'c0000000-0000-0000-0000-000000000001';
    v_conv_id        uuid := 'd0000000-0000-0000-0000-000000000001';
BEGIN

-- --------------------------------------------------------------------------
-- profiles
-- --------------------------------------------------------------------------
INSERT INTO public.profiles (
    id,
    email,
    full_name,
    current_title,
    location,
    phone,
    plan,
    notify_weekly_report,
    notify_job_alerts,
    notify_interview_reminders,
    notify_product_updates
) VALUES (
    v_user_id,
    'aarav.sharma@gmail.com',
    'Aarav Sharma',
    'Senior Data Analyst',
    'Bengaluru, India',
    '+91 98765 43210',
    'pro',
    true,
    true,
    false,
    true
) ON CONFLICT (id) DO NOTHING;


-- --------------------------------------------------------------------------
-- resumes — seed one "ready" resume so all dashboard pages have data
-- --------------------------------------------------------------------------
INSERT INTO public.resumes (
    id,
    user_id,
    storage_path,
    original_filename,
    file_size_bytes,
    status,
    raw_text,
    page_count,
    parsed_profile,
    parsed_at,
    ats_score,
    ats_breakdown,
    ats_analyzed_at
) VALUES (
    v_resume_id,
    v_user_id,
    v_user_id || '/Aarav_Sharma_Resume.pdf',
    'Aarav_Sharma_Resume.pdf',
    219136,       -- 214 KB
    'ready',
    'Aarav Sharma | Senior Data Analyst | Bengaluru, India | aarav.sharma@gmail.com | +91 98765 43210
    
SUMMARY
Senior Data Analyst with 6+ years building data pipelines, forecasting models, and analytics dashboards in high-growth e-commerce environments.

EXPERIENCE
Senior Data Analyst | Flipkart | 2021 — Present
Led a team of 4 analysts building demand forecasting models, improving inventory accuracy by 23%.

Data Analyst | Swiggy | 2019 — 2021
Built A/B testing pipelines and self-serve dashboards used by 200+ stakeholders.

EDUCATION
M.Sc. Data Science | IIT Bombay | 2017 — 2019
B.Tech Computer Science | Delhi Technological University | 2013 — 2017

SKILLS
Python, SQL, Tableau, Power BI, Machine Learning, Statistics, Excel, AWS, Data Visualization, A/B Testing

CERTIFICATIONS
Google Data Analytics Professional
AWS Certified Data Analytics — Specialty
Tableau Desktop Specialist

PROJECTS
Customer churn prediction engine (XGBoost)
Real-time sales analytics dashboard (Power BI)
NLP-based review sentiment classifier',
    2,
    '{
        "name": "Aarav Sharma",
        "email": "aarav.sharma@gmail.com",
        "phone": "+91 98765 43210",
        "location": "Bengaluru, India",
        "summary": "Senior Data Analyst with 6+ years building data pipelines, forecasting models, and analytics dashboards in high-growth e-commerce environments.",
        "skills": ["Python","SQL","Tableau","Power BI","Machine Learning","Statistics","Excel","AWS","Data Visualization","A/B Testing"],
        "experience": [
            {"role":"Senior Data Analyst","company":"Flipkart","period":"2021 — Present","summary":"Led a team of 4 analysts building demand forecasting models, improving inventory accuracy by 23%."},
            {"role":"Data Analyst","company":"Swiggy","period":"2019 — 2021","summary":"Built A/B testing pipelines and self-serve dashboards used by 200+ stakeholders."}
        ],
        "education": [
            {"degree":"M.Sc. Data Science","school":"Indian Institute of Technology, Bombay","year":"2017 — 2019"},
            {"degree":"B.Tech Computer Science","school":"Delhi Technological University","year":"2013 — 2017"}
        ],
        "certifications": [
            "Google Data Analytics Professional",
            "AWS Certified Data Analytics — Specialty",
            "Tableau Desktop Specialist"
        ],
        "projects": [
            "Customer churn prediction engine (XGBoost)",
            "Real-time sales analytics dashboard (Power BI)",
            "NLP-based review sentiment classifier"
        ]
    }'::jsonb,
    NOW() - INTERVAL '2 hours',
    87,
    '{"keyword_coverage":84,"formatting":91,"recruiter_readiness":79,"section_completeness":88,"quantified_impact":72}'::jsonb,
    NOW() - INTERVAL '1 hour'
) ON CONFLICT (id) DO NOTHING;


-- --------------------------------------------------------------------------
-- career_goals
-- --------------------------------------------------------------------------
INSERT INTO public.career_goals (
    id,
    user_id,
    resume_id,
    target_role,
    target_industry,
    target_location,
    target_timeline_months,
    matched_skills,
    missing_skills,
    recommended_skills,
    roadmap_stages,
    roadmap_generated_at,
    is_active
) VALUES (
    v_goal_id,
    v_user_id,
    v_resume_id,
    'Lead Analytics Engineer',
    'E-commerce',
    'Bengaluru, India',
    12,
    ARRAY['Python','SQL','Tableau','Machine Learning','Statistics','Data Visualization','A/B Testing','Excel'],
    ARRAY['Apache Spark','dbt','Snowflake','Airflow','Looker'],
    '[
        {"name":"Apache Spark","priority":92,"reason":"Required for large-scale distributed processing in modern data stacks."},
        {"name":"Snowflake","priority":85,"reason":"Most in-demand cloud DW for Analytics Engineer roles in 2025."},
        {"name":"dbt","priority":78,"reason":"Standard transformation layer in the modern data stack."},
        {"name":"Airflow","priority":71,"reason":"Orchestration skill expected at the Lead level."},
        {"name":"Looker","priority":64,"reason":"Preferred BI tool at enterprise companies targeting your experience level."}
    ]'::jsonb,
    '[
        {"stage":"Current Skills","items":["Python","SQL","Tableau","Statistics","Machine Learning"]},
        {"stage":"Missing Skills","items":["Apache Spark","Snowflake","dbt","Airflow"]},
        {"stage":"Recommended Courses","items":["Data Engineering on AWS","Advanced SQL for Analytics","dbt Fundamentals"]},
        {"stage":"Projects","items":["Build an end-to-end ELT pipeline","Ship a real-time analytics dashboard"]},
        {"stage":"Certifications","items":["AWS Data Engineer Associate","SnowPro Core"]},
        {"stage":"Target Job","items":["Lead Analytics Engineer","Senior Data Scientist"]}
    ]'::jsonb,
    NOW() - INTERVAL '30 minutes',
    true
) ON CONFLICT (id) DO NOTHING;


-- --------------------------------------------------------------------------
-- learning_progress — a few items to populate the roadmap page
-- --------------------------------------------------------------------------
INSERT INTO public.learning_progress (
    user_id,
    career_goal_id,
    resource_type,
    resource_name,
    provider,
    skill_tag,
    estimated_hours,
    status,
    progress_pct
) VALUES
    (v_user_id, v_goal_id, 'course', 'Data Engineering on AWS', 'AWS', 'Apache Spark', 40, 'in_progress', 35),
    (v_user_id, v_goal_id, 'course', 'dbt Fundamentals', 'dbt Labs', 'dbt', 8, 'not_started', 0),
    (v_user_id, v_goal_id, 'course', 'Snowflake for Data Engineers', 'Coursera', 'Snowflake', 12, 'not_started', 0),
    (v_user_id, v_goal_id, 'certification', 'AWS Data Engineer Associate', 'AWS', 'Apache Spark', 60, 'not_started', 0),
    (v_user_id, v_goal_id, 'certification', 'SnowPro Core', 'Snowflake', 'Snowflake', 20, 'not_started', 0),
    (v_user_id, v_goal_id, 'project', 'End-to-end ELT pipeline', NULL, 'dbt', 30, 'not_started', 0);


-- --------------------------------------------------------------------------
-- conversations — seed the starter conversation matching the chatbot mock
-- --------------------------------------------------------------------------
INSERT INTO public.conversations (
    id,
    user_id,
    resume_id,
    title,
    context_snapshot,
    message_count
) VALUES (
    v_conv_id,
    v_user_id,
    v_resume_id,
    'Career strategy session',
    '{"ats_score":87,"top_missing_skills":["Apache Spark","dbt","Snowflake"],"target_role":"Lead Analytics Engineer"}'::jsonb,
    2
) ON CONFLICT (id) DO NOTHING;


-- messages — the initial greeting + one exchange
INSERT INTO public.messages (
    conversation_id,
    user_id,
    role,
    content
) VALUES
(
    v_conv_id,
    v_user_id,
    'assistant',
    'Hi Aarav! I''m your AI Career Assistant. Ask me anything about your resume, ATS score, skills, certifications, salary, or interview prep.'
),
(
    v_conv_id,
    v_user_id,
    'user',
    'How can I improve my ATS score?'
),
(
    v_conv_id,
    v_user_id,
    'assistant',
    'To improve your ATS score: mirror keywords from the job description, use standard section headings, quantify achievements with numbers, and avoid tables or images that parsers can''t read. Your current score is 87 — adding ''Snowflake'' and ''dbt'' would push it past 90.'
);

END $$;

// =============================================================================
// database.types.ts
// Project : AI Career Mentor Pro
// Location : lib/database.types.ts  (place in project root lib/)
//
// Hand-written TypeScript types matching the Supabase schema defined in
// migrations 01–07. These replace the auto-generated output from
// `supabase gen types typescript` for projects that haven't run the CLI yet.
//
// Once you have the Supabase CLI connected to your project, REPLACE this file
// with the CLI-generated output:
//   npx supabase gen types typescript --project-id <your-project-id> > lib/database.types.ts
// =============================================================================

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

// ---------------------------------------------------------------------------
// ENUM types
// ---------------------------------------------------------------------------

export type ResumeStatus      = 'pending' | 'parsing' | 'embedding' | 'ready' | 'failed'
export type SubscriptionPlan  = 'free' | 'pro' | 'enterprise'
export type InterviewStatus   = 'configured' | 'in_progress' | 'completed' | 'abandoned'
export type InterviewType     = 'Technical' | 'HR' | 'Behavioral' | 'Managerial'
export type MessageRole       = 'user' | 'assistant' | 'system'
export type ResourceType      = 'course' | 'certification' | 'book' | 'project' | 'tutorial' | 'video'
export type ProgressStatus    = 'not_started' | 'in_progress' | 'completed' | 'skipped'

// ---------------------------------------------------------------------------
// Parsed profile shape (stored as jsonb in resumes.parsed_profile)
// ---------------------------------------------------------------------------

export interface ParsedEducation {
  degree:   string
  school:   string
  year?:    string
  gpa?:     string
}

export interface ParsedExperience {
  role:       string
  company:    string
  period?:    string
  location?:  string
  summary?:   string
  bullets?:   string[]
}

export interface ParsedProfile {
  name?:            string
  email?:           string
  phone?:           string
  location?:        string
  summary?:         string
  linkedin_url?:    string
  github_url?:      string
  skills:           string[]
  experience:       ParsedExperience[]
  education:        ParsedEducation[]
  certifications:   string[]
  projects:         string[]
}

// ---------------------------------------------------------------------------
// ATS breakdown shape (stored as jsonb in resumes.ats_breakdown)
// ---------------------------------------------------------------------------

export interface ATSBreakdown {
  keyword_coverage:       number   // 0–100
  formatting:             number
  recruiter_readiness:    number
  section_completeness:   number
  quantified_impact:      number
}

// ---------------------------------------------------------------------------
// Recommended skill shape (stored as jsonb in career_goals.recommended_skills)
// ---------------------------------------------------------------------------

export interface RecommendedSkill {
  name:       string
  priority:   number   // 0–100
  reason?:    string
  resources?: string[]
}

// ---------------------------------------------------------------------------
// Roadmap stage shape (stored as jsonb in career_goals.roadmap_stages)
// ---------------------------------------------------------------------------

export interface RoadmapStage {
  stage:        string
  items:        string[]
  description?: string
  timeframe?:   string
}

// ---------------------------------------------------------------------------
// Source prediction shape (job_match_analyses.source_predictions)
// ---------------------------------------------------------------------------

export interface SourcePrediction {
  source:     string
  confidence: number
}

// ---------------------------------------------------------------------------
// Interview question/answer shapes
// ---------------------------------------------------------------------------

export interface InterviewQuestion {
  index:      number
  question:   string
  category?:  string
}

export interface InterviewAnswer {
  index:        number
  answer:       string
  submitted_at: string  // ISO timestamp
  ai_feedback?: string
  score?:       number  // 0–100
}

export interface InterviewScoreBreakdown {
  technical_knowledge?: number
  communication?:       number
  confidence?:          number
  problem_solving?:     number
  leadership?:          number
  domain_knowledge?:    number
}

// ---------------------------------------------------------------------------
// Database shape — mirrors Supabase auto-generated format
// ---------------------------------------------------------------------------

export interface Database {
  public: {
    Tables: {

      // -----------------------------------------------------------------------
      profiles: {
        Row: {
          id:                           string           // uuid
          email:                        string
          full_name:                    string | null
          avatar_url:                   string | null
          current_title:                string | null
          location:                     string | null
          phone:                        string | null
          linkedin_url:                 string | null
          github_url:                   string | null
          website_url:                  string | null
          bio:                          string | null
          plan:                         SubscriptionPlan
          plan_expires_at:              string | null    // timestamptz
          stripe_customer_id:           string | null
          notify_weekly_report:         boolean
          notify_job_alerts:            boolean
          notify_interview_reminders:   boolean
          notify_product_updates:       boolean
          created_at:                   string
          updated_at:                   string
          // migration 10 & 11 additions
          extracted_skills:             string[]
          extracted_technologies:       string[]
          extracted_certifications:     string[]
          extracted_projects:           string[]
          experience_level:             string | null
          total_years_experience:       number | null
          active_resume_id:             string | null
        }
        Insert: {
          id:                           string
          email:                        string
          full_name?:                   string | null
          avatar_url?:                  string | null
          current_title?:               string | null
          location?:                    string | null
          phone?:                       string | null
          linkedin_url?:                string | null
          github_url?:                  string | null
          website_url?:                 string | null
          bio?:                         string | null
          plan?:                        SubscriptionPlan
          plan_expires_at?:             string | null
          stripe_customer_id?:          string | null
          notify_weekly_report?:        boolean
          notify_job_alerts?:           boolean
          notify_interview_reminders?:  boolean
          notify_product_updates?:      boolean
          extracted_skills?:            string[]
          extracted_technologies?:      string[]
          extracted_certifications?:    string[]
          extracted_projects?:          string[]
          experience_level?:            string | null
          total_years_experience?:      number | null
          active_resume_id?:            string | null
        }
        Update: {
          id?:                          string
          email?:                       string
          full_name?:                   string | null
          avatar_url?:                  string | null
          current_title?:               string | null
          location?:                    string | null
          phone?:                       string | null
          linkedin_url?:                string | null
          github_url?:                  string | null
          website_url?:                 string | null
          bio?:                         string | null
          plan?:                        SubscriptionPlan
          plan_expires_at?:             string | null
          stripe_customer_id?:          string | null
          notify_weekly_report?:        boolean
          notify_job_alerts?:           boolean
          notify_interview_reminders?:  boolean
          notify_product_updates?:      boolean
          extracted_skills?:            string[]
          extracted_technologies?:      string[]
          extracted_certifications?:    string[]
          extracted_projects?:          string[]
          experience_level?:            string | null
          total_years_experience?:      number | null
          active_resume_id?:            string | null
        }
      }

      // -----------------------------------------------------------------------
      resumes: {
        Row: {
          id:                 string
          user_id:            string
          storage_path:       string
          storage_bucket:     string
          original_filename:  string
          file_size_bytes:    number
          mime_type:          string
          status:             ResumeStatus
          error_message:      string | null
          raw_text:           string | null
          page_count:         number | null
          parsed_profile:     ParsedProfile | null
          parsed_at:          string | null
          ats_score:          number | null
          ats_breakdown:      ATSBreakdown | null
          ats_analyzed_at:    string | null
          created_at:         string
          updated_at:         string
        }
        Insert: {
          id?:                string
          user_id:            string
          storage_path:       string
          storage_bucket?:    string
          original_filename:  string
          file_size_bytes:    number
          mime_type?:         string
          status?:            ResumeStatus
          error_message?:     string | null
          raw_text?:          string | null
          page_count?:        number | null
          parsed_profile?:    ParsedProfile | null
          parsed_at?:         string | null
          ats_score?:         number | null
          ats_breakdown?:     ATSBreakdown | null
          ats_analyzed_at?:   string | null
        }
        Update: {
          id?:                string
          user_id?:            string
          storage_path?:       string
          storage_bucket?:    string
          original_filename?:  string
          file_size_bytes?:    number
          mime_type?:         string
          status?:            ResumeStatus
          error_message?:     string | null
          raw_text?:          string | null
          page_count?:        number | null
          parsed_profile?:    ParsedProfile | null
          parsed_at?:         string | null
          ats_score?:         number | null
          ats_breakdown?:     ATSBreakdown | null
          ats_analyzed_at?:   string | null
        }
      }

      // -----------------------------------------------------------------------
      resume_chunks: {
        Row: {
          id:             string
          resume_id:      string
          user_id:        string
          chunk_index:    number
          content:        string
          token_count:    number | null
          section_label:  string | null
          metadata:       Json
          created_at:     string
        }
        Insert: {
          id?:            string
          resume_id:      string
          user_id:        string
          chunk_index:    number
          content:        string
          token_count?:   number | null
          section_label?: string | null
          metadata?:      Json
        }
        Update: {
          id?:            string
          resume_id?:      string
          user_id?:        string
          chunk_index?:    number
          content?:        string
          token_count?:   number | null
          section_label?: string | null
          metadata?:      Json
        }
      }

      // -----------------------------------------------------------------------
      resume_embeddings: {
        Row: {
          id:         string
          chunk_id:   string
          resume_id:  string
          embedding:  number[]   // vector(1536) — number[] in TypeScript
          model:      string
          created_at: string
        }
        Insert: {
          id?:        string
          chunk_id:   string
          resume_id:  string
          embedding:  number[]
          model?:     string
        }
        Update: {
          id?:        string
          chunk_id?:   string
          resume_id?:  string
          embedding?:  number[]
          model?:     string
        }
      }

      // -----------------------------------------------------------------------
      resume_extractions: {
        Row: {
          id:                     string
          resume_id:              string
          user_id:                string
          skills:                 string[]
          technologies:           string[]
          education:              Json
          experience:             Json
          certifications:         string[]
          projects:               string[]
          experience_level:       string | null
          total_years_experience: number | null
          enrichment:             Json
          extraction_model:       string
          extracted_at:           string
          created_at:             string
          updated_at:             string
        }
        Insert: {
          id?:                     string
          resume_id:               string
          user_id:                 string
          skills?:                 string[]
          technologies?:           string[]
          education?:              Json
          experience?:             Json
          certifications?:         string[]
          projects?:               string[]
          experience_level?:       string | null
          total_years_experience?: number | null
          enrichment?:             Json
          extraction_model?:       string
          extracted_at?:           string
        }
        Update: {
          id?:                     string
          resume_id?:              string
          user_id?:                string
          skills?:                 string[]
          technologies?:           string[]
          education?:              Json
          experience?:             Json
          certifications?:         string[]
          projects?:               string[]
          experience_level?:       string | null
          total_years_experience?: number | null
          enrichment?:             Json
          extraction_model?:       string
          extracted_at?:           string
        }
      }

      // -----------------------------------------------------------------------
      conversations: {
        Row: {
          id:                 string
          user_id:            string
          resume_id:          string | null
          title:              string
          context_snapshot:   Json | null
          last_message_at:    string | null
          message_count:      number
          created_at:         string
          updated_at:         string
        }
        Insert: {
          id?:                string
          user_id:            string
          resume_id?:         string | null
          title?:             string
          context_snapshot?:  Json | null
          last_message_at?:   string | null
          message_count?:     number
        }
        Update: {
          id?:                string
          user_id?:           string
          resume_id?:         string | null
          title?:             string
          context_snapshot?:  Json | null
          last_message_at?:   string | null
          message_count?:     number
        }
      }

      // -----------------------------------------------------------------------
      messages: {
        Row: {
          id:                 string
          conversation_id:    string
          user_id:            string
          role:               MessageRole
          content:            string
          prompt_tokens:      number | null
          completion_tokens:  number | null
          total_tokens:       number | null
          model:              string | null
          finish_reason:      string | null
          context_chunk_ids:  string[] | null
          created_at:         string
        }
        Insert: {
          id?:                string
          conversation_id:    string
          user_id:            string
          role:               MessageRole
          content:            string
          prompt_tokens?:     number | null
          completion_tokens?: number | null
          total_tokens?:      number | null
          model?:             string | null
          finish_reason?:     string | null
          context_chunk_ids?: string[] | null
        }
        Update: {
          id?:                string
          conversation_id?:   string
          user_id?:           string
          role?:              MessageRole
          content?:           string
          prompt_tokens?:     number | null
          completion_tokens?: number | null
          total_tokens?:      number | null
          model?:             string | null
          finish_reason?:     string | null
          context_chunk_ids?: string[] | null
        }
      }

      // -----------------------------------------------------------------------
      career_goals: {
        Row: {
          id:                     string
          user_id:                string
          resume_id:              string | null
          target_role:            string
          target_industry:        string | null
          target_location:        string | null
          target_salary_min:      number | null
          target_salary_max:      number | null
          target_timeline_months: number | null
          matched_skills:         string[]
          missing_skills:         string[]
          recommended_skills:     RecommendedSkill[]
          roadmap_stages:         RoadmapStage[]
          roadmap_generated_at:   string | null
          is_active:              boolean
          created_at:             string
          updated_at:             string
        }
        Insert: {
          id?:                     string
          user_id:                 string
          resume_id?:              string | null
          target_role:             string
          target_industry?:        string | null
          target_location?:        string | null
          target_salary_min?:      number | null
          target_salary_max?:      number | null
          target_timeline_months?: number | null
          matched_skills?:         string[]
          missing_skills?:         string[]
          recommended_skills?:     RecommendedSkill[]
          roadmap_stages?:         RoadmapStage[]
          roadmap_generated_at?:   string | null
          is_active?:              boolean
        }
        Update: {
          id?:                     string
          user_id?:                 string
          resume_id?:              string | null
          target_role?:             string
          target_industry?:        string | null
          target_location?:        string | null
          target_salary_min?:      number | null
          target_salary_max?:      number | null
          target_timeline_months?: number | null
          matched_skills?:         string[]
          missing_skills?:         string[]
          recommended_skills?:     RecommendedSkill[]
          roadmap_stages?:         RoadmapStage[]
          roadmap_generated_at?:   string | null
          is_active?:              boolean
        }
      }

      // -----------------------------------------------------------------------
      learning_progress: {
        Row: {
          id:               string
          user_id:          string
          career_goal_id:   string
          resource_type:    ResourceType
          resource_name:    string
          resource_url:     string | null
          provider:         string | null
          skill_tag:        string | null
          estimated_hours:  number | null
          status:           ProgressStatus
          progress_pct:     number
          started_at:       string | null
          completed_at:     string | null
          notes:            string | null
          created_at:       string
          updated_at:       string
        }
        Insert: {
          id?:              string
          user_id:          string
          career_goal_id:   string
          resource_type:    ResourceType
          resource_name:    string
          resource_url?:    string | null
          provider?:        string | null
          skill_tag?:       string | null
          estimated_hours?: number | null
          status?:          ProgressStatus
          progress_pct?:    number
          started_at?:      string | null
          completed_at?:    string | null
          notes?:           string | null
        }
        Update: {
          id?:              string
          user_id?:          string
          career_goal_id?:   string
          resource_type?:    ResourceType
          resource_name?:    string
          resource_url?:    string | null
          provider?:        string | null
          skill_tag?:       string | null
          estimated_hours?: number | null
          status?:          ProgressStatus
          progress_pct?:    number
          started_at?:      string | null
          completed_at?:    string | null
          notes?:           string | null
        }
      }

      // -----------------------------------------------------------------------
      interview_sessions: {
        Row: {
          id:               string
          user_id:          string
          resume_id:        string | null
          career_goal_id:   string | null
          target_role:      string
          interview_type:   InterviewType
          status:           InterviewStatus
          questions:        InterviewQuestion[]
          answers:          InterviewAnswer[]
          overall_score:    number | null
          score_breakdown:  InterviewScoreBreakdown | null
          ai_summary:       string | null
          strengths:        string[] | null
          improvements:     string[] | null
          started_at:       string | null
          completed_at:     string | null
          created_at:       string
          updated_at:       string
        }
        Insert: {
          id?:              string
          user_id:          string
          resume_id?:       string | null
          career_goal_id?:  string | null
          target_role:      string
          interview_type:   InterviewType
          status?:          InterviewStatus
          questions?:       InterviewQuestion[]
          answers?:         InterviewAnswer[]
          overall_score?:   number | null
          score_breakdown?: InterviewScoreBreakdown | null
          ai_summary?:      string | null
          strengths?:       string[] | null
          improvements?:    string[] | null
          started_at?:      string | null
          completed_at?:    string | null
        }
        Update: {
          id?:              string
          user_id?:          string
          resume_id?:       string | null
          career_goal_id?:  string | null
          target_role?:      string
          interview_type?:   InterviewType
          status?:          InterviewStatus
          questions?:       InterviewQuestion[]
          answers?:         InterviewAnswer[]
          overall_score?:   number | null
          score_breakdown?: InterviewScoreBreakdown | null
          ai_summary?:      string | null
          strengths?:       string[] | null
          improvements?:    string[] | null
          started_at?:      string | null
          completed_at?:    string | null
        }
      }

      // -----------------------------------------------------------------------
      job_match_analyses: {
        Row: {
          id:                     string
          user_id:                string
          resume_id:              string | null
          career_goal_id:         string | null
          job_title:              string | null
          company_name:           string | null
          job_description_raw:    string
          job_description_hash:   string
          match_score:            number
          gap_score:              number
          matched_skills:         string[]
          missing_skills:         string[]
          nice_to_have_skills:    string[]
          source_predictions:     SourcePrediction[]
          fit_summary:            string | null
          recommendation:         string | null
          created_at:             string
        }
        Insert: {
          id?:                    string
          user_id:                string
          resume_id?:             string | null
          career_goal_id?:        string | null
          job_title?:             string | null
          company_name?:          string | null
          job_description_raw:    string
          job_description_hash:   string
          match_score:            number
          gap_score:              number
          matched_skills?:        string[]
          missing_skills?:        string[]
          nice_to_have_skills?:   string[]
          source_predictions?:    SourcePrediction[]
          fit_summary?:           string | null
          recommendation?:        string | null
        }
        Update: {
          id?:                    string
          user_id?:               string
          resume_id?:             string | null
          career_goal_id?:        string | null
          job_title?:             string | null
          company_name?:          string | null
          job_description_raw?:   string
          job_description_hash?:  string
          match_score?:           number
          gap_score?:             number
          matched_skills?:        string[]
          missing_skills?:        string[]
          nice_to_have_skills?:   string[]
          source_predictions?:    SourcePrediction[]
          fit_summary?:           string | null
          recommendation?:        string | null
        }
      }

    }   // end Tables

    Views: {
      user_dashboard_summary:       { Row: Record<string, unknown> }
      resume_with_chunks_count:     { Row: Record<string, unknown> }
      conversation_with_last_message: { Row: Record<string, unknown> }
      interview_session_summary:    { Row: Record<string, unknown> }
      learning_progress_by_skill:   { Row: Record<string, unknown> }
    }

    Functions: {
      match_resume_chunks: {
        Args: {
          p_query_embedding:  number[]
          p_resume_id:        string
          p_match_threshold?: number
          p_match_count?:     number
        }
        Returns: Array<{
          chunk_id:    string
          chunk_index: number
          content:     string
          similarity:  number
        }>
      }
      get_active_resume: {
        Args: { p_user_id: string }
        Returns: string | null
      }
    }

    Enums: {
      resume_status:     ResumeStatus
      subscription_plan: SubscriptionPlan
      interview_status:  InterviewStatus
      interview_type:    InterviewType
      message_role:      MessageRole
      resource_type:     ResourceType
      progress_status:   ProgressStatus
    }

  }   // end public
}

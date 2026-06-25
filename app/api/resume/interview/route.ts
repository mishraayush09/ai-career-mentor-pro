// app/api/resume/interview/route.ts
// Handles advanced AI Mock Interview actions:
// - get_latest_context: retrieves candidate name, skills, seniority, and latest job description.
// - setup: analyzes candidate resume and optional JD to identify Role, Skills, Seniority, Difficulty, and generate a plan.
// - schedule: saves scheduled interview in Supabase.
// - list_scheduled: retrieves upcoming scheduled interviews.
// - start_chat: starts or resumes a session and generates the first question.
// - evaluate_chat_answer: grades the candidate's response, adapts difficulty, and creates the next phase follow-up.
// - finalize: conducts final scorecard evaluation and completes the session.
// - history: fetches past interview sessions.
// - delete: deletes/cancels a scheduled or past session.

import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

// Helper: Call Groq API
async function queryGroq(systemPrompt: string, userPrompt: string, apiKey: string) {
  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      max_tokens: 1500,
      response_format: { type: "json_object" }, // Request structured JSON
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  })

  if (!response.ok) {
    const errorText = await response.text()
    console.error('[Groq API Error]:', errorText)
    throw new Error(`Groq API request failed: ${response.statusText}`)
  }

  const data = await response.json()
  return (data.choices?.[0]?.message?.content ?? '').trim()
}

// Helper: Parse JSON safely
function parseJson(text: string) {
  try {
    const raw = text.trim()
    const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()
    return JSON.parse(cleaned)
  } catch (err) {
    console.error('JSON parsing failed. Raw response:', text)
    throw new Error('AI returned invalid JSON.')
  }
}

// Helper: Map interview type to Supabase DB enum
function mapInterviewTypeToEnum(type: string): 'Technical' | 'HR' | 'Behavioral' | 'Managerial' {
  const t = (type || '').toLowerCase()
  if (t.includes('technical') || t.includes('technical interview') || t.includes('system design') || t.includes('design')) {
    return 'Technical'
  }
  if (t.includes('hr') || t.includes('hr interview')) {
    return 'HR'
  }
  if (t.includes('behavioral') || t.includes('behavioural') || t.includes('behavioral interview')) {
    return 'Behavioral'
  }
  return 'Managerial'
}

// Helper: Fetch candidate details automatically with priority
async function fetchCandidateInfo(supabase: any, user: any) {
  let candidateName = ''
  
  const { data: profileRow } = await supabase
    .from('profiles')
    .select('full_name, active_resume_id')
    .eq('id', user.id)
    .maybeSingle()

  if (profileRow?.full_name) {
    candidateName = profileRow.full_name
  } else if (user.user_metadata?.full_name) {
    candidateName = user.user_metadata.full_name
  } else if (user.user_metadata?.name) {
    candidateName = user.user_metadata.name
  }

  let activeResumeId = profileRow?.active_resume_id || null
  let resumeDetails: any = null

  if (activeResumeId) {
    const { data: resumeRow } = await supabase
      .from('resumes')
      .select('parsed_profile')
      .eq('id', activeResumeId)
      .maybeSingle()
    if (resumeRow?.parsed_profile) {
      resumeDetails = resumeRow.parsed_profile
      if (!candidateName && resumeDetails.name) {
        candidateName = resumeDetails.name
      }
    }
  }

  if (!candidateName) {
    candidateName = 'Candidate'
  }

  return { candidateName, resumeDetails, activeResumeId }
}

// Helper: Generate first question (Greeting & Icebreaker)
async function generateFirstQuestion(
  interviewType: string,
  jobRole: string,
  seniorityLevel: string,
  difficulty: string,
  skills: string[],
  candidateName: string,
  resumeDetails: any,
  jobDescription: string,
  language: string,
  apiKey: string
) {
  // Get time-based greeting
  const hour = new Date().getHours()
  let timeGreeting = "Good Morning"
  if (hour >= 12 && hour < 18) {
    timeGreeting = "Good Afternoon"
  } else if (hour >= 18 && hour < 21) {
    timeGreeting = "Good Evening"
  } else if (hour >= 21 || hour < 5) {
    timeGreeting = "Good Night"
  }

  const systemPrompt = `You are a professional, formal corporate interviewer conducting a ${interviewType} interview for the role of ${jobRole} (${seniorityLevel} level, ${difficulty} difficulty).
The candidate's name is ${candidateName}.
The target skills to assess are: ${skills.join(', ')}.
The candidate's resume details are:
${JSON.stringify(resumeDetails || {})}

The job description is:
${jobDescription || 'Not provided.'}

Your task: Conduct a formal introduction and ask the FIRST greeting and icebreaker question in ${language}.
Rules:
1. Start with a time-based greeting: "${timeGreeting}, ${candidateName}!" - use this exact greeting in the language: ${language}.
2. Introduce yourself as the AI interviewer "David".
3. State the purpose of the meeting: A ${interviewType} round for the role of ${jobRole}.
4. Ask a warm greeting/brief icebreaker question (e.g., how their day is going, if they are ready to begin) in ${language}.
5. Ask ONLY ONE question. Do not list multiple questions.
6. Keep the tone professional, encouraging, and formal.

Return ONLY a valid JSON object matching this exact schema:
{
  "question": "Your greeting with '${timeGreeting}, ${candidateName}!', introduction as David, purpose statement, and icebreaker question in ${language}."
}`

  const userPrompt = `Introduce yourself as David and ask the first icebreaker question to ${candidateName}, starting with "${timeGreeting}".`

  const responseText = await queryGroq(systemPrompt, userPrompt, apiKey)
  const parsed = parseJson(responseText)
  return parsed.question || `${timeGreeting}, ${candidateName}! I am David, your AI interviewer for today's ${interviewType} round. Are you ready to begin?`
}

export async function POST(request: Request) {
  let body: any
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
  }

  const {
    action,
    role,
    type,
    jobDescription,
    scheduledAt,
    difficulty,
    seniority,
    skills,
    interviewPlan,
    sessionId,
    answer,
    language = 'English',
  } = body

  if (!action) {
    return NextResponse.json({ error: 'Valid action is required.' }, { status: 400 })
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorised.' }, { status: 401 })
  }

  const groqApiKey = process.env.GROQ_API_KEY
  if (!groqApiKey) {
    return NextResponse.json({ error: 'AI service not configured.' }, { status: 503 })
  }

  try {
    // ──────── ACTION: GET LATEST CONTEXT ────────
    if (action === 'get_latest_context') {
      const { candidateName, resumeDetails, activeResumeId } = await fetchCandidateInfo(supabase, user)
      
      // Fetch latest Job Match analysis
      const { data: latestJobMatch } = await supabase
        .from('job_match_analyses')
        .select('job_title, job_description_raw')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()

      return NextResponse.json({
        candidateName,
        skills: resumeDetails?.skills || resumeDetails?.technologies || [],
        seniority: resumeDetails?.experience_level || 'Junior',
        latestJobTitle: latestJobMatch?.job_title || '',
        latestJobDescription: latestJobMatch?.job_description_raw || ''
      })
    }

    // ──────── ACTION: SETUP ────────
    if (action === 'setup') {
      const { candidateName, resumeDetails } = await fetchCandidateInfo(supabase, user)
      const systemPrompt = `You are an expert AI Career Mentor. Given a candidate's resume details and an optional Job Description (JD), analyze them and identify:
1. Target Job Role: Clean matching title (e.g. "Software Engineer", "Product Manager", etc.).
2. Required Skills: List of top 8 technical or soft skills crucial for this role/JD.
3. Seniority Level: One of: Fresher, Junior, Mid-Level, Senior.
4. Interview Difficulty: One of: Easy, Medium, Hard, Expert.
5. Personalized Interview Plan: An outline of what focus areas and rounds will be covered in markdown format.

Return ONLY a valid JSON object matching this exact schema:
{
  "jobRole": "string",
  "requiredSkills": ["skill1", "skill2", ...],
  "seniorityLevel": "Fresher" | "Junior" | "Mid-Level" | "Senior",
  "difficulty": "Easy" | "Medium" | "Hard" | "Expert",
  "interviewPlan": "string (markdown content outlining topics, rounds, and advice)"
}`

      const userPrompt = `Candidate Details: Name ${candidateName}, Resume Details:\n${JSON.stringify(resumeDetails || {})}\n\nJob Description:\n${jobDescription || 'None provided.'}`
      const responseText = await queryGroq(systemPrompt, userPrompt, groqApiKey)
      const parsed = parseJson(responseText)

      return NextResponse.json(parsed)
    }

    // ──────── ACTION: SCHEDULE ────────
    if (action === 'schedule') {
      const { activeResumeId } = await fetchCandidateInfo(supabase, user)
      const enumType = mapInterviewTypeToEnum(type)
      const { data: session, error } = await supabase
        .from('interview_sessions')
        .insert({
          user_id: user.id,
          resume_id: activeResumeId,
          target_role: role || 'Software Developer',
          interview_type: enumType,
          status: 'configured',
          started_at: scheduledAt || new Date().toISOString(),
          questions: [
            {
              index: -1,
              question: "METADATA",
              category: "metadata",
              scheduled_at: scheduledAt || new Date().toISOString(),
              actual_type: type,
              job_description: jobDescription || '',
              difficulty: difficulty || 'Medium',
              seniority: seniority || 'Junior',
              skills: skills || [],
              interview_plan: interviewPlan || '',
              language: language || 'English'
            }
          ],
          answers: []
        })
        .select()
        .single()

      if (error) throw error
      return NextResponse.json({ session })
    }

    // ──────── ACTION: LIST SCHEDULED ────────
    if (action === 'list_scheduled') {
      const { data: sessions, error } = await supabase
        .from('interview_sessions')
        .select('*')
        .eq('user_id', user.id)
        .eq('status', 'configured')
        .order('started_at', { ascending: true })

      if (error) throw error
      return NextResponse.json({ sessions })
    }

    // ──────── ACTION: START CHAT ────────
    if (action === 'start_chat') {
      const { candidateName, resumeDetails, activeResumeId } = await fetchCandidateInfo(supabase, user)

      if (sessionId) {
        // Resume/Start a scheduled interview
        const { data: session, error } = await supabase
          .from('interview_sessions')
          .select('*')
          .eq('id', sessionId)
          .single()

        if (error || !session) return NextResponse.json({ error: 'Session not found.' }, { status: 404 })

        let questions = session.questions || []
        const metadata = questions.find((q: any) => q.index === -1)
        const selectedLang = metadata?.language || language || 'English'

        if (questions.length <= 1) {
          const firstQuestion = await generateFirstQuestion(
            metadata?.actual_type || session.interview_type,
            session.target_role,
            metadata?.seniority || 'Junior',
            metadata?.difficulty || 'Medium',
            metadata?.skills || [],
            candidateName,
            resumeDetails,
            metadata?.job_description || '',
            selectedLang,
            groqApiKey
          )

          const newQuestions = [
            ...questions,
            {
              index: 0,
              question: firstQuestion,
              category: metadata?.actual_type || session.interview_type
            }
          ]

          const { data: updated, error: updateErr } = await supabase
            .from('interview_sessions')
            .update({
              status: 'in_progress',
              started_at: new Date().toISOString(),
              questions: newQuestions
            })
            .eq('id', sessionId)
            .select()
            .single()

          if (updateErr) throw updateErr
          return NextResponse.json({ session: updated })
        }

        return NextResponse.json({ session })
      } else {
        // Start an immediate interview (not scheduled)
        const firstQuestion = await generateFirstQuestion(
          type || 'Technical',
          role || 'Software Developer',
          seniority || 'Junior',
          difficulty || 'Medium',
          skills || [],
          candidateName,
          resumeDetails,
          jobDescription || '',
          language || 'English',
          groqApiKey
        )

        const enumType = mapInterviewTypeToEnum(type)
        const { data: session, error } = await supabase
          .from('interview_sessions')
          .insert({
            user_id: user.id,
            resume_id: activeResumeId,
            target_role: role || 'Software Developer',
            interview_type: enumType,
            status: 'in_progress',
            started_at: new Date().toISOString(),
            questions: [
              {
                index: -1,
                question: "METADATA",
                category: "metadata",
                scheduled_at: new Date().toISOString(),
                actual_type: type || 'Technical',
                job_description: jobDescription || '',
                difficulty: difficulty || 'Medium',
                seniority: seniority || 'Junior',
                skills: skills || [],
                interview_plan: interviewPlan || '',
                language: language || 'English'
              },
              {
                index: 0,
                question: firstQuestion,
                category: type || 'Technical'
              }
            ],
            answers: []
          })
          .select()
          .single()

        if (error) throw error
        return NextResponse.json({ session })
      }
    }

    // ──────── ACTION: EVALUATE CHAT ANSWER ────────
    if (action === 'evaluate_chat_answer') {
      if (!sessionId) {
        return NextResponse.json({ error: 'Session ID is required.' }, { status: 400 })
      }

      const { data: session, error } = await supabase
        .from('interview_sessions')
        .select('*')
        .eq('id', sessionId)
        .single()

      if (error || !session) return NextResponse.json({ error: 'Session not found.' }, { status: 404 })

      const questions = session.questions || []
      const answers = session.answers || []
      const metadata = questions.find((q: any) => q.index === -1)
      const currentIdx = answers.length
      const selectedLang = metadata?.language || 'English'

      const currentQuestion = questions.find((q: any) => q.index === currentIdx)?.question || ''

      // Prepare candidate info
      const { candidateName, resumeDetails } = await fetchCandidateInfo(supabase, user)

      // Prepare conversation history
      let transcriptStr = ''
      for (let i = 0; i < currentIdx; i++) {
        const qText = questions.find((q: any) => q.index === i)?.question ?? ''
        const aText = answers.find((a: any) => a.index === i)?.answer ?? ''
        const aFeed = answers.find((a: any) => a.index === i)?.ai_feedback ?? ''
        transcriptStr += `Question ${i + 1}: ${qText}\nAnswer ${i + 1}: ${aText}\nAI Feedback: ${aFeed}\n\n`
      }

      const totalQuestionsCount = 6 // 6 rounds/phases total
      const nextIdx = currentIdx + 1
      const isLast = (nextIdx === totalQuestionsCount - 1) // Phase 6 (Wrap-up) generated as nextQuestion

      const systemPrompt = `You are a professional, formal corporate interviewer conducting a ${metadata?.actual_type || session.interview_type} mock interview for the role of ${session.target_role} (${metadata?.seniority || 'Junior'} level, ${metadata?.difficulty || 'Medium'} difficulty).
Candidate Name: ${candidateName}.
Target Skills: ${(metadata?.skills || []).join(', ')}.
Language of Interview: ${selectedLang}.
Resume Details: ${JSON.stringify(resumeDetails || {})}

Your current task is:
1. Grade the candidate's latest answer out of 100 based on accuracy, professional clarity, and seniority alignment.
2. Provide a constructive, polite, formal 1-2 sentence feedback snippet in ${selectedLang}.
3. Formulate the next response based on the current phase (Phase ${nextIdx + 1} of 6):
   - Phase 2 (Resume Verification): Ask the candidate to introduce themselves and verify or elaborate on a specific item from their resume (e.g. a project, role, or skill).
   - Phase 3 (Core Q&A): Ask a core technical or behavioral question assessing their target skills.
   - Phase 4 (Scenario Challenge): Present a realistic situational scenario or problem solving challenge for this role.
   - Phase 5 (Candidate Q&A): Say that you are done with your questions, and invite the candidate to ask you a question.
   - Phase 6 (Wrap-up): This is the final turn. Answer any question they asked in Phase 5, then thank them and wrap up the interview professionally in ${selectedLang}. Next response should be "The interview is now complete. Thank you for your time. Your scorecard and detailed performance evaluation are being generated."
4. Adapt the difficulty dynamically: if they answered poorly in previous turns, ask a slightly easier/remedial question. If they answered exceptionally, ask a deeper or more advanced question.
5. All outputs must be in ${selectedLang}.

Return ONLY a valid JSON object matching this exact schema:
{
  "feedback": "Your concise 1-2 sentence feedback in ${selectedLang} here.",
  "score": <integer 0-100>,
  "nextQuestion": "The next response/question in ${selectedLang}."
}`

      const userPrompt = `Interview History:\n${transcriptStr}\nLatest Question Assessed:\n${currentQuestion}\n\nCandidate's Response:\n${answer}`

      const responseText = await queryGroq(systemPrompt, userPrompt, groqApiKey)
      const parsed = parseJson(responseText)

      const newAnswers = [
        ...answers,
        {
          index: currentIdx,
          answer: answer,
          submitted_at: new Date().toISOString(),
          ai_feedback: parsed.feedback || 'Answer evaluated.',
          score: typeof parsed.score === 'number' ? parsed.score : 70,
          warning_count: 0
        }
      ]

      let newQuestions = [...questions]
      newQuestions.push({
        index: nextIdx,
        question: parsed.nextQuestion || 'Thank you for your time. The interview is complete.',
        category: metadata?.actual_type || session.interview_type
      })

      const { data: updated, error: updateErr } = await supabase
        .from('interview_sessions')
        .update({
          questions: newQuestions,
          answers: newAnswers
        })
        .eq('id', sessionId)
        .select()
        .single()

      if (updateErr) throw updateErr

      return NextResponse.json({
        feedback: parsed.feedback,
        score: parsed.score,
        nextQuestion: parsed.nextQuestion,
        isLast,
        session: updated
      })
    }

    // ──────── ACTION: FINALIZE ────────
    if (action === 'finalize') {
      if (!sessionId) {
        return NextResponse.json({ error: 'Session ID is required.' }, { status: 400 })
      }

      const { data: session, error } = await supabase
        .from('interview_sessions')
        .select('*')
        .eq('id', sessionId)
        .single()

      if (error || !session) return NextResponse.json({ error: 'Session not found.' }, { status: 404 })

      const questions = session.questions || []
      const answers = session.answers || []
      const metadata = questions.find((q: any) => q.index === -1)
      const selectedLang = metadata?.language || 'English'

      // Build transcript
      let transcriptText = ''
      answers.forEach((ans: any, i: number) => {
        const qText = questions.find((q: any) => q.index === i)?.question ?? ''
        transcriptText += `Q${i + 1}: ${qText}\nA${i + 1}: ${ans.answer}\nScore: ${ans.score}/100\nFeedback: ${ans.ai_feedback}\n\n`
      })

      const systemPrompt = `You are a Senior Talent Evaluation Panel. Analyze the transcript of the following ${metadata?.actual_type || session.interview_type} mock interview for the role of ${session.target_role}.
Synthesize their scores, strengths, weaknesses, frequently missed topics, and recommendations.

Return ONLY a valid JSON object matching this exact schema:
{
  "overallScore": <integer 0-100 reflecting overall competency>,
  "scoreBreakdown": {
    "technical_knowledge": <integer 0-100>,
    "communication": <integer 0-100>,
    "problem_solving": <integer 0-100>,
    "confidence": <integer 0-100>,
    "role_fit": <integer 0-100>,
    "jd_match": <integer 0-100>
  },
  "aiSummary": "A highly personalized 3-4 sentence evaluation summary of their performance in ${selectedLang}.",
  "strengths": ["Strength 1", "Strength 2", "Strength 3"],
  "improvements": ["Improvement Area 1", "Improvement Area 2", "Improvement Area 3"],
  "frequentlyMissedTopics": ["Topic 1", "Topic 2"],
  "recommendations": {
    "roadmap": ["Step 1", "Step 2", "Step 3"],
    "projects": ["Specific project recommendation 1", "Specific project recommendation 2"],
    "certifications": ["Certification suggestion 1", "Certification suggestion 2"],
    "prepTips": ["Preparation tip 1", "Preparation tip 2"],
    "expectedReadiness": "Fresher" | "Junior" | "Mid-Level" | "Senior"
  }
}`

      const responseText = await queryGroq(systemPrompt, transcriptText, groqApiKey)
      const parsed = parseJson(responseText)

      const updatedQuestions = questions.map((q: any) => {
        if (q.index === -1) {
          return {
            ...q,
            warnings: [],
            recommendations: parsed.recommendations,
            frequently_missed_topics: parsed.frequentlyMissedTopics
          }
        }
        return q
      })

      const { data: updated, error: updateErr } = await supabase
        .from('interview_sessions')
        .update({
          status: 'completed',
          completed_at: new Date().toISOString(),
          overall_score: parsed.overallScore,
          score_breakdown: parsed.scoreBreakdown,
          ai_summary: parsed.aiSummary,
          strengths: parsed.strengths,
          improvements: parsed.improvements,
          questions: updatedQuestions
        })
        .eq('id', sessionId)
        .select()
        .single()

      if (updateErr) throw updateErr
      return NextResponse.json({ session: updated })
    }

    // ──────── ACTION: HISTORY ────────
    if (action === 'history') {
      const { data: sessions, error } = await supabase
        .from('interview_sessions')
        .select('*')
        .eq('user_id', user.id)
        .eq('status', 'completed')
        .order('completed_at', { ascending: false })

      if (error) throw error
      return NextResponse.json({ sessions })
    }

    // ──────── ACTION: DELETE ────────
    if (action === 'delete') {
      if (!sessionId) {
        return NextResponse.json({ error: 'Session ID is required.' }, { status: 400 })
      }

      const { error } = await supabase
        .from('interview_sessions')
        .delete()
        .eq('id', sessionId)
        .eq('user_id', user.id)

      if (error) throw error
      return NextResponse.json({ success: true })
    }

    return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 })
  } catch (err: any) {
    console.error('[interview api error]:', err)
    return NextResponse.json({ error: err.message || 'Interview endpoint error.' }, { status: 500 })
  }
}

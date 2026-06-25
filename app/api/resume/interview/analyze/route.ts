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
      response_format: { type: "json_object" },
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

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { userSpeech, sessionId, currentQuestion, conversationHistory, language = 'English' } = body

    if (!userSpeech || !sessionId) {
      return NextResponse.json(
        { error: 'User speech and session ID are required' },
        { status: 400 }
      )
    }

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const groqApiKey = process.env.GROQ_API_KEY
    if (!groqApiKey) {
      return NextResponse.json({ error: 'AI service not configured' }, { status: 503 })
    }

    // Get session details
    const { data: session, error: sessionError } = await supabase
      .from('interview_sessions')
      .select('*')
      .eq('id', sessionId)
      .single()

    if (sessionError || !session) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 })
    }

    const questions = session.questions || []
    const metadata = questions.find((q: any) => q.index === -1)

    // Analyze the speech input for meaning, intent, and quality
    const analysisSystemPrompt = `You are an expert AI speech analyst. Analyze the following user speech for a ${metadata?.actual_type || 'Technical'} interview for the role of ${session.target_role}.

CRITICAL ANALYSIS TASKS:
1. Extract Key Concepts: What main ideas/concepts are they expressing?
2. Sentiment & Tone: Professional? Confident? Nervous? Unclear?
3. Completeness: Did they address the question fully?
4. Technical Accuracy: Are technical terms used correctly?
5. Communication Quality: Is the answer clear and well-structured?
6. Red Flags: Any concerning patterns or lack of knowledge?
7. Confidence Level: 1-10 scale
8. Relevance Score: How well does this address the asked question? 1-10 scale
9. Answer Quality: 1-100 score
10. Recommended Follow-up: What should the interviewer ask next to clarify or go deeper?

Return ONLY a valid JSON object with this exact schema:
{
  "mainConcepts": ["concept1", "concept2", "concept3"],
  "sentiment": "professional|confident|uncertain|nervous|unclear",
  "isComplete": true|false,
  "technicalAccuracy": "excellent|good|fair|poor",
  "communicationQuality": "excellent|good|fair|poor",
  "redFlags": ["flag1", "flag2"] or [],
  "confidenceLevel": <1-10>,
  "relevanceScore": <1-10>,
  "qualityScore": <1-100>,
  "strengths": ["strength1", "strength2"],
  "areasToImprove": ["area1", "area2"],
  "recommendedFollowUp": "A specific follow-up question or prompt to clarify/deepen understanding.",
  "overallAssessment": "A 2-3 sentence professional assessment of their answer in ${language}."
}`;

    const analysisUserPrompt = `Analyze this answer to the interview question:
Question: "${currentQuestion}"
User's Speech/Answer: "${userSpeech}"
Interview Context: ${metadata?.actual_type || 'Technical'} interview for ${session.target_role} role.`;

    const analysisResponseText = await queryGroq(analysisSystemPrompt, analysisUserPrompt, groqApiKey)
    const analysis = parseJson(analysisResponseText)

    // Generate intelligent AI response/feedback based on analysis
    const responseSystemPrompt = `You are a professional corporate interviewer named David conducting a ${metadata?.actual_type || 'Technical'} interview for the role of ${session.target_role}.

Based on the candidate's response analysis, you should:
1. Acknowledge their answer (positive affirmation if deserved)
2. Provide targeted feedback highlighting strengths and areas to improve
3. Ask a clarifying or deeper follow-up question IF needed
4. Keep responses professional, encouraging, and concise (2-3 sentences max)

Response must be in ${language}.

Return ONLY a valid JSON object with:
{
  "aiResponse": "Your professional response/feedback in ${language}.",
  "encouragement": "A brief encouraging statement in ${language}.",
  "nextActionType": "follow-up-question|clarification|proceed-to-next|wrap-up"
}`;

    const responseUserPrompt = `Candidate's answer analysis:
${JSON.stringify(analysis, null, 2)}

Conversation context:
${conversationHistory || 'First response in the interview'}

Provide your professional interviewer response and feedback.`;

    const aiResponseText = await queryGroq(responseSystemPrompt, responseUserPrompt, groqApiKey)
    const aiResponse = parseJson(aiResponseText)

    return NextResponse.json({
      success: true,
      analysis: {
        ...analysis,
        timestamp: new Date().toISOString(),
      },
      aiResponse,
      recommendations: {
        followUp: analysis.recommendedFollowUp,
        nextAction: aiResponse.nextActionType,
      },
    })
  } catch (error: any) {
    console.error('Voice analysis error:', error)
    return NextResponse.json(
      { error: error.message || 'Failed to analyze speech' },
      { status: 500 }
    )
  }
}

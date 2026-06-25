"use client"

import { useState, useEffect, useRef } from "react"
import { PageHeader } from "@/components/page-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { interviewRoles } from "@/lib/data"
import { motion, AnimatePresence } from "framer-motion"
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  Radar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts"
import { cn } from "@/lib/utils"
import {
  Sparkles,
  CheckCircle2,
  ArrowRight,
  UploadCloud,
  RefreshCw,
  Mic,
  MicOff,
  Video,
  VideoOff,
  PhoneOff,
  AlertCircle,
  Calendar,
  Clock,
  BarChart3,
  TrendingUp,
  History,
  Play,
  Trash2,
  ArrowLeft,
  Volume2,
  VolumeX,
  Loader2,
  Award,
  BookOpen,
  FolderKanban,
  CheckSquare,
  Repeat,
  Brain,
  Send
} from "lucide-react"
import Link from "next/link"
import { useResumeProfile } from "@/lib/resume-context"
import * as tf from "@tensorflow/tfjs"
import * as blazeface from "@tensorflow-models/blazeface"

interface PastSession {
  id: string
  target_role: string
  interview_type: string
  status: string
  overall_score: number | null
  score_breakdown: any | null
  ai_summary: string | null
  strengths: string[] | null
  improvements: string[] | null
  started_at: string
  completed_at: string | null
  questions: any[]
  answers: any[]
}

const LANGUAGES = [
  { code: "English", label: "English" },
  { code: "Spanish", label: "Español (Spanish)" },
  { code: "French", label: "Français (French)" },
  { code: "German", label: "Deutsch (German)" },
  { code: "Hindi", label: "हिंदी (Hindi)" },
  { code: "Mandarin", label: "中文 (Mandarin)" },
  { code: "Japanese", label: "日本語 (Japanese)" },
  { code: "Portuguese", label: "Português (Portuguese)" }
]

// Helper: Get time-based greeting
function getTimeBasedGreeting(): string {
  const hour = new Date().getHours()
  if (hour >= 5 && hour < 12) {
    return "Good Morning"
  } else if (hour >= 12 && hour < 18) {
    return "Good Afternoon"
  } else if (hour >= 18 && hour < 21) {
    return "Good Evening"
  } else {
    return "Good Night"
  }
}

export default function InterviewPage() {
  const { hasResume } = useResumeProfile()

  // Primary page steps: 'lobby' | 'config' | 'active' | 'report'
  const [step, setStep] = useState<"lobby" | "config" | "active" | "report">("lobby")
  const [lobbyTab, setLobbyTab] = useState<"prep" | "history">("prep")

  // Lobby States
  const [scheduledInterviews, setScheduledInterviews] = useState<PastSession[]>([])
  const [pastInterviews, setPastInterviews] = useState<PastSession[]>([])
  const [loadingLobby, setLoadingLobby] = useState(false)

  // Configuration States
  const [role, setRole] = useState("Software Engineer")
  const [customRole, setCustomRole] = useState("")
  const [interviewType, setInterviewType] = useState("Technical Interview")
  const [jdText, setJdText] = useState("")
  const [seniority, setSeniority] = useState("")
  const [difficulty, setDifficulty] = useState("")
  const [targetSkills, setTargetSkills] = useState<string[]>([])
  const [interviewPlan, setInterviewPlan] = useState("")
  const [setupRunning, setSetupRunning] = useState(false)
  const [scheduleDate, setScheduleDate] = useState("")
  const [scheduleTime, setScheduleTime] = useState("")
  const [schedulingRunning, setSchedulingRunning] = useState(false)
  const [language, setLanguage] = useState("English")

  // Active Interview States
  const [activeSession, setActiveSession] = useState<PastSession | null>(null)
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
  const [answerText, setAnswerText] = useState("")
  const [submittingAnswer, setSubmittingAnswer] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const [repeatingText, setRepeatingText] = useState(false)
  const [candidateName, setCandidateName] = useState("")
  const [interimTranscript, setInterimTranscript] = useState("")
  const [shouldSubmitAnswer, setShouldSubmitAnswer] = useState(false)
  const [heardYou, setHeardYou] = useState(false)
  const [answerAnalysis, setAnswerAnalysis] = useState<any>(null)
  const [analysisLoading, setAnalysisLoading] = useState(false)
  const [aiResponse, setAiResponse] = useState<any>(null)
  const lastAckTimeRef = useRef<number>(0)
  const speakAckRef = useRef<(text: string) => void>(() => {})

  // Google Meet UI States
  const [cameraOn, setCameraOn] = useState(true)
  const [micMuted, setMicMuted] = useState(false)
  const [readAloud, setReadAloud] = useState(true)
  const [isAiSpeaking, setIsAiSpeaking] = useState(false)
  const [isChatEnded, setIsChatEnded] = useState(false)
  
  // Proctoring States
  const [proctoringWarning, setProctoringWarning] = useState<string | null>(null)
  const [isProctoringLoading, setIsProctoringLoading] = useState(true)
  const proctoringModelRef = useRef<blazeface.BlazeFaceModel | null>(null)
  const proctorCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const proctorIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Report States
  const [reportSession, setReportSession] = useState<PastSession | null>(null)

  // References
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const recognitionRef = useRef<any>(null)
  const chatEndRef = useRef<HTMLDivElement | null>(null)
  const ackTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const submitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const streamRef = useRef<MediaStream | null>(null)

  // Auto-fetch Context on page load
  const fetchLatestContext = async () => {
    try {
      const res = await fetch("/api/resume/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "get_latest_context" }),
      })
      const json = await res.json()
      if (json.candidateName) {
        setCandidateName(json.candidateName)
      }
      if (json.latestJobTitle && !customRole && role === "Software Engineer") {
        setRole(json.latestJobTitle)
      }
      if (json.latestJobDescription && !jdText) {
        setJdText(json.latestJobDescription)
      }
      if (json.skills && targetSkills.length === 0) {
        setTargetSkills(json.skills)
      }
      if (json.seniority && !seniority) {
        setSeniority(json.seniority)
      }
    } catch (err) {
      console.error("Failed to load latest context:", err)
    }
  }

  // Load Lobby data
  useEffect(() => {
    if (hasResume && step === "lobby") {
      fetchLobbyData()
      fetchLatestContext()
    }
  }, [hasResume, step])

  const fetchLobbyData = async () => {
    setLoadingLobby(true)
    try {
      // Load Scheduled Interviews
      const resSched = await fetch("/api/resume/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "list_scheduled" }),
      })
      const dataSched = await resSched.json()
      if (dataSched.sessions) {
        setScheduledInterviews(dataSched.sessions)
      }

      // Load Historical Interviews
      const resHist = await fetch("/api/resume/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "history" }),
      })
      const dataHist = await resHist.json()
      if (dataHist.sessions) {
        setPastInterviews(dataHist.sessions)
      }
    } catch (err) {
      console.error("Failed to load lobby interviews:", err)
    } finally {
      setLoadingLobby(false)
    }
  }

  // Keep a ref of isRecording for the SpeechRecognition onend handler
  const isRecordingRef = useRef(false)
  useEffect(() => {
    isRecordingRef.current = isRecording
  }, [isRecording])

  useEffect(() => {
    if (shouldSubmitAnswer && !submittingAnswer && answerText.trim() && !proctoringWarning) {
      setShouldSubmitAnswer(false)
      handleSubmitAnswer()
    } else if (shouldSubmitAnswer) {
      setShouldSubmitAnswer(false)
    }
  }, [shouldSubmitAnswer, answerText, submittingAnswer, proctoringWarning])

  // Mic mute change side effects
  useEffect(() => {
    if (step !== "active") return
    
    // Stop recording if mic is muted OR proctoring warning is active
    if (micMuted || proctoringWarning) {
      if (isRecording) {
        if (recognitionRef.current) {
          try {
            recognitionRef.current.stop()
          } catch (e) {}
        }
        setIsRecording(false)
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop()
        }
      }
    } else {
      if (!isRecording) {
        try {
          recognitionRef.current?.start()
          setIsRecording(true)
          startVoiceStreamingWithRecognition()
        } catch (err) {
          console.error("Failed to start speech recognition:", err)
        }
      }
    }
  }, [micMuted, isRecording, step, proctoringWarning])

  // Proctoring setup
  useEffect(() => {
    if (step !== "active") {
      if (proctorIntervalRef.current) clearInterval(proctorIntervalRef.current)
      return
    }

    let isMounted = true

    const initProctoring = async () => {
      try {
        await tf.ready()
        const model = await blazeface.load()
        if (isMounted) {
          proctoringModelRef.current = model
          setIsProctoringLoading(false)
          startProctoring()
        }
      } catch (err) {
        console.error("Failed to load proctoring model:", err)
        if (isMounted) setIsProctoringLoading(false)
      }
    }

    const startProctoring = () => {
      if (proctorIntervalRef.current) clearInterval(proctorIntervalRef.current)
      
      proctorIntervalRef.current = setInterval(async () => {
        if (!videoRef.current || !proctoringModelRef.current || !proctorCanvasRef.current || !cameraOn) return

        const video = videoRef.current
        if (video.readyState !== 4) return

        const canvas = proctorCanvasRef.current
        const ctx = canvas.getContext("2d")
        if (!ctx) return

        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
          canvas.width = video.videoWidth
          canvas.height = video.videoHeight
        }

        ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
        
        // 1. Lighting check
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
        const data = imageData.data
        let brightnessSum = 0
        for (let i = 0; i < data.length; i += 16) {
          brightnessSum += (data[i] + data[i+1] + data[i+2]) / 3
        }
        const avgBrightness = brightnessSum / (data.length / 16)
        
        if (avgBrightness < 30) {
          setProctoringWarning("Low Lighting Detected: Please ensure your face is clearly visible.")
          return
        }

        // 2. Face check
        const predictions = await proctoringModelRef.current.estimateFaces(video, false)
        
        if (predictions.length === 0) {
          setProctoringWarning("No Face Detected: Please look at the camera.")
          return
        }
        
        if (predictions.length > 1) {
          setProctoringWarning("Multiple Faces Detected: Ensure you are alone in the room.")
          return
        }

        // 3. Head pose check (roughly check if eyes/ears are too skewed)
        const face = predictions[0] as any
        if (face.landmarks) {
          const rightEye = face.landmarks[0]
          const leftEye = face.landmarks[1]
          const rightEar = face.landmarks[4]
          const leftEar = face.landmarks[5]

          if (rightEye && leftEye && rightEar && leftEar) {
            const eyeDist = Math.abs(rightEye[0] - leftEye[0])
            const rightEarDist = Math.abs(rightEar[0] - rightEye[0])
            const leftEarDist = Math.abs(leftEar[0] - leftEye[0])

            if (rightEarDist && leftEarDist) {
               const ratio = rightEarDist / leftEarDist
               // If ratio is extremely skewed, user is likely looking sideways
               if (ratio > 4 || ratio < 0.25) {
                  setProctoringWarning("Looking Away: Please keep your eyes on the screen.")
                  return
               }
            }
          }
        }

        setProctoringWarning(null)
      }, 1500)
    }

    initProctoring()

    return () => {
      isMounted = false
      if (proctorIntervalRef.current) clearInterval(proctorIntervalRef.current)
    }
  }, [step, cameraOn])

  // Initialize Speech Recognition
  useEffect(() => {
    if (typeof window !== "undefined") {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
      if (SpeechRecognition) {
        if (recognitionRef.current) {
          try {
            recognitionRef.current.stop()
          } catch(e) {}
        }
        const rec = new SpeechRecognition()
        rec.continuous = true
        rec.interimResults = true  // Enable interim results for live feedback
        const langMap: Record<string, string> = {
          English: "en-US",
          Spanish: "es-ES",
          French: "fr-FR",
          German: "de-DE",
          Hindi: "hi-IN",
          Mandarin: "zh-CN",
          Japanese: "ja-JP",
          Portuguese: "pt-BR"
        }
        rec.lang = langMap[language] || "en-US"
        rec.onresult = (e: any) => {
          let interim = ""
          let finalText = ""

          for (let i = e.resultIndex; i < e.results.length; i++) {
            const result = e.results[i]
            if (result.isFinal) {
              finalText += result[0].transcript
            } else {
              interim += result[0].transcript
            }
          }

          // Show interim transcript live
          setInterimTranscript(interim)

          if (finalText.trim()) {
            // Append finalized text to the answer
            setAnswerText(prev => {
              const base = prev.trim()
              return base ? `${base} ${finalText.trim()}` : finalText.trim()
            })
            setInterimTranscript("")

            // Show "Heard you" visual confirmation
            setHeardYou(true)
            if (ackTimeoutRef.current) clearTimeout(ackTimeoutRef.current)
            ackTimeoutRef.current = setTimeout(() => setHeardYou(false), 2000)

            if (submitTimerRef.current) clearTimeout(submitTimerRef.current)
            submitTimerRef.current = setTimeout(() => {
              setShouldSubmitAnswer(true)
            }, 3000)

            // Rate-limit verbal ack to once every 6 seconds
            const now = Date.now()
            if (now - lastAckTimeRef.current > 6000) {
              lastAckTimeRef.current = now
              const acks = ["Got it.", "Understood.", "Okay.", "I heard you."]
              const pick = acks[Math.floor(Math.random() * acks.length)]
              setTimeout(() => speakAckRef.current(pick), 150)
            }
          }
        }
        rec.onerror = (err: any) => {
          console.error("Speech recognition error:", err)
          setIsRecording(false)
          if (err.error === 'not-allowed') {
            alert("Microphone permission is blocked by your browser settings. Please click the lock/site settings icon in your browser URL bar (next to the site address) and set Microphone to 'Allow', then refresh the page.")
          } else if (err.error === 'service-not-allowed') {
            alert("Speech recognition service is not allowed or not supported on this port. If you are accessing this page using a network IP address (e.g. 192.168.x.x), please open it on 'http://localhost:3000' instead to allow browser speech features.")
          }
        }
        rec.onend = () => {
          if (isRecordingRef.current) {
            try {
              rec.start()
            } catch (err) {
              console.warn("Failed to restart speech recognition:", err)
              setIsRecording(false)
            }
          }
        }
        recognitionRef.current = rec
      }
    }
  }, [language])

  // User webcam stream control (no proctoring, just layout)
  useEffect(() => {
    if (step !== "active" || !cameraOn) {
      if (videoRef.current && videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream
        stream.getTracks().forEach(track => track.stop())
        videoRef.current.srcObject = null
      }
      return
    }

    let activeStream: MediaStream | null = null
    navigator.mediaDevices.getUserMedia({ video: true, audio: false })
      .then(s => {
        activeStream = s
        if (videoRef.current) {
          videoRef.current.srcObject = s
        }
      })
      .catch(err => {
        console.warn("Camera access failed or blocked:", err)
        setCameraOn(false)
      })

    return () => {
      if (activeStream) {
        activeStream.getTracks().forEach(track => track.stop())
      }
    }
  }, [step, cameraOn])

  // Auto-scroll chat on transcript updates
  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: "smooth" })
    }
  }, [activeSession?.questions?.length, activeSession?.answers?.length])

  // Language map helper
  const getLangMap = (): Record<string, string> => ({
    English: "en-US",
    Spanish: "es-ES",
    French: "fr-FR",
    German: "de-DE",
    Hindi: "hi-IN",
    Mandarin: "zh-CN",
    Japanese: "ja-JP",
    Portuguese: "pt-BR"
  })

  // Brief verbal acknowledgment — does NOT set isAiSpeaking (non-blocking)
  const speakAck = (text: string) => {
    if (!readAloud || typeof window === "undefined" || !window.speechSynthesis) return
    // Don't interrupt if AI is already asking a question
    if (isAiSpeaking) return
    const langCode = getLangMap()[language] || "en-US"
    const ack = new SpeechSynthesisUtterance(text)
    ack.volume = 0.45
    ack.rate = 1.1
    ack.lang = langCode
    const voices = window.speechSynthesis.getVoices()
    const matchingVoice = voices.find(v => v.lang.startsWith(langCode) || v.lang.startsWith(langCode.split("-")[0]))
    if (matchingVoice) ack.voice = matchingVoice
    window.speechSynthesis.speak(ack)
  }

  // Keep speakAckRef current so the SpeechRecognition closure always sees the latest version
  speakAckRef.current = speakAck

  // Browser Speak Synthesis (for full questions)
  const speakQuestion = (text: string) => {
    if (!readAloud || typeof window === "undefined" || !window.speechSynthesis) return
    window.speechSynthesis.cancel()
    setIsAiSpeaking(true)

    const utterance = new SpeechSynthesisUtterance(text)
    utterance.volume = 0.5 // Set volume slightly softer (comfort level)
    const langCode = getLangMap()[language] || "en-US"
    utterance.lang = langCode

    const voices = window.speechSynthesis.getVoices()
    const matchingVoice = voices.find(v => v.lang.startsWith(langCode) || v.lang.startsWith(langCode.split("-")[0]))
    if (matchingVoice) {
      utterance.voice = matchingVoice
    }

    utterance.onend = () => {
      setIsAiSpeaking(false)
    }
    utterance.onerror = () => {
      setIsAiSpeaking(false)
    }

    window.speechSynthesis.speak(utterance)
  }

  // Voice Recording Toggle
  const toggleRecording = () => {
    if (!recognitionRef.current) {
      alert("Voice input is not supported in this browser. Please use Chrome or Edge.")
      return
    }

    if (isRecording) {
      recognitionRef.current.stop()
      setIsRecording(false)
      setInterimTranscript("")
      // Stop media recorder if active
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop()
      }
    } else {
      try {
        recognitionRef.current.start()
        setIsRecording(true)
        // Start streaming audio to cloud
        startVoiceStreamingWithRecognition()
        // Immediate verbal confirmation that mic is active
        lastAckTimeRef.current = Date.now()
        setTimeout(() => speakAckRef.current("I'm listening."), 300)
      } catch (err) {
        console.error("Failed to start speech recognition:", err)
      }
    }
  }

  // Real-time voice streaming to cloud
  const startVoiceStreamingWithRecognition = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false })
      streamRef.current = stream
      
      const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' })
      mediaRecorderRef.current = mediaRecorder
      
      const audioChunks: Blob[] = []

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunks.push(event.data)
          
          // Stream chunks as they arrive (real-time transmission)
          if (audioChunks.length > 0) {
            const audioBlob = new Blob([event.data], { type: 'audio/webm' })
            streamAudioChunkToCloud(audioBlob, activeSession?.id)
          }
        }
      }

      mediaRecorder.onstart = () => {
        audioChunks.length = 0
      }

      mediaRecorder.start(250) // Emit data every 250ms for real-time streaming
    } catch (err) {
      console.error('Failed to start voice streaming:', err)
    }
  }

  // Send audio chunks to cloud in real-time
  const streamAudioChunkToCloud = async (audioBlob: Blob, sessionId?: string) => {
    if (!sessionId) return
    
    try {
      const formData = new FormData()
      formData.append('audio', audioBlob, `chunk-${Date.now()}.webm`)
      formData.append('sessionId', sessionId)
      formData.append('messageId', `msg-${Date.now()}`)

      const response = await fetch('/api/chat/voice', {
        method: 'POST',
        body: formData,
      })

      const json = await response.json()
      if (!response.ok) {
        console.warn('Voice chunk upload warning:', json.error)
      }
    } catch (err) {
      console.error('Voice streaming error:', err)
    }
  }

  // Cleanup voice streaming resources
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop())
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop()
      }
    }
  }, [])

  // Action Handlers
  const handleSetupInterview = async () => {
    setSetupRunning(true)
    const targetRole = customRole.trim() || role
    try {
      const res = await fetch("/api/resume/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "setup",
          role: targetRole,
          type: interviewType,
          jobDescription: jdText,
        }),
      })

      const json = await res.json()
      if (json.jobRole) {
        setSeniority(json.seniorityLevel)
        setDifficulty(json.difficulty)
        setTargetSkills(json.requiredSkills || [])
        setInterviewPlan(json.interviewPlan)
      }
    } catch (err) {
      console.error(err)
    } finally {
      setSetupRunning(false)
    }
  }

  const handleStartImmediate = async () => {
    setSetupRunning(true)
    const targetRole = customRole.trim() || role
    try {
      const res = await fetch("/api/resume/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "start_chat",
          role: targetRole,
          type: interviewType,
          difficulty,
          seniority,
          skills: targetSkills,
          jobDescription: jdText,
          interviewPlan,
          language,
        }),
      })

      const json = await res.json()
      if (json.session) {
        setActiveSession(json.session)
        setCurrentQuestionIndex(0)
        setAnswerText("")
        setIsChatEnded(false)
        setStep("active")

        // Speak first question
        const firstQ = json.session.questions?.find((q: any) => q.index === 0)?.question
        if (firstQ) {
          setTimeout(() => speakQuestion(firstQ), 800)
        }
      }
    } catch (err) {
      console.error(err)
    } finally {
      setSetupRunning(false)
    }
  }

  const handleScheduleInterview = async () => {
    if (!scheduleDate || !scheduleTime) {
      alert("Please select both Date and Time for the scheduled interview.")
      return
    }

    setSchedulingRunning(true)
    const targetRole = customRole.trim() || role
    const scheduledAt = new Date(`${scheduleDate}T${scheduleTime}`).toISOString()

    try {
      const res = await fetch("/api/resume/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "schedule",
          role: targetRole,
          type: interviewType,
          scheduledAt,
          difficulty,
          seniority,
          skills: targetSkills,
          jobDescription: jdText,
          interviewPlan,
          language,
        }),
      })

      const json = await res.json()
      if (json.session) {
        alert("Interview scheduled successfully!")
        setStep("lobby")
        setLobbyTab("prep")
        // Reset states
        setJdText("")
        setCustomRole("")
        setSeniority("")
        setDifficulty("")
        setTargetSkills([])
        setInterviewPlan("")
        setScheduleDate("")
        setScheduleTime("")
      }
    } catch (err) {
      console.error(err)
    } finally {
      setSchedulingRunning(false)
    }
  }

  const handleStartScheduled = async (schedSession: PastSession) => {
    setLoadingLobby(true)
    try {
      const res = await fetch("/api/resume/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "start_chat",
          sessionId: schedSession.id,
        }),
      })

      const json = await res.json()
      if (json.session) {
        setActiveSession(json.session)
        setCurrentQuestionIndex(0)
        setAnswerText("")
        setIsChatEnded(false)
        setStep("active")

        // Read language from metadata stashed in scheduled session
        const metadata = json.session.questions?.find((q: any) => q.index === -1)
        if (metadata?.language) {
          setLanguage(metadata.language)
        }

        // Speak first question
        const firstQ = json.session.questions?.find((q: any) => q.index === 0)?.question
        if (firstQ) {
          setTimeout(() => speakQuestion(firstQ), 800)
        }
      }
    } catch (err) {
      console.error(err)
    } finally {
      setLoadingLobby(false)
    }
  }

  const handleDeleteSession = async (sessId: string, e: React.MouseEvent) => {
    e.stopPropagation()
    if (!confirm("Are you sure you want to cancel or delete this interview?")) return
    try {
      const res = await fetch("/api/resume/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "delete",
          sessionId: sessId,
        }),
      })
      if (res.ok) {
        fetchLobbyData()
      }
    } catch (err) {
      console.error(err)
    }
  }

  const handleRepeatQuestion = () => {
    if (!activeSession) return
    const curQ = activeSession.questions?.find((q: any) => q.index === currentQuestionIndex)?.question
    if (curQ) {
      setRepeatingText(true)
      speakQuestion(curQ)
      setTimeout(() => setRepeatingText(false), 2500)
    }
  }

  // Analyze user's speech/answer in real-time
  const analyzeUserAnswer = async (userAnswer: string) => {
    if (!activeSession || !userAnswer.trim()) return
    
    setAnalysisLoading(true)
    try {
      const currentQ = activeSession.questions?.find((q: any) => q.index === currentQuestionIndex)?.question || ""
      const conversationHistory = getChatMessages().map((m: any) => `${m.sender}: ${m.text}`).join('\n')

      const res = await fetch("/api/resume/interview/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userSpeech: userAnswer,
          sessionId: activeSession.id,
          currentQuestion: currentQ,
          conversationHistory,
          language,
        }),
      })

      const json = await res.json()
      if (json.success) {
        setAnswerAnalysis(json.analysis)
        setAiResponse(json.aiResponse)
        
        // Speak the AI response
        if (json.aiResponse?.aiResponse) {
          setTimeout(() => speakQuestion(json.aiResponse.aiResponse), 600)
        }
      }
    } catch (err) {
      console.error("Analysis failed:", err)
    } finally {
      setAnalysisLoading(false)
    }
  }

  const handleSubmitAnswer = async () => {
    if (!activeSession) return

    // Cancel speech synthesis
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel()
      setIsAiSpeaking(false)
    }

    const answerStr = answerText.trim()
    if (!answerStr) {
      alert("Please enter or dictate an answer before submitting.")
      return
    }

    setSubmittingAnswer(true)
    setIsRecording(false)
    setInterimTranscript("")
    setHeardYou(false)
    if (ackTimeoutRef.current) clearTimeout(ackTimeoutRef.current)
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop()
      } catch (e) {}
    }

    try {
      // First, analyze the user's answer
      await analyzeUserAnswer(answerStr)

      // Then submit to the interview system for scoring
      const res = await fetch("/api/resume/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "evaluate_chat_answer",
          sessionId: activeSession.id,
          answer: answerStr,
        }),
      })

      const json = await res.json()
      if (json.session) {
        setActiveSession(json.session)
        setAnswerText("")

        const nextIdx = currentQuestionIndex + 1
        setCurrentQuestionIndex(nextIdx)

        // Speak next question
        const nextQ = json.session.questions?.find((q: any) => q.index === nextIdx)?.question
        if (nextQ) {
          setTimeout(() => speakQuestion(nextQ), 600)
        }

        if (json.isLast) {
          setIsChatEnded(true)
        }
      }
    } catch (err) {
      console.error(err)
    } finally {
      setSubmittingAnswer(false)
    }
  }

  const handleFinalizeInterview = async (sessId: string) => {
    setSubmittingAnswer(true)
    try {
      const res = await fetch("/api/resume/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "finalize",
          sessionId: sessId,
        }),
      })

      const json = await res.json()
      if (json.session) {
        setReportSession(json.session)
        setStep("report")
      }
    } catch (err) {
      console.error(err)
    } finally {
      setSubmittingAnswer(false)
    }
  }

  const handleEndInterviewEarly = async () => {
    if (!activeSession) return
    if (!confirm("Are you sure you want to end the interview early? Your scorecard will be generated based on answers submitted so far.")) return
    
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel()
      setIsAiSpeaking(false)
    }

    handleFinalizeInterview(activeSession.id)
  }

  const handleViewPastReport = (sess: PastSession) => {
    setReportSession(sess)
    setStep("report")
  }

  const getChatMessages = () => {
    const msgs: { sender: "AI" | "Candidate"; text: string }[] = []
    if (!activeSession) return msgs

    const questions = activeSession.questions || []
    const answers = activeSession.answers || []

    questions.forEach((q: any) => {
      if (q.index === -1) return
      
      msgs.push({
        sender: "AI",
        text: q.question
      })

      const matchingAnswer = answers.find((a: any) => a.index === q.index)
      if (matchingAnswer) {
        msgs.push({
          sender: "Candidate",
          text: matchingAnswer.answer
        })
      }
    })

    return msgs
  }

  // --- RENDERING VIEWS ---

  // 1. NO RESUME WORKFLOW SCREEN
  if (!hasResume) {
    return (
      <div>
        <PageHeader
          title="AI Mock Interview"
          description="Practice interactive mock interviews and get instant scorecard analytics."
        />
        <div className="mt-8 flex flex-col items-center justify-center gap-4 rounded-xl border border-dashed border-border bg-muted/30 py-24 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-primary/10">
            <UploadCloud className="size-6 text-primary" />
          </div>
          <div className="max-w-md">
            <h3 className="text-lg font-bold text-foreground">No resume found</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Please upload your resume to generate interview plans and questions tailored to your experience and skills.
            </p>
          </div>
          <Button className="mt-4" render={<Link href="/dashboard/resume" />}>
            Upload Resume
          </Button>
        </div>
      </div>
    )
  }

  // 2. LOBBY VIEW
  if (step === "lobby") {
    const completedList = [...pastInterviews].reverse()
    const chartData = completedList.map((item, idx) => ({
      name: `Int ${idx + 1}`,
      score: item.overall_score || 0,
      role: item.target_role,
    }))

    const averageHistoricalScore = pastInterviews.length > 0
      ? Math.round(pastInterviews.reduce((acc, curr) => acc + (curr.overall_score || 0), 0) / pastInterviews.length)
      : 0

    return (
      <div className="space-y-6">
        <PageHeader
          title="AI Mock Interview Agent"
          description="Conduct realistic interactive job interviews in multiple languages with custom focus areas."
        >
          <Button onClick={() => setStep("config")}>
            <Sparkles className="size-4" />
            New Interview
          </Button>
        </PageHeader>

        {/* Tab Headers */}
        <div className="flex border-b border-border">
          <button
            onClick={() => setLobbyTab("prep")}
            className={cn(
              "px-4 py-2 text-sm font-semibold border-b-2 transition-colors",
              lobbyTab === "prep"
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            <Calendar className="inline-block size-4 mr-2" />
            Schedule & Prep
          </button>
          <button
            onClick={() => setLobbyTab("history")}
            className={cn(
              "px-4 py-2 text-sm font-semibold border-b-2 transition-colors",
              lobbyTab === "history"
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            <History className="inline-block size-4 mr-2" />
            Performance History ({pastInterviews.length})
          </button>
        </div>

        {loadingLobby ? (
          <div className="flex h-64 items-center justify-center">
            <Loader2 className="size-8 animate-spin text-primary" />
          </div>
        ) : lobbyTab === "prep" ? (
          <div className="grid gap-6 lg:grid-cols-3">
            {/* Scheduled/Upcoming section */}
            <div className="lg:col-span-2 space-y-4">
              <h3 className="text-lg font-bold text-foreground">Upcoming Interviews</h3>
              {scheduledInterviews.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 border border-dashed border-border rounded-xl bg-muted/20 text-center">
                  <Clock className="size-8 text-muted-foreground mb-2" />
                  <p className="text-sm text-muted-foreground">No upcoming interviews scheduled.</p>
                  <Button variant="outline" size="sm" className="mt-3" onClick={() => setStep("config")}>
                    Schedule One Now
                  </Button>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {scheduledInterviews.map((session) => {
                    const metadata = session.questions?.find((q: any) => q.index === -1)
                    const dateObj = new Date(session.started_at)
                    return (
                      <Card key={session.id} className="relative group overflow-hidden border-border bg-card">
                        <CardHeader className="pb-2">
                          <div className="flex justify-between items-start">
                            <Badge variant="secondary">{metadata?.actual_type || session.interview_type}</Badge>
                            <button
                              onClick={(e) => handleDeleteSession(session.id, e)}
                              className="text-muted-foreground hover:text-destructive transition-colors"
                              title="Cancel Interview"
                            >
                              <Trash2 className="size-4" />
                            </button>
                          </div>
                          <CardTitle className="text-base mt-2">{session.target_role}</CardTitle>
                        </CardHeader>
                        <CardContent className="text-xs text-muted-foreground space-y-2">
                          <div className="flex items-center gap-1.5">
                            <Calendar className="size-3.5" />
                            <span>{dateObj.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Clock className="size-3.5" />
                            <span>{dateObj.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Award className="size-3.5" />
                            <span>Difficulty: {metadata?.difficulty || "Medium"}</span>
                          </div>
                          {metadata?.language && (
                            <div className="flex items-center gap-1.5">
                              <Brain className="size-3.5 text-primary" />
                              <span>Language: {metadata.language}</span>
                            </div>
                          )}
                          <Button className="w-full mt-4 size-sm" onClick={() => handleStartScheduled(session)}>
                            <Play className="size-3.5" />
                            Start Interview
                          </Button>
                        </CardContent>
                      </Card>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Quick Prep Resources panel */}
            <div className="space-y-4">
              <h3 className="text-lg font-bold text-foreground">Interview Tips</h3>
              <Card>
                <CardContent className="pt-6 space-y-4 text-sm text-muted-foreground">
                  <div className="flex gap-3">
                    <Brain className="size-5 shrink-0 text-primary mt-0.5" />
                    <div>
                      <h4 className="font-semibold text-foreground">Personalized AI Interaction</h4>
                      <p className="text-xs mt-1">Grounded directly on your extracted resume skills, projects, and latest Job Match description.</p>
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <Volume2 className="size-5 shrink-0 text-primary mt-0.5" />
                    <div>
                      <h4 className="font-semibold text-foreground">Multi-turn Conversational</h4>
                      <p className="text-xs mt-1">Choose your preferred language (English, Spanish, Hindi, etc.). Use text or voice input to respond.</p>
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <TrendingUp className="size-5 shrink-0 text-primary mt-0.5" />
                    <div>
                      <h4 className="font-semibold text-foreground">Structured Phases</h4>
                      <p className="text-xs mt-1">Progress through Icebreaker, Resume Verification, Core Q&A, situational problem-solving challenge, and Candidate Q&A.</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Score History Chart & Analytics */}
            {pastInterviews.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 border border-dashed border-border rounded-xl bg-muted/20 text-center">
                <BarChart3 className="size-10 text-muted-foreground mb-2" />
                <p className="text-sm text-muted-foreground">No past mock interviews completed yet.</p>
              </div>
            ) : (
              <div className="grid gap-6 lg:grid-cols-3">
                <Card className="lg:col-span-2">
                  <CardHeader>
                    <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                      <TrendingUp className="size-4 text-primary" />
                      Score Progression Trend
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={chartData} margin={{ left: -20, right: 10, top: 10, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                          <XAxis dataKey="name" stroke="var(--muted-foreground)" fontSize={11} tickLine={false} />
                          <YAxis domain={[0, 100]} stroke="var(--muted-foreground)" fontSize={11} tickLine={false} />
                          <Tooltip
                            contentStyle={{
                              background: "var(--popover)",
                              border: "1px solid var(--border)",
                              borderRadius: "0.5rem",
                              fontSize: "12px",
                            }}
                          />
                          <Line type="monotone" dataKey="score" stroke="var(--primary)" strokeWidth={3} dot={{ r: 5 }} activeDot={{ r: 7 }} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </CardContent>
                </Card>

                <Card className="flex flex-col justify-center text-center p-6 bg-primary/5 border-primary/20">
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Average Competency Score</span>
                  <span className="text-6xl font-extrabold text-foreground mt-3">{averageHistoricalScore}%</span>
                  <span className="text-xs text-primary font-medium mt-3">Ready for technical review</span>
                </Card>
              </div>
            )}

            {/* List of past interviews */}
            {pastInterviews.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wider">Previous Interviews</h3>
                <div className="flex flex-col gap-2">
                  {pastInterviews.map((session) => {
                    const metadata = session.questions?.find((q: any) => q.index === -1)
                    return (
                      <div
                        key={session.id}
                        onClick={() => handleViewPastReport(session)}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 border border-border rounded-xl bg-card hover:border-primary/40 cursor-pointer transition-colors"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-foreground">{session.target_role}</span>
                            <Badge variant="outline" className="text-[10px]">{metadata?.actual_type || session.interview_type}</Badge>
                          </div>
                          <span className="text-xs text-muted-foreground block mt-1">
                            Completed on: {new Date(session.completed_at || '').toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                          </span>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <span className="text-xs text-muted-foreground block">Competency Score</span>
                            <span className="text-lg font-bold text-foreground">{session.overall_score}%</span>
                          </div>
                          <button
                            onClick={(e) => handleDeleteSession(session.id, e)}
                            className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors"
                            title="Delete Record"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    )
  }

  // 3. CONFIGURATION / SETUP VIEW
  if (step === "config") {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => setStep("lobby")}>
            <ArrowLeft className="size-4 mr-1" />
            Back
          </Button>
          <PageHeader
            title="Setup AI Mock Interview"
            description="Customize target roles, skills, and languages leveraging your existing profile and job match data."
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Setup Form */}
          <div className="lg:col-span-2 space-y-6">
            <Card>
              <CardContent className="pt-6 space-y-5">
                {/* Greeting Header */}
                <div className="bg-primary/5 p-4 rounded-xl border border-primary/10">
                  <h3 className="text-sm font-bold text-primary flex items-center gap-1.5">
                    <Sparkles className="size-4" />
                    Welcome, {candidateName || "Candidate"}!
                  </h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    Welcome to the Mock Interview configuration. We have automatically pre-filled your job role, target skills, and target job description from your active profile and latest Job Match analysis.
                  </p>
                </div>

                {/* Preferred Language Select */}
                <div>
                  <label className="text-sm font-medium text-foreground mb-2 block">Interview Language</label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {LANGUAGES.map((lang) => (
                      <option key={lang.code} value={lang.code}>
                        {lang.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Select Job Role */}
                <div>
                  <label className="text-sm font-medium text-foreground mb-2 block">Target Job Role</label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {interviewRoles.slice(0, 6).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => {
                          setRole(r)
                          setCustomRole("")
                        }}
                        className={cn(
                          "px-3 py-2 text-xs font-semibold rounded-lg border text-center transition-colors",
                          role === r && !customRole
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"
                        )}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                  <Input
                    placeholder="Or type a custom job role..."
                    className="mt-3"
                    value={customRole}
                    onChange={(e) => {
                      setCustomRole(e.target.value)
                      setRole("")
                    }}
                  />
                </div>

                {/* Select Interview Type */}
                <div>
                  <label className="text-sm font-medium text-foreground mb-2 block">Interview Type</label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {[
                      "Technical Interview",
                      "HR Interview",
                      "Behavioral Interview",
                      "System Design Interview",
                      "Mixed Interview"
                    ].map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setInterviewType(t)}
                        className={cn(
                          "px-3 py-2 text-xs font-semibold rounded-lg border text-center transition-colors",
                          interviewType === t
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"
                        )}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Target Skills Display */}
                {targetSkills.length > 0 && (
                  <div>
                    <label className="text-sm font-medium text-foreground mb-1 block">Tailored Skills to Assess</label>
                    <div className="flex flex-wrap gap-1.5">
                      {targetSkills.slice(0, 12).map((skill) => (
                        <Badge key={skill} variant="secondary" className="text-xs bg-muted/60 text-foreground">
                          {skill}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {/* Paste Job Description */}
                <div>
                  <label className="text-sm font-medium text-foreground mb-2 block">Job Description (JD) - Optional</label>
                  <Textarea
                    placeholder="Auto-populated latest job description text..."
                    rows={6}
                    value={jdText}
                    onChange={(e) => setJdText(e.target.value)}
                  />
                </div>

                {/* Trigger AI Analysis */}
                <Button className="w-full" onClick={handleSetupInterview} disabled={setupRunning}>
                  {setupRunning ? <RefreshCw className="size-4 animate-spin mr-2" /> : <Sparkles className="size-4 mr-2" />}
                  {setupRunning ? "Analyzing Resume + JD..." : "Analyze & Generate Plan"}
                </Button>
              </CardContent>
            </Card>

            {/* Generated Plan Details */}
            {interviewPlan && (
              <Card className="border-primary/20 bg-primary/5">
                <CardHeader>
                  <CardTitle className="text-sm flex items-center gap-1.5 font-bold">
                    <Brain className="size-4.5 text-primary" />
                    Personalized Plan Overview
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-muted-foreground block text-xs">Identified Seniority</span>
                      <Badge className="mt-1">{seniority || "Junior"}</Badge>
                    </div>
                    <div>
                      <span className="text-muted-foreground block text-xs">AI Interview Difficulty</span>
                      <Badge className="mt-1">{difficulty || "Medium"}</Badge>
                    </div>
                  </div>

                  <div>
                    <span className="text-muted-foreground block text-xs mb-1.5 font-semibold">Target Assessable Skills</span>
                    <div className="flex flex-wrap gap-1.5">
                      {targetSkills.map(skill => (
                        <Badge key={skill} variant="outline" className="text-xs bg-card">{skill}</Badge>
                      ))}
                    </div>
                  </div>

                  <div className="border-t border-border pt-4">
                    <span className="text-muted-foreground block text-xs mb-2 font-semibold">Dynamic Rounds Outline</span>
                    <div className="text-xs text-muted-foreground leading-relaxed whitespace-pre-line bg-card p-3 rounded-lg border border-border max-h-48 overflow-y-auto">
                      {interviewPlan}
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Action Choice Column (Start now / Schedule) */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base font-bold">Start Immediate</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground mb-4">Launch the Google Meet lobby right away. Verify that you are in a quiet room and have mic/webcam enabled.</p>
                <Button className="w-full" disabled={!interviewPlan || setupRunning} onClick={handleStartImmediate}>
                  <Play className="size-4 mr-2" />
                  Start Now
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base font-bold">Schedule for Later</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-xs text-muted-foreground">Select a date and time. This interview will be saved and visible under upcoming dashboard schedules.</p>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground mb-1 block">Date</label>
                  <Input type="date" value={scheduleDate} onChange={(e) => setScheduleDate(e.target.value)} />
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground mb-1 block">Time</label>
                  <Input type="time" value={scheduleTime} onChange={(e) => setScheduleTime(e.target.value)} />
                </div>
                <Button variant="outline" className="w-full mt-2" disabled={!interviewPlan || schedulingRunning} onClick={handleScheduleInterview}>
                  {schedulingRunning ? <Loader2 className="size-4 animate-spin mr-2" /> : <Calendar className="size-4 mr-2" />}
                  Schedule Interview
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    )
  }

  // 4. ACTIVE INTERVIEW VIEW (GOOGLE MEET STYLE PANEL)
  if (step === "active" && activeSession) {
    const totalQuestionsCount = 6
    const currentQ = activeSession.questions?.find((q: any) => q.index === currentQuestionIndex)?.question || "Evaluating latest response..."

    const messages = getChatMessages()

    return (
      <div className="space-y-6 max-w-7xl mx-auto h-[calc(100vh-180px)] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border pb-4 shrink-0">
          <div>
            <span className="text-xs text-primary font-bold uppercase tracking-wider flex items-center gap-1">
              <span className="size-2 rounded-full bg-red-500 animate-pulse" />
              LIVE INTERVIEW MEETING
            </span>
            <h2 className="text-xl font-bold text-foreground mt-0.5">
              {activeSession.target_role} • {interviewType}
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground">
              Progress: Phase {Math.min(6, currentQuestionIndex + 1)} of 6
            </span>
            <Progress value={(Math.min(6, currentQuestionIndex + 1) / totalQuestionsCount) * 100} className="w-32" />
            <Button variant="destructive" size="sm" onClick={handleEndInterviewEarly}>
              Leave
            </Button>
          </div>
        </div>

        {/* Main Content Layout */}
        <div className="grid gap-6 lg:grid-cols-3 flex-1 overflow-hidden">
          
          {/* Left Panel: Video Tiles Grid (2/3 width) */}
          <div className="lg:col-span-2 flex flex-col justify-between gap-4 h-full overflow-hidden">
            <div className="grid md:grid-cols-2 gap-4 flex-1 items-stretch min-h-[300px]">
              
              {/* Tile 1: AI Interviewer Video Feed */}
              <Card className={cn(
                "flex flex-col justify-between items-center relative overflow-hidden bg-zinc-950 border-zinc-800 shadow-xl transition-all duration-300",
                isAiSpeaking ? "border-primary/60 ring-2 ring-primary/20" : ""
              )}>
                {/* Meeting Connection Info */}
                <div className="absolute top-4 left-4 bg-zinc-900/85 backdrop-blur border border-zinc-800 px-3 py-1 rounded-full text-[10px] font-bold text-zinc-300 flex items-center gap-1.5 z-10">
                  <span className="size-2 rounded-full bg-green-500" />
                  AI Lead Interviewer • LIVE HD
                </div>
                
                {/* Active Speaking Indicator Overlay */}
                {isAiSpeaking && (
                  <div className="absolute top-4 right-4 flex items-center gap-1 bg-primary border border-primary/30 px-3 py-1 rounded-full text-[10px] font-bold text-primary-foreground animate-pulse z-10">
                    SPEAKING
                  </div>
                )}

                {/* Looping Zoom camera view simulation */}
                <div className="relative w-full h-full flex-1 flex items-center justify-center bg-zinc-900 overflow-hidden group">
                  <img
                    src="/interviewer.png"
                    className={cn(
                      "w-full h-full object-cover select-none filter brightness-95 transition-transform duration-10000 ease-in-out scale-105",
                      isAiSpeaking ? "scale-110" : ""
                    )}
                    alt="AI Interviewer"
                  />
                  {/* Web camera overlay visual scanner line */}
                  <div className="absolute inset-0 bg-gradient-to-b from-transparent via-zinc-800/10 to-transparent h-1/2 w-full animate-bounce opacity-40 pointer-events-none" />
                  
                  {/* Overlay shadow mask */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30 pointer-events-none" />

                  {/* Audio visualizer bar graph overlay */}
                  <div className="absolute bottom-4 right-4 bg-zinc-950/80 backdrop-blur-md px-3 py-1.5 rounded-lg border border-zinc-800 flex items-end justify-center gap-1 w-[80px] h-10 pb-1 pointer-events-none">
                    <div className={cn("w-1 bg-primary rounded-full transition-all duration-300", isAiSpeaking ? "animate-pulse h-6" : "h-1.5")} />
                    <div className={cn("w-1 bg-primary rounded-full transition-all duration-300 delay-75", isAiSpeaking ? "animate-pulse h-7" : "h-1.5")} />
                    <div className={cn("w-1 bg-violet-500 rounded-full transition-all duration-300 delay-150", isAiSpeaking ? "animate-pulse h-8" : "h-1.5")} />
                    <div className={cn("w-1 bg-primary rounded-full transition-all duration-300 delay-75", isAiSpeaking ? "animate-pulse h-5" : "h-1.5")} />
                  </div>
                </div>

                <div className="absolute bottom-4 left-4 text-xs font-semibold text-zinc-300 bg-zinc-900/80 px-2 py-1 rounded border border-zinc-800/50">
                  AI Interviewer
                </div>
              </Card>

              {/* Tile 2: Candidate Video Feed or Avatar */}
              <Card className="flex flex-col justify-between items-center relative overflow-hidden bg-zinc-950 border-zinc-800 shadow-xl">
                <div className="absolute top-4 left-4 bg-zinc-900/80 backdrop-blur border border-zinc-800 px-3 py-1 rounded-full text-[10px] font-bold text-zinc-400 z-10">
                  CANDIDATE (YOU)
                </div>

                {isRecording && (
                  <div className="absolute top-4 right-4 flex items-center gap-1 bg-red-500/20 border border-red-500/30 px-3 py-1 rounded-full text-[10px] font-bold text-red-400 animate-pulse z-10">
                    <Mic className="size-3 mr-0.5 animate-bounce" />
                    RECORDING VOICE
                  </div>
                )}

                {cameraOn ? (
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover transform -scale-x-100 flex-1"
                  />
                ) : (
                  <div className="flex-1 flex flex-col justify-center items-center gap-4">
                    <div className="size-28 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-400 text-3xl font-extrabold border-4 border-zinc-700">
                      {candidateName.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="font-bold text-zinc-200">{candidateName}</h3>
                      <p className="text-xs text-zinc-400 mt-1">Interview Candidate</p>
                    </div>
                  </div>
                )}

                <div className="absolute bottom-4 left-4 text-xs font-semibold text-zinc-400 bg-zinc-900/80 px-2 py-1 rounded border border-zinc-800/50">
                  {candidateName}
                </div>
              </Card>
            </div>

            {/* Controls Toolbar (Below Videos) */}
            <div className="flex items-center justify-center gap-4 bg-zinc-900/90 border border-zinc-800/80 py-3.5 px-6 rounded-2xl shadow-xl shrink-0">
              {/* Mic Toggle Button */}
              <Button
                variant={micMuted ? "destructive" : "secondary"}
                size="icon"
                className="rounded-full size-11"
                onClick={() => setMicMuted(!micMuted)}
                title={micMuted ? "Unmute Mic" : "Mute Mic"}
              >
                {micMuted ? <MicOff className="size-5" /> : <Mic className="size-5" />}
              </Button>

              {/* Camera Toggle Button */}
              <Button
                variant={cameraOn ? "secondary" : "destructive"}
                size="icon"
                className="rounded-full size-11"
                onClick={() => setCameraOn(!cameraOn)}
                title={cameraOn ? "Turn Camera Off" : "Turn Camera On"}
              >
                {cameraOn ? <Video className="size-5" /> : <VideoOff className="size-5" />}
              </Button>

              {/* TTS Read Aloud Selector */}
              <Button
                variant={readAloud ? "secondary" : "ghost"}
                size="icon"
                className="rounded-full size-11"
                onClick={() => setReadAloud(!readAloud)}
                title={readAloud ? "Mute AI Voice Output" : "Enable AI Voice Output"}
              >
                {readAloud ? <Volume2 className="size-5" /> : <VolumeX className="size-5" />}
              </Button>

              {/* Repeat Question Button */}
              <Button
                variant="outline"
                size="sm"
                className="h-10 text-xs px-4"
                onClick={handleRepeatQuestion}
                disabled={submittingAnswer || repeatingText || isChatEnded}
              >
                <Repeat className="size-4 mr-2" />
                {repeatingText ? "Speaking..." : "Repeat"}
              </Button>

              <Badge variant="outline" className="ml-auto text-zinc-500 border-zinc-800 text-[10px] uppercase">
                Lang: {language}
              </Badge>
            </div>
          </div>

          {/* Right Panel: Analysis & Chat (1/3 width) */}
          <div className="flex flex-col gap-4 h-full overflow-hidden">
            {/* Hidden Canvas for Proctoring */}
            <canvas ref={proctorCanvasRef} className="hidden" />
            
            {/* Proctoring Warning Overlay */}
            <AnimatePresence>
              {proctoringWarning && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-[100] flex items-center justify-center bg-zinc-950/90 backdrop-blur-md p-6"
                >
                  <div className="bg-zinc-900 border-2 border-destructive p-8 rounded-3xl max-w-md text-center space-y-5 shadow-2xl">
                    <div className="mx-auto bg-destructive/20 size-20 rounded-full flex items-center justify-center shadow-inner">
                      <AlertCircle className="size-10 text-destructive animate-pulse" />
                    </div>
                    <h2 className="text-2xl font-black text-white tracking-tight uppercase">Security Alert</h2>
                    <p className="text-base text-zinc-300 font-medium">
                      {proctoringWarning}
                    </p>
                    <p className="text-xs text-zinc-500 font-semibold uppercase tracking-wider">
                      Please correct this to automatically resume the interview.
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Chat Panel */}
            <Card className="flex flex-col border border-border bg-card shadow-xl overflow-hidden flex-1">
              <CardHeader className="py-3 px-4 border-b border-border shrink-0 bg-muted/40">
                <CardTitle className="text-sm font-bold flex items-center justify-between">
                  <span>Meeting Chat</span>
                  <Badge variant="secondary" className="text-[10px] px-1.5 py-0.5">
                    Live Transcript
                  </Badge>
                </CardTitle>
              </CardHeader>
              
              {/* Scrollable Transcript Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0">
                {messages.map((msg, i) => (
                  <div
                    key={i}
                    className={cn(
                      "flex flex-col max-w-[85%] gap-1.5",
                      msg.sender === "AI" ? "self-start" : "self-end items-end ml-auto"
                    )}
                  >
                    <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                    {msg.sender === "AI" ? "Interviewer" : candidateName}
                  </span>
                  <div
                    className={cn(
                      "p-3 rounded-2xl text-sm leading-relaxed shadow-sm",
                      msg.sender === "AI"
                        ? "bg-muted text-foreground rounded-tl-none border border-border"
                        : "bg-primary text-primary-foreground rounded-tr-none"
                    )}
                  >
                    {msg.text}
                  </div>
                </div>
              ))}

              {/* Loader placeholder when AI is thinking */}
              {submittingAnswer && (
                <div className="flex flex-col max-w-[85%] gap-1.5 self-start">
                  <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Interviewer
                  </span>
                  <div className="p-3 rounded-2xl rounded-tl-none bg-muted text-muted-foreground border border-border flex items-center gap-2 text-xs">
                    <Loader2 className="size-3.5 animate-spin text-primary" />
                    <span>Evaluating response and preparing next phase...</span>
                  </div>
                </div>
              )}

              <div ref={chatEndRef} />
              </div>

              {/* "Heard You" Confirmation Banner */}
              {isRecording && (
                <div className={cn(
                  "mx-3 mb-0 flex items-center gap-2 px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition-all duration-300",
                  heardYou
                    ? "bg-green-500/15 border-green-500/40 text-green-400"
                    : "bg-muted/40 border-border text-muted-foreground"
                )}>
                  <span className={cn(
                    "size-2 rounded-full shrink-0 transition-colors duration-300",
                    heardYou ? "bg-green-400 animate-pulse" : "bg-muted-foreground/40 animate-pulse"
                  )} />
                  {heardYou
                    ? "✓ Got it — I heard you!"
                    : interimTranscript
                      ? `Hearing: "${interimTranscript.slice(0, 60)}${interimTranscript.length > 60 ? "..." : ""}"`
                      : "🎤 Listening... speak now"
                  }
                </div>
              )}

              {/* Input Area */}
              <div className="p-3 border-t border-border shrink-0 bg-muted/20">
                {isChatEnded ? (
                  <div className="space-y-2">
                    <div className="text-center text-xs text-muted-foreground mb-1">
                      The mock interview has concluded. Press below to generate your report.
                    </div>
                    <Button
                      className="w-full h-11 text-sm bg-gradient-to-r from-primary to-violet-600 hover:from-primary hover:to-violet-700 shadow-md font-semibold"
                      onClick={() => handleFinalizeInterview(activeSession.id)}
                      disabled={submittingAnswer}
                    >
                      {submittingAnswer ? (
                        <>
                          <Loader2 className="size-4 animate-spin mr-2" />
                          Generating Scorecard...
                        </>
                      ) : (
                        <>
                          <Award className="size-4 mr-2" />
                          View Performance Scorecard
                        </>
                      )}
                    </Button>
                  </div>
                ) : (
                <div className="flex gap-2 items-end">
                    <div className="flex-1 relative">
                      <Textarea
                        placeholder={isRecording ? "Listening to your voice... Speak now." : micMuted ? "Mic is muted in toolbar. Unmute first to dictate..." : "Type your response here, or click the mic button to speak..."}
                        value={answerText}
                        onChange={(e) => setAnswerText(e.target.value)}
                        rows={2}
                        disabled={submittingAnswer || micMuted}
                        className="resize-none pr-10 text-sm py-2"
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault()
                            handleSubmitAnswer()
                          }
                        }}
                      />

                      {/* Live interim transcript overlay hint */}
                      {isRecording && interimTranscript && (
                        <div className="absolute left-3 bottom-10 right-10 text-xs text-muted-foreground/60 italic truncate pointer-events-none">
                          {interimTranscript}
                        </div>
                      )}
                    </div>

                    <Button
                      onClick={handleSubmitAnswer}
                      disabled={submittingAnswer || !answerText.trim()}
                      size="icon"
                      className="rounded-full size-9 bg-primary"
                    >
                      <Send className="size-4" />
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          </div>
        </div>
      </div>
    )
  }

  // 5. DETAILED EVALUATION REPORT VIEW
  if (step === "report" && reportSession) {
    const qCount = reportSession.answers?.length || 0
    const recommendations = reportSession.questions?.find((q: any) => q.index === -1)?.recommendations
    const missedTopics = reportSession.questions?.find((q: any) => q.index === -1)?.frequently_missed_topics || []

    const breakdown = reportSession.score_breakdown || {}
    const radarData = [
      { metric: "Technical", score: breakdown.technical_knowledge ?? 70 },
      { metric: "HR/Comm", score: breakdown.communication ?? 70 },
      { metric: "Problem Solving", score: breakdown.problem_solving ?? 70 },
      { metric: "Confidence", score: breakdown.confidence ?? 70 },
      { metric: "Role Fit", score: breakdown.role_fit ?? 70 },
      { metric: "JD Match", score: breakdown.jd_match ?? 70 },
    ]

    return (
      <div className="space-y-6 max-w-5xl mx-auto">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => setStep("lobby")}>
            <ArrowLeft className="size-4 mr-1" />
            Lobby
          </Button>
          <PageHeader
            title="Interview Competency Scorecard"
            description={`Evaluation report for the role of ${reportSession.target_role}.`}
          />
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {/* Radar chart breakdown */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-bold flex items-center gap-1.5">
                <BarChart3 className="size-4.5 text-primary" />
                Competency Breakdown
              </CardTitle>
            </CardHeader>
            <CardContent className="h-64 flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData} outerRadius={70}>
                  <PolarGrid stroke="var(--border)" />
                  <PolarAngleAxis dataKey="metric" tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} />
                  <Radar dataKey="score" stroke="var(--primary)" fill="var(--primary)" fillOpacity={0.25} strokeWidth={2} />
                </RadarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Overall Scorecard Overview */}
          <Card className="flex flex-col justify-center items-center text-center p-6 bg-primary/5 border-primary/20">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Overall Competency Score</span>
            <span className="text-7xl font-extrabold text-foreground mt-4">{reportSession.overall_score}%</span>
            <Badge variant="outline" className="mt-4 text-xs capitalize">
              Expected Readiness: {recommendations?.expectedReadiness || "Junior"}
            </Badge>
          </Card>

          {/* Quick Metrics */}
          <Card className="p-6 flex flex-col justify-between space-y-4">
            <div>
              <span className="text-xs text-muted-foreground block font-semibold">Total Questions</span>
              <span className="text-2xl font-bold text-foreground mt-1">{qCount} questions answered</span>
            </div>
            <div>
              <span className="text-xs text-muted-foreground block font-semibold">Language Utilized</span>
              <span className="text-2xl font-bold text-primary mt-1">{language}</span>
            </div>
            <div className="border-t border-border pt-4 text-xs text-muted-foreground">
              Evaluated with Groq Llama 3.3 and synced to Supabase database.
            </div>
          </Card>
        </div>

        {/* Narrative Summary */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-bold">AI Narrative Evaluation</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">
            {reportSession.ai_summary}
          </CardContent>
        </Card>

        {/* Strengths & Weaknesses */}
        <div className="grid gap-6 md:grid-cols-2">
          <Card className="border-green-500/20 bg-green-500/5">
            <CardHeader>
              <CardTitle className="text-sm font-bold text-green-500 flex items-center gap-1.5">
                <CheckCircle2 className="size-4.5" />
                Key Observed Strengths
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="list-disc pl-4 text-sm text-muted-foreground space-y-2">
                {reportSession.strengths?.map((str, i) => (
                  <li key={i}>{str}</li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card className="border-destructive/20 bg-destructive/5">
            <CardHeader>
              <CardTitle className="text-sm font-bold text-destructive flex items-center gap-1.5">
                <AlertCircle className="size-4.5" />
                Key Improvement Areas
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="list-disc pl-4 text-sm text-muted-foreground space-y-2">
                {reportSession.improvements?.map((imp, i) => (
                  <li key={i}>{imp}</li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>

        {/* Frequently Missed Topics */}
        {missedTopics.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-bold">Frequently Missed Topics</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {missedTopics.map((topic: string) => (
                <Badge key={topic} variant="secondary">{topic}</Badge>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Learning Roadmap and AI Recommendations */}
        {recommendations && (
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Award className="size-4.5 text-primary" />
                AI Learning & Growth Recommendations
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2">
                {/* Certified Roadmap steps */}
                <div className="space-y-2">
                  <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                    <BookOpen className="size-4 text-primary" />
                    Personalized Roadmap Focus
                  </span>
                  <ul className="list-disc pl-4 text-xs text-muted-foreground space-y-1.5">
                    {recommendations.roadmap?.map((step: string, i: number) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ul>
                </div>

                {/* Certifications suggested */}
                <div className="space-y-2">
                  <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                    <Award className="size-4 text-primary" />
                    Suggested Certifications
                  </span>
                  <ul className="list-disc pl-4 text-xs text-muted-foreground space-y-1.5">
                    {recommendations.certifications?.map((cert: string, i: number) => (
                      <li key={i}>{cert}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 border-t border-border pt-4">
                {/* Recommended projects */}
                <div className="space-y-2">
                  <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                    <FolderKanban className="size-4 text-primary" />
                    Recommended Projects
                  </span>
                  <ul className="list-disc pl-4 text-xs text-muted-foreground space-y-1.5">
                    {recommendations.projects?.map((proj: string, i: number) => (
                      <li key={i}>{proj}</li>
                    ))}
                  </ul>
                </div>

                {/* Interview preparation tips */}
                <div className="space-y-2">
                  <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                    <CheckSquare className="size-4 text-primary" />
                    Preparation & Readiness Tips
                  </span>
                  <ul className="list-disc pl-4 text-xs text-muted-foreground space-y-1.5">
                    {recommendations.prepTips?.map((tip: string, i: number) => (
                      <li key={i}>{tip}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Transcript breakdown */}
        <div className="space-y-4">
          <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wider">Turn-by-turn Transcript</h3>
          <div className="flex flex-col gap-4">
            {reportSession.answers?.map((ans: any, i: number) => {
              const qText = reportSession.questions?.find((q: any) => q.index === i)?.question ?? ""
              return (
                <Card key={i}>
                  <CardContent className="pt-6 space-y-3">
                    <div className="flex gap-2">
                      <Badge variant="secondary" className="h-fit">Question {i + 1}</Badge>
                      <p className="text-sm font-semibold text-foreground">{qText}</p>
                    </div>
                    <div className="bg-muted/30 p-3 rounded-lg border border-border">
                      <span className="text-xs font-bold text-muted-foreground block uppercase">Candidate response</span>
                      <p className="text-sm text-foreground mt-1 whitespace-pre-line leading-relaxed">{ans.answer}</p>
                    </div>
                    <div className="flex flex-col sm:flex-row justify-between gap-3 text-xs bg-primary/5 p-3 rounded-lg border border-primary/20">
                      <div>
                        <span className="font-bold text-primary block">AI Evaluation Feedback</span>
                        <p className="text-muted-foreground mt-0.5 leading-relaxed">{ans.ai_feedback}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-bold text-primary block">Score</span>
                        <span className="text-lg font-bold text-foreground mt-0.5 block">{ans.score}/100</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </div>

        <div className="flex justify-center pt-4">
          <Button onClick={() => setStep("lobby")}>
            Back to Interview Lobby
          </Button>
        </div>
      </div>
    )
  }

  return null
}

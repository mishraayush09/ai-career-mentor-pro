// Shared realistic sample data for AI Career Mentor Pro

export const candidate = {
  name: "Aarav Sharma",
  title: "Senior Data Analyst",
  email: "aarav.sharma@gmail.com",
  phone: "+91 98765 43210",
  location: "Bengaluru, India",
  experienceLevel: "Senior (6+ years)",
  education: [
    {
      degree: "M.Sc. Data Science",
      school: "Indian Institute of Technology, Bombay",
      year: "2017 — 2019",
    },
    {
      degree: "B.Tech Computer Science",
      school: "Delhi Technological University",
      year: "2013 — 2017",
    },
  ],
  experience: [
    {
      role: "Senior Data Analyst",
      company: "Flipkart",
      period: "2021 — Present",
      summary:
        "Led a team of 4 analysts building demand forecasting models, improving inventory accuracy by 23%.",
    },
    {
      role: "Data Analyst",
      company: "Swiggy",
      period: "2019 — 2021",
      summary:
        "Built A/B testing pipelines and self-serve dashboards used by 200+ stakeholders.",
    },
  ],
  certifications: [
    "Google Data Analytics Professional",
    "AWS Certified Data Analytics — Specialty",
    "Tableau Desktop Specialist",
  ],
  projects: [
    "Customer churn prediction engine (XGBoost)",
    "Real-time sales analytics dashboard (Power BI)",
    "NLP-based review sentiment classifier",
  ],
  skills: [
    "Python",
    "SQL",
    "Tableau",
    "Power BI",
    "Machine Learning",
    "Statistics",
    "Excel",
    "AWS",
    "Data Visualization",
    "A/B Testing",
  ],
}

export const kpis = [
  { label: "ATS Score", value: "87", suffix: "/100", trend: "+6", positive: true },
  { label: "Resume Match", value: "82", suffix: "%", trend: "+9", positive: true },
  { label: "Hiring Probability", value: "74", suffix: "%", trend: "+4", positive: true },
  { label: "Skills Found", value: "32", suffix: "", trend: "+5", positive: true },
  { label: "Missing Skills", value: "7", suffix: "", trend: "-2", positive: true },
  { label: "Experience Level", value: "Senior", suffix: "", trend: "6+ yrs", positive: true },
]

export const matchedSkills = [
  "Python",
  "SQL",
  "Tableau",
  "Machine Learning",
  "Statistics",
  "Data Visualization",
  "A/B Testing",
  "Excel",
]

export const missingSkills = [
  "Apache Spark",
  "dbt",
  "Snowflake",
  "Airflow",
  "Looker",
]

export const recommendedSkills = [
  { name: "Apache Spark", priority: 92 },
  { name: "Snowflake", priority: 85 },
  { name: "dbt", priority: 78 },
  { name: "Airflow", priority: 71 },
  { name: "Looker", priority: 64 },
]

export const atsBreakdown = [
  { label: "Keyword Coverage", value: 84 },
  { label: "Formatting", value: 91 },
  { label: "Recruiter Readiness", value: 79 },
  { label: "Section Completeness", value: 88 },
  { label: "Quantified Impact", value: 72 },
]

export const skillsRadar = [
  { metric: "Technical", score: 88 },
  { metric: "Communication", score: 74 },
  { metric: "Confidence", score: 81 },
  { metric: "Problem Solving", score: 90 },
  { metric: "Leadership", score: 69 },
  { metric: "Domain", score: 85 },
]

export const skillDistribution = [
  { name: "Matched", value: 82, fill: "var(--color-chart-1)" },
  { name: "Missing", value: 18, fill: "var(--color-chart-3)" },
]

export const monthlyProgress = [
  { month: "Jan", ats: 62, match: 55 },
  { month: "Feb", ats: 68, match: 61 },
  { month: "Mar", ats: 71, match: 66 },
  { month: "Apr", ats: 76, match: 70 },
  { month: "May", ats: 83, match: 77 },
  { month: "Jun", ats: 87, match: 82 },
]

export const interviewRoles = [
  "Software Engineer",
  "Data Analyst",
  "AI Engineer",
  "MBA Finance",
  "HR",
  "Marketing",
  "Cloud Engineer",
  "Cyber Security",
  "UI UX Designer",
]

export const interviewTypes = ["Technical", "HR", "Behavioral", "Managerial"]

export const interviewQuestions = [
  "Walk me through a data project where your analysis directly changed a business decision.",
  "How do you handle missing or inconsistent data in a large dataset?",
  "Explain the difference between a left join and an inner join with an example.",
  "Describe a time you had to explain a complex insight to a non-technical stakeholder.",
  "How would you design an A/B test for a new checkout flow?",
  "What metrics would you track to measure customer retention?",
  "Tell me about a time you disagreed with a teammate on an approach.",
  "How do you prioritize multiple analytics requests with tight deadlines?",
  "Explain overfitting and how you would prevent it.",
  "Where do you see your analytics career in the next five years?",
]

export const interviewMetrics = [
  { label: "Technical Knowledge", value: 88 },
  { label: "Communication", value: 76 },
  { label: "Confidence", value: 82 },
  { label: "Problem Solving", value: 90 },
  { label: "Overall Score", value: 84 },
]

export const projectsByRole: Record<
  string,
  { name: string; description: string; stack: string[]; difficulty: string; recruiterValue: number }[]
> = {
  "Data Analyst": [
    {
      name: "Retail Sales Intelligence Dashboard",
      description:
        "End-to-end pipeline ingesting POS data into an interactive dashboard with forecasting.",
      stack: ["Python", "SQL", "Power BI"],
      difficulty: "Intermediate",
      recruiterValue: 92,
    },
    {
      name: "Customer Churn Prediction",
      description:
        "Classification model identifying at-risk customers with explainable feature importance.",
      stack: ["Python", "scikit-learn", "Streamlit"],
      difficulty: "Advanced",
      recruiterValue: 95,
    },
    {
      name: "Marketing Funnel A/B Analysis",
      description:
        "Statistical experiment framework measuring conversion lift across variants.",
      stack: ["Python", "SQL", "Statistics"],
      difficulty: "Intermediate",
      recruiterValue: 88,
    },
    {
      name: "Real-time KPI Monitoring",
      description:
        "Streaming dashboard surfacing live operational metrics with alerting.",
      stack: ["Kafka", "Snowflake", "Tableau"],
      difficulty: "Advanced",
      recruiterValue: 90,
    },
    {
      name: "Review Sentiment Classifier",
      description:
        "NLP pipeline categorizing product reviews and trending themes over time.",
      stack: ["Python", "NLP", "spaCy"],
      difficulty: "Intermediate",
      recruiterValue: 84,
    },
  ],
}

export const roadmap = [
  {
    stage: "Current Skills",
    items: ["Python", "SQL", "Tableau", "Statistics", "Machine Learning"],
  },
  {
    stage: "Missing Skills",
    items: ["Apache Spark", "Snowflake", "dbt", "Airflow"],
  },
  {
    stage: "Recommended Courses",
    items: ["Data Engineering on AWS", "Advanced SQL for Analytics", "dbt Fundamentals"],
  },
  {
    stage: "Projects",
    items: ["Build an end-to-end ELT pipeline", "Ship a real-time analytics dashboard"],
  },
  {
    stage: "Certifications",
    items: ["AWS Data Engineer Associate", "SnowPro Core"],
  },
  {
    stage: "Target Job",
    items: ["Lead Analytics Engineer", "Senior Data Scientist"],
  },
]

export const recruiterInsights = {
  decision: "Strong Hire" as "Strong Hire" | "Moderate Hire" | "Not Recommended",
  strengths: [
    "Strong quantified impact across multiple roles",
    "Excellent mix of analytics and ML skills",
    "Leadership experience managing a small team",
    "Relevant certifications aligned to the role",
  ],
  weaknesses: [
    "Limited modern data-stack tooling (dbt, Airflow)",
    "No formal cloud data-engineering certification yet",
  ],
  risks: [
    "May expect a senior-level compensation band",
    "Recent role tenure is under 1 year",
  ],
}

export const recruiterChecklist = [
  { label: "Clear, quantified achievements", passed: true },
  { label: "Relevant skills for target role", passed: true },
  { label: "Consistent formatting & structure", passed: true },
  { label: "Modern data-stack tooling", passed: false },
  { label: "Cloud data-engineering certification", passed: false },
  { label: "Strong professional summary", passed: true },
]

export const salaryByLevel = [
  { level: "Junior", salary: 8 },
  { level: "Mid", salary: 16 },
  { level: "Senior", salary: 28 },
  { level: "Lead", salary: 42 },
]

export const strengths = [
  { label: "Technical depth", value: 88 },
  { label: "Quantified impact", value: 82 },
  { label: "Leadership", value: 69 },
  { label: "Certifications", value: 76 },
  { label: "Communication", value: 74 },
]

export const jobSources = [
  { source: "LinkedIn", confidence: 71 },
  { source: "Naukri", confidence: 12 },
  { source: "Indeed", confidence: 8 },
  { source: "Company Career Page", confidence: 5 },
  { source: "AI Generated", confidence: 4 },
]

export const chatSuggestions = [
  "How can I improve my ATS score?",
  "Suggest projects for Data Analyst.",
  "Prepare me for Java interviews.",
  "Best certifications for Cloud Engineering.",
]

export const features = [
  { title: "Resume Parsing", desc: "Extract structured data from any PDF resume instantly.", icon: "FileText" },
  { title: "ATS Scanner", desc: "Score your resume the way applicant tracking systems do.", icon: "ScanLine" },
  { title: "Skill Gap Analysis", desc: "See exactly which skills you need for your target role.", icon: "Target" },
  { title: "Job Match Engine", desc: "Match your profile against any job description.", icon: "GitCompareArrows" },
  { title: "AI Mock Interview", desc: "Practice role-specific questions with instant feedback.", icon: "Mic" },
  { title: "Career Chatbot", desc: "Get 24/7 personalized career and salary guidance.", icon: "MessageSquare" },
  { title: "Recruiter Insights", desc: "Get evaluated like a real recruiter would assess you.", icon: "UserSearch" },
  { title: "Career Roadmap", desc: "A step-by-step path from where you are to your goal.", icon: "Map" },
  { title: "Resume Builder", desc: "Generate ATS-optimized resumes in minutes.", icon: "PenLine" },
  { title: "Cover Letter Generator", desc: "Tailored cover letters for every application.", icon: "Mail" },
]

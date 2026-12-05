import { NextResponse } from 'next/server';
import { generateAIResponse } from '@/lib/aiClient';
import { requireApiRole } from '@/lib/auth';

export const dynamic = 'force-dynamic';

interface GeneratedQuestion {
  type: 'Technical' | 'Behavioral';
  title: string;
  glow: 'purple' | 'cyan' | 'amber';
  text: string;
}

const KNOWN_RESUME_SKILLS = [
  'TypeScript',
  'JavaScript',
  'Python',
  'Java',
  'C++',
  'Go',
  'React',
  'Next.js',
  'Node.js',
  'Express',
  'Django',
  'Flask',
  'FastAPI',
  'PostgreSQL',
  'MySQL',
  'MongoDB',
  'SQL',
  'Supabase',
  'Docker',
  'Kubernetes',
  'AWS',
  'Tailwind',
  'HTML',
  'CSS',
  'Git',
  'Machine Learning',
  'PyTorch',
  'TensorFlow',
];

function buildResumeFallbackQuestions(resumeText: string): GeneratedQuestion[] {
  const lower = resumeText.toLowerCase();
  const matched = KNOWN_RESUME_SKILLS.filter((skill) =>
    lower.includes(skill.toLowerCase())
  );

  const primarySkill = matched[0] || 'your primary programming language';
  const secondarySkill =
    matched[1] || matched[0] || 'the core tools on your resume';
  const skillSummary =
    matched.length > 0 ? matched.slice(0, 3).join(', ') : 'your listed stack';

  return [
    {
      type: 'Technical',
      title: `${primarySkill} Project`,
      glow: 'purple',
      text: `I see ${skillSummary} on your resume. Walk me through a project you built with ${primarySkill} and how you structured it.`,
    },
    {
      type: 'Technical',
      title: `${secondarySkill} Implementation`,
      glow: 'purple',
      text: `When working with ${secondarySkill}, what was a concrete bug or challenge you ran into and how did you debug it?`,
    },
    {
      type: 'Behavioral',
      title: 'Team Collaboration',
      glow: 'cyan',
      text: 'Tell me about a time you collaborated with teammates or resolved a disagreement on how to build something.',
    },
    {
      type: 'Behavioral',
      title: 'Learning & Ownership',
      glow: 'cyan',
      text: 'Which skill or project on your resume taught you the most recently, and what would you improve if you built it again?',
    },
  ];
}

export async function POST(req: Request) {
  const auth = await requireApiRole(['candidate', 'recruiter']);
  if (!auth.ok) return auth.response;

  let resumeInput = '';
  try {
    const { resumeText } = await req.json();
    resumeInput = typeof resumeText === 'string' ? resumeText : '';

    if (!resumeInput.trim()) {
      return NextResponse.json(
        { error: 'Missing resume text' },
        { status: 400 }
      );
    }

    const systemPrompt = `You are an expert technical interviewer. Analyze the provided resume text and generate exactly 4 interview questions grounded strictly in the candidate's ACTUAL skills, projects, and experience level (if the resume is entry-level/basic, keep questions practical and matched to their listed projects rather than senior distributed-systems questions).

RULES:
1. Output EXACTLY 4 questions as a raw JSON array (no markdown fences, no wrapper object).
2. Questions 1-2 MUST be 'Technical'. They MUST explicitly reference specific technologies, projects, or coursework named in the resume.
3. Questions 3-4 MUST be 'Behavioral'. They must test teamwork, problem-solving, and ownership connected to their background.
4. Provide the questions strictly adhering to this JSON schema:
[
  {
    "type": "Technical" | "Behavioral",
    "title": "A short 2-4 word theme (e.g., 'Python Project')",
    "glow": "purple" | "cyan" | "amber",
    "text": "The actual question to ask directly referencing their resume."
  }
]
Use 'purple' for Technical and 'cyan' for Behavioral questions.
Ensure "text" speaks directly to the candidate (e.g., "I see you listed X on your resume—how did you use it in Y?").`;

    const result = await generateAIResponse<GeneratedQuestion[]>({
      systemPrompt,
      userPrompt: `Resume:\n${resumeInput}`,
      expectJson: true,
      jsonType: 'array',
      temperature: 0.5,
      maxTokens: 800,
    });

    if (!result.ok || !Array.isArray(result.data) || result.data.length === 0) {
      return NextResponse.json(buildResumeFallbackQuestions(resumeInput));
    }

    return NextResponse.json(result.data.slice(0, 4));
  } catch (error) {
    console.error('API /twin/generate-questions error:', error);
    return NextResponse.json(buildResumeFallbackQuestions(resumeInput));
  }
}

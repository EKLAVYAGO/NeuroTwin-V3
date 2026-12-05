import { NextRequest, NextResponse } from 'next/server';
import { generateAIResponse } from '@/lib/aiClient';
import { requireApiRole } from '@/lib/auth';
import type { AnalyticsResponse } from '@/types';

export const dynamic = 'force-dynamic';

const FALLBACK_ANALYTICS: AnalyticsResponse & { error?: string } = {
  metrics: {
    technical_depth: 0,
    system_design: 0,
    problem_solving: 0,
    code_quality_focus: 0,
    communication_clarity: 0,
    adaptability: 0,
    leadership_ownership: 0,
    cultural_alignment: 0,
  },
  personality_archetype: 'Unavailable (Offline / API Error)',
  detailed_summary:
    'Both Groq and Google Gemini engines could not be reached. Core candidate profile and transcripts remain available while AI analytics are temporarily degraded.',
  recommended_role: 'Pending AI Analysis',
  key_strength: 'Unable to evaluate while AI services are unreachable.',
  red_flag_warning: 'AI evaluation temporarily unavailable.',
};

function clampMetric(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n)));
}

export async function POST(req: NextRequest) {
  const auth = await requireApiRole(['recruiter']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const { candidateKnowledgeBase } = body;

    if (!candidateKnowledgeBase?.trim()) {
      return NextResponse.json(
        { error: 'candidateKnowledgeBase is required' },
        { status: 400 }
      );
    }

    const systemPrompt = `You are a highly critical, expert technical recruiter and industrial psychologist. Analyze the provided knowledge base (resume, code history, and spoken interview transcripts).

1. Evaluate the candidate HONESTLY. Do not default to "innovator" or generic praise.
2. Score metrics from 0 to 100 based strictly on evidence.
3. Look for technical depth, code quality, communication, and behavioral traits.
4. Return ONLY a STRICT JSON object matching this exact schema (no markdown fences):
{
  "metrics": {
    "technical_depth": (number 0-100),
    "system_design": (number 0-100),
    "problem_solving": (number 0-100),
    "code_quality_focus": (number 0-100),
    "communication_clarity": (number 0-100),
    "adaptability": (number 0-100),
    "leadership_ownership": (number 0-100),
    "cultural_alignment": (number 0-100)
  },
  "personality_archetype": "(Specific archetype e.g., 'The Pragmatic Builder', 'The Maverick', 'The Analytical Solver')",
  "detailed_summary": "(3-4 sentences detailing their exact technical strengths, behavioral tendencies, and overall vibe)",
  "recommended_role": "(E.g., 'Senior Backend Engineer', 'Junior Frontend Developer', 'Engineering Manager')",
  "key_strength": "(One short sentence highlighting their best attribute)",
  "red_flag_warning": "(One short sentence highlighting a potential weakness, gap in knowledge, or 'None detected')"
}`;

    const result = await generateAIResponse<AnalyticsResponse>({
      systemPrompt,
      userPrompt: candidateKnowledgeBase,
      expectJson: true,
      jsonType: 'object',
      temperature: 0.1,
      maxTokens: 800,
    });

    if (!result.ok || !result.data || !result.data.metrics) {
      return NextResponse.json({
        ...FALLBACK_ANALYTICS,
        error: result.error || 'AI analysis unavailable',
      });
    }

    const raw = result.data;
    const sanitized: AnalyticsResponse = {
      metrics: {
        technical_depth: clampMetric(raw.metrics.technical_depth),
        system_design: clampMetric(raw.metrics.system_design),
        problem_solving: clampMetric(raw.metrics.problem_solving),
        code_quality_focus: clampMetric(raw.metrics.code_quality_focus),
        communication_clarity: clampMetric(raw.metrics.communication_clarity),
        adaptability: clampMetric(raw.metrics.adaptability),
        leadership_ownership: clampMetric(raw.metrics.leadership_ownership),
        cultural_alignment: clampMetric(raw.metrics.cultural_alignment),
      },
      personality_archetype: raw.personality_archetype || 'Analytical Builder',
      detailed_summary: raw.detailed_summary || 'Summary unavailable.',
      recommended_role: raw.recommended_role || 'Software Engineer',
      key_strength: raw.key_strength || 'Demonstrated technical background.',
      red_flag_warning: raw.red_flag_warning || 'None detected',
    };

    return NextResponse.json(sanitized);
  } catch (error: unknown) {
    const err = error as Error;
    console.error('[twin/analyze] Error:', err.message);
    return NextResponse.json({
      ...FALLBACK_ANALYTICS,
      error: err.message,
    });
  }
}

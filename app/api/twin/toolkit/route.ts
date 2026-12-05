import { NextResponse } from 'next/server';
import { generateAIResponse } from '@/lib/aiClient';
import { requireApiRole } from '@/lib/auth';

export const dynamic = 'force-dynamic';

type ToolkitAction = 'synergy' | 'handoff' | 'email';

function getToolkitFallback(action: ToolkitAction) {
  if (action === 'synergy') {
    return {
      synergy_score: 0,
      one_sentence_forecast:
        'Culture fit forecast is temporarily unavailable while AI engines are offline.',
      degraded: true,
    };
  }
  if (action === 'handoff') {
    return {
      questions: [
        {
          theme: 'System Trade-offs',
          question:
            'AI handoff generation is temporarily offline. Ask the candidate to walk through a past architectural failure and its root cause.',
        },
      ],
      degraded: true,
    };
  }
  return {
    subject: 'Next Steps — Technical Interview Follow-Up',
    body: 'Thank you for completing your NeuroTwin onboarding.\n\nOur AI drafting service is temporarily unavailable, so please customize this follow-up before sending.',
    degraded: true,
  };
}

export async function POST(req: Request) {
  const auth = await requireApiRole(['recruiter']);
  if (!auth.ok) return auth.response;

  let requestedAction: ToolkitAction = 'synergy';

  try {
    const { action, candidateBase, analyticsContext, culture } =
      await req.json();

    if (!action || !candidateBase) {
      return NextResponse.json(
        { error: 'Missing payload for toolkit' },
        { status: 400 }
      );
    }

    if (action !== 'synergy' && action !== 'handoff' && action !== 'email') {
      return NextResponse.json(
        { error: 'Invalid toolkit action' },
        { status: 400 }
      );
    }
    requestedAction = action;

    let systemPrompt = '';

    if (action === 'synergy') {
      systemPrompt = `You are a corporate synergy evaluator. The recruiter wants to place this candidate in a '${culture}' company culture.
Given the candidate's history and metrics: ${JSON.stringify(analyticsContext)}, return ONLY a strict JSON object:
{
  "synergy_score": (0-100),
  "one_sentence_forecast": "Short prediction of their fit."
}`;
    } else if (action === 'handoff') {
      systemPrompt = `You are an expert technical interviewer handing off a candidate to the final human hiring manager.
Analyze the candidate's metrics to find their weakest areas: ${JSON.stringify(analyticsContext)}.
Output EXACTLY 3 highly difficult, probing questions the manager should ask them to stress-test their weaknesses.
Return ONLY strict JSON:
{
  "questions": [
    { "theme": "string", "question": "string" },
    { "theme": "string", "question": "string" },
    { "theme": "string", "question": "string" }
  ]
}`;
    } else {
      systemPrompt = `You are the recruiter 'NeuroTwin AI'. Draft a personalized 'Next Steps' email to the candidate.
Reference exactly 1-2 specific impressive technical things they mentioned in their knowledge base: ${candidateBase.substring(0, 1000)}...
Make it warm, professional, and max 3 paragraphs.
Return ONLY strict JSON:
{
  "subject": "string",
  "body": "string (use \\n for line breaks)"
}`;
    }

    const result = await generateAIResponse<Record<string, unknown>>({
      systemPrompt,
      userPrompt: 'Execute.',
      expectJson: true,
      jsonType: 'object',
      temperature: 0.7,
      maxTokens: 800,
    });

    if (!result.ok || !result.data) {
      return NextResponse.json(getToolkitFallback(action));
    }

    return NextResponse.json(result.data);
  } catch (error) {
    console.error('API /twin/toolkit error:', error);
    return NextResponse.json(getToolkitFallback(requestedAction));
  }
}

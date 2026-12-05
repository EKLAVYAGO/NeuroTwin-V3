import { NextRequest, NextResponse } from 'next/server';
import { buildSystemPrompt } from '@/lib/gemini';
import { generateAIResponse } from '@/lib/aiClient';
import { requireApiRole } from '@/lib/auth';
import type { TwinChatRequest, TwinChatResponse } from '@/types';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const auth = await requireApiRole(['recruiter']);
  if (!auth.ok) return auth.response;

  try {
    const body: TwinChatRequest = await req.json();
    const { question, candidateKnowledgeBase, conversationHistory } = body;

    if (!question?.trim()) {
      return NextResponse.json(
        { error: 'Question is required' },
        { status: 400 }
      );
    }
    if (!candidateKnowledgeBase?.trim()) {
      return NextResponse.json(
        { error: 'candidateKnowledgeBase is required' },
        { status: 400 }
      );
    }

    const systemPrompt = buildSystemPrompt(candidateKnowledgeBase);

    const result = await generateAIResponse<TwinChatResponse>({
      systemPrompt,
      userPrompt: question,
      conversationHistory: (conversationHistory || []).slice(-8),
      expectJson: true,
      jsonType: 'object',
      temperature: 0.2,
      maxTokens: 2048,
    });

    if (!result.ok || !result.data) {
      return NextResponse.json({
        answer:
          'I am temporarily unable to reach the AI reasoning engines. Please try again in a moment.',
        evidence_quote: '',
        source_type: 'Unknown',
        error: result.error || 'All AI providers failed',
      });
    }

    const parsed = result.data;
    const sanitized: TwinChatResponse = {
      answer:
        parsed.answer || 'I do not have enough verified data to answer that.',
      evidence_quote: parsed.evidence_quote || '',
      source_type: (['Resume', 'Live Interview', 'Unknown'] as const).includes(
        parsed.source_type as 'Resume' | 'Live Interview' | 'Unknown'
      )
        ? parsed.source_type
        : 'Unknown',
    };

    return NextResponse.json(sanitized);
  } catch (error: unknown) {
    const err = error as Error;
    console.error('[twin/chat] Error:', err.message);
    return NextResponse.json({
      answer: 'A system error occurred. Please try again.',
      evidence_quote: '',
      source_type: 'Unknown',
      error: err.message,
    });
  }
}

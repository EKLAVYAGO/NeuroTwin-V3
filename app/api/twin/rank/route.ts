import { NextResponse } from 'next/server';
import { generateAIResponse } from '@/lib/aiClient';
import { requireApiRole } from '@/lib/auth';

export const dynamic = 'force-dynamic';

interface RankItem {
  id: string;
  score: number;
}

export async function POST(req: Request) {
  const auth = await requireApiRole(['recruiter']);
  if (!auth.ok) return auth.response;

  try {
    const { jd, candidates } = await req.json();

    if (!jd || !candidates || !Array.isArray(candidates)) {
      return NextResponse.json(
        { error: 'Missing jd or candidates payload' },
        { status: 400 }
      );
    }

    const payloadText = candidates
      .map(
        (c: { id: string; candidateKnowledgeBase: string }) =>
          `--- CANDIDATE ID: ${c.id} ---\n${c.candidateKnowledgeBase}\n`
      )
      .join('\n');

    const systemPrompt = `You are an elite automated recruiter. You are given a Job Description and a list of Candidate Knowledge Bases.

RULES:
1. Evaluate each candidate against the Job Description.
2. Assign a match score from 0 to 100 based strictly on technical mapping and stated experience.
3. Output ONLY a raw JSON array of objects with schema (no markdown fences, no wrapper object): [{ "id": "CANDIDATE_ID", "score": NUMBER }]

JOB DESCRIPTION:
${jd}`;

    const result = await generateAIResponse<RankItem[]>({
      systemPrompt,
      userPrompt: payloadText,
      expectJson: true,
      jsonType: 'array',
      temperature: 0.2,
      maxTokens: 1024,
    });

    if (!result.ok || !Array.isArray(result.data)) {
      return NextResponse.json([], {
        headers: { 'X-AI-Degraded': 'true' },
      });
    }

    return NextResponse.json(result.data);
  } catch (error) {
    console.error('API /twin/rank error:', error);
    return NextResponse.json([], {
      headers: { 'X-AI-Degraded': 'true' },
    });
  }
}

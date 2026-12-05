import { NextResponse } from 'next/server';
import * as cheerio from 'cheerio';
import { generateAIResponse } from '@/lib/aiClient';
import { requireApiRole } from '@/lib/auth';

export const dynamic = 'force-dynamic';

interface GhostTwinData {
  candidateName: string;
  resumeText: string;
  githubData: string;
}

export async function POST(req: Request) {
  const auth = await requireApiRole(['recruiter']);
  if (!auth.ok) return auth.response;

  try {
    const { url } = await req.json();

    if (!url) {
      return NextResponse.json({ error: 'URL is required' }, { status: 400 });
    }

    const response = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; NeuroBot/1.0)' },
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      return NextResponse.json(
        {
          error: `Failed to fetch URL: ${response.statusText}`,
          degraded: true,
        },
        { status: 200 }
      );
    }

    const html = await response.text();
    const $ = cheerio.load(html);

    $('script, style, noscript, nav, footer, iframe, img, svg').remove();
    let bodyText = $('body').text().replace(/\s+/g, ' ').trim();

    if (bodyText.length > 15000) {
      bodyText = bodyText.substring(0, 15000);
    }

    const systemPrompt = `You are an elite data extraction AI. You are given scraped text from a candidate's portfolio/website.

RULES:
1. Extract their likely professional Name (if not found, generate a cool placeholder like "Ghost Hacker").
2. Summarize their experience, projects, and skills into a structured resume format.
3. Output ONLY a JSON object with this schema (no markdown fences):
   { "candidateName": "First Last", "resumeText": "Extracted Resume summary...", "githubData": "Extracted projects or github references..." }`;

    const result = await generateAIResponse<GhostTwinData>({
      systemPrompt,
      userPrompt: `EXTRACTED TEXT:\n${bodyText}`,
      expectJson: true,
      jsonType: 'object',
      temperature: 0.3,
      maxTokens: 1024,
    });

    if (!result.ok || !result.data?.candidateName) {
      return NextResponse.json({
        error:
          result.error ||
          'AI engines are temporarily unavailable to parse this profile.',
        degraded: true,
      });
    }

    return NextResponse.json(result.data);
  } catch (error) {
    console.error('API /twin/ghost error:', error);
    return NextResponse.json({
      error: 'Ghost generation failed due to network or AI timeout.',
      degraded: true,
    });
  }
}

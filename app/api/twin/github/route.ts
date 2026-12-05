import { NextResponse } from 'next/server';
import { requireApiRole } from '@/lib/auth';

export async function POST(req: Request) {
  const auth = await requireApiRole(['candidate', 'recruiter']);
  if (!auth.ok) return auth.response;

  try {
    const { username } = await req.json();

    if (!username) {
      return NextResponse.json({ error: 'Missing username' }, { status: 400 });
    }

    const match = String(username)
      .trim()
      .replace(/^@/, '')
      .match(/(?:https?:\/\/)?(?:www\.)?github\.com\/([^/?#\s]+)/i);
    const cleanHandle = match?.[1]
      ? match[1].trim()
      : String(username)
          .trim()
          .replace(/^@/, '')
          .split(/[/?#\s]/)[0];

    const url = `https://api.github.com/users/${encodeURIComponent(cleanHandle)}/repos?sort=updated&per_page=3`;
    const token = process.env.GITHUB_TOKEN?.trim();
    const baseHeaders: Record<string, string> = {
      Accept: 'application/vnd.github.v3+json',
      'User-Agent': 'NeuroTwin-App',
    };

    let response = await fetch(url, {
      headers: token
        ? { ...baseHeaders, Authorization: `Bearer ${token}` }
        : baseHeaders,
    });

    // If configured token is expired/invalid (401/403), retry unauthenticated
    if ((response.status === 401 || response.status === 403) && token) {
      response = await fetch(url, { headers: baseHeaders });
    }

    if (!response.ok) {
      return NextResponse.json(
        { error: 'GitHub fetch failed' },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('API /twin/github error:', error);
    return NextResponse.json({ error: 'GitHub fetch failed' }, { status: 500 });
  }
}

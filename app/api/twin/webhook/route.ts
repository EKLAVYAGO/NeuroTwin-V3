import { NextResponse } from 'next/server';
import { requireApiRole } from '@/lib/auth';

export async function POST(req: Request) {
  const auth = await requireApiRole(['recruiter']);
  if (!auth.ok) return auth.response;

  try {
    const { payload } = await req.json();

    if (!payload || !payload.name) {
      return NextResponse.json(
        { error: 'Missing required payload data' },
        { status: 400 }
      );
    }

    const webhookUrl = process.env.WEBHOOK_URL;
    if (!webhookUrl) {
      console.warn('WEBHOOK_URL is not set in environment variables');
      // For demo purposes, if no webhook is set, just return success
      return NextResponse.json({ success: true, mocked: true });
    }

    // Standard Slack/Discord compatible JSON payload structure
    const message = {
      content: `🔥 **New Candidate Alert: ${payload.name}**\n\n🎯 **Match Score:** ${payload.score}%\n💪 **Key Strength:** ${payload.strength}\n\n🔗 **Magic Link:** ${payload.url}`,
    };

    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(message),
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: 'Webhook provider rejected request' },
        { status: response.status }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('API /webhook error:', error);
    return NextResponse.json(
      { error: 'Webhook dispatch failed' },
      { status: 500 }
    );
  }
}

/**
 * Voice Notification Endpoint
 * POST /api/notify/voice — triggers macOS TTS
 */

import { NextRequest, NextResponse } from 'next/server';
import { exec } from 'node:child_process';
import { promisify } from 'node:util';

const execAsync = promisify(exec);

export const runtime = 'nodejs';

interface VoiceRequest {
  message: string;
}

export async function POST(req: NextRequest) {
  try {
    const body: VoiceRequest = await req.json();
    const { message } = body;

    if (!message || typeof message !== 'string') {
      return NextResponse.json(
        { success: false, error: '缺少 message 参数' },
        { status: 400 },
      );
    }

    // Sanitize message for shell — remove dangerous characters
    const sanitized = message.replace(/["`$\\]/g, '').slice(0, 500);

    // macOS TTS
    await execAsync(`say "${sanitized}"`);

    return NextResponse.json({ success: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { success: false, error: msg },
      { status: 500 },
    );
  }
}

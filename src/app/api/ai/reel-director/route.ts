import { NextResponse } from 'next/server';
import { callGeminiJson } from '@/lib/transcription';

export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      frames = [],
      duration = 40,
      transcript = '',
      dayLabel = '',
      hookTitle = '',
      locationLabel = '',
      instructionPrompt = '',
    } = body;

    const prompt = `You are an expert Islamic & inspirational short-form reel director.
First, view ALL the video frames carefully from start to finish (covering ~${Number(duration).toFixed(1)}s of footage).
Then read the spoken transcript and the user's dynamic instructions below.

User Inputs:
- Day Label (if given, keep or format cleanly like "DAY 14" or "DAY 23"): "${dayLabel}"
- Hook Title (if given, keep or refine cleanly like "RIJAL UL FAJR"): "${hookTitle}"
- Masjid / Location Name (if given, keep or format cleanly in uppercase like "HOUSING BOARD, MAPUSA GOA"): "${locationLabel}"
- Dynamic User Instructions: "${instructionPrompt}"
- Spoken Transcript: "${transcript || '(no voiceover transcript yet)'}"

Tasks:
1. Summarize what happens visually across the complete video in 1-2 crisp sentences ("visualSummary").
2. Output clean, dynamic overlay fields:
   - "dayLabel": e.g. "DAY 14" (respect user's day number if given)
   - "hookTitle": short punchy uppercase title (2-4 words, e.g. "RIJAL UL FAJR")
   - "locationLabel": uppercase masjid/location badge text (if user gave one, use it cleanly; otherwise use a fitting subtitle)
   - "badgeSwitchTime": seconds when the opening hook badge switches to the location pill (usually right after the first greeting/hook sentence, ~6.0 to 9.5s)
3. Craft a powerful, memorable 2-part Outro Quote Card matching the video's theme, visuals, and transcript (in the same language/Hinglish style as the transcript or instructions):
   - "outroTopLines": [line1, line2] (setup lines in white, short ~3-5 words each)
   - "outroPunchLines": [line1, line2] (the impactful takeaway in gold serif, ~4-6 words each)
   - "outroFooter": short uppercase closing line (e.g. "INSHAALLAH KAL FAJR MEIN MULAQAT HOGI")
4. If the transcript is empty, also generate a natural timestamped Hinglish/English voiceover script ("suggestedVoiceoverScript") tailored to the video scenes and instructions; otherwise return "".

Return strict JSON:
{
  "visualSummary": "...",
  "dayLabel": "...",
  "hookTitle": "...",
  "locationLabel": "...",
  "badgeSwitchTime": 8.2,
  "outroTopLines": ["...", "..."],
  "outroPunchLines": ["...", "..."],
  "outroFooter": "...",
  "suggestedVoiceoverScript": ""
}`;

    const parts: Array<{ text?: string; inline_data?: { mime_type: string; data: string } }> = [{ text: prompt }];
    if (Array.isArray(frames)) {
      for (const f of frames.slice(0, 14)) {
        const b64 = typeof f === 'string' && f.includes(',') ? f.split(',')[1] : f;
        if (b64) {
          parts.push({ inline_data: { mime_type: 'image/jpeg', data: b64 } });
        }
      }
    }

    let rawJson = '';
    try {
      rawJson = await callGeminiJson(parts);
    } catch {
      const groqKey = process.env.GROQ_API_KEY;
      if (!groqKey) throw new Error('Gemini and Groq API keys unavailable.');
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${groqKey}`,
        },
        body: JSON.stringify({
          model: 'llama-3.3-70b-versatile',
          messages: [{ role: 'user', content: prompt }],
          response_format: { type: 'json_object' },
        }),
      });
      if (!res.ok) throw new Error(`Groq fallback failed (${res.status})`);
      const gData = await res.json();
      rawJson = gData?.choices?.[0]?.message?.content || '{}';
    }

    const parsed = JSON.parse(rawJson);

    return NextResponse.json({
      success: true,
      visualSummary: parsed.visualSummary || '',
      dayLabel: (dayLabel || parsed.dayLabel || 'DAY 14').toUpperCase(),
      hookTitle: (hookTitle || parsed.hookTitle || 'RIJAL UL FAJR').toUpperCase(),
      locationLabel: (locationLabel || parsed.locationLabel || 'HOUSING BOARD, MAPUSA GOA').toUpperCase(),
      badgeSwitchTime: Number(parsed.badgeSwitchTime || 8.2),
      outroTopLines: Array.isArray(parsed.outroTopLines) && parsed.outroTopLines.length >= 2
        ? [String(parsed.outroTopLines[0]), String(parsed.outroTopLines[1])]
        : ['Neend toh sab ki', 'poori ho jaati hai...'],
      outroPunchLines: Array.isArray(parsed.outroPunchLines) && parsed.outroPunchLines.length >= 2
        ? [String(parsed.outroPunchLines[0]), String(parsed.outroPunchLines[1])]
        : ['Lekin muqaddar unhi ka jagta hai', 'jo Fajr mein uth jaate hain.'],
      outroFooter: String(parsed.outroFooter || 'INSHAALLAH KAL FAJR MEIN MULAQAT HOGI').toUpperCase(),
      suggestedVoiceoverScript: String(parsed.suggestedVoiceoverScript || ''),
    });
  } catch (error: unknown) {
    const err = error as { message?: string };
    console.error('[ReelDirector] Error:', err);
    return NextResponse.json(
      { error: err?.message || 'Reel Director AI analysis failed.' },
      { status: 500 }
    );
  }
}

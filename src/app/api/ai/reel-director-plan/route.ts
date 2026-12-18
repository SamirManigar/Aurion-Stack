import { NextResponse } from 'next/server';
import { callGeminiJson } from '@/lib/transcription';

export const maxDuration = 90;

interface InputClipSummary {
  index: number;
  name: string;
  duration: number;
  frames: Array<{ time: number; dataUrl: string }>;
}

interface InputVoPart {
  index: number;
  name: string;
  duration: number;
  trimStart: number;
  trimEnd: number;
  transcript: string;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      clips = [],
      voParts = [],
      dayLabel = '',
      hookTitle = '',
      locationLabel = '',
      instructionPrompt = '',
      userFeedback = '',
      targetDuration,
    }: {
      clips: InputClipSummary[];
      voParts: InputVoPart[];
      dayLabel?: string;
      hookTitle?: string;
      locationLabel?: string;
      instructionPrompt?: string;
      userFeedback?: string;
      targetDuration?: number;
    } = body;

    if (!Array.isArray(clips) || clips.length === 0) {
      return NextResponse.json({ error: 'No video clips supplied.' }, { status: 400 });
    }

    const totalVoSeconds = voParts.length > 0
      ? voParts.reduce(
          (s, v) => s + Math.max(0.5, (v.trimEnd || v.duration) - (v.trimStart || 0)) + 0.35,
          0.35
        )
      : 0;
    const goalVideoDur = targetDuration || (totalVoSeconds > 0 ? totalVoSeconds : 18);

    const promptHeader = `You are an elite short-form Islamic & editorial reel video editor and director.
You must carefully inspect EVERY uploaded video clip (its timestamped frames below) AND EVERY voiceover clip transcript, then assemble an engaging, cinematic 9:16 reel like a pro human editor.

USER SETTINGS:
- Day Label: "${dayLabel || 'DAY 14'}"
- Hook Title: "${hookTitle || 'RIJAL UL FAJR'}"
- Masjid / Location: "${locationLabel || 'HOUSING BOARD, MAPUSA GOA'}"
- General Instructions: "${instructionPrompt || 'Create an emotional, inspiring Fajr reel with clean Hinglish captions and matching outro.'}"
${userFeedback ? `- SPECIFIC RE-ARRANGE FEEDBACK FROM USER (FOLLOW THIS CLOSELY): "${userFeedback}"` : ''}

VOICEOVER PARTS UPLOADED (${voParts.length} parts, raw total ~${totalVoSeconds.toFixed(1)}s):
${
  voParts.length > 0
    ? voParts
        .map(
          (v) =>
            `VO #${v.index} ("${v.name}", dur=${v.duration.toFixed(2)}s, suggestedTrim=${v.trimStart.toFixed(2)}..${v.trimEnd.toFixed(2)}s): "${v.transcript}"`
        )
        .join('\n')
    : '(No separate voiceover uploaded — using video original audio or script)'
}

YOUR TASKS:
1. INSPECT ALL VIDEO CLIPS: Describe what is visible in each clip ("clipDescriptions") and identify the BEST, cleanest, steadiest visual moment [bestStart, bestEnd] inside each clip (skip shaky camera pick-up/put-down at start/end, prefer steady movement, faces, wudu, masjid architecture, prayer rows).
2. ARRANGE VOICEOVER PARTS ("voPlan"):
   - Put the voiceover parts in the most natural storytelling order! (CRITICAL: If one VO starts with "Assalamu alaikum...", it MUST come FIRST even if it wasn't uploaded first!)
   - Set clean trimStart/trimEnd (within 0..duration) and natural pauseAfter (0.25s to 0.60s) for each VO part.
3. ARRANGE & TRIM VIDEO SEQUENCE ("videoSequence"):
   - Pick the BEST clips (you may drop weak/redundant clips, or use two distinct great parts of a strong long clip) and arrange them so visuals match the voiceover narrative arc:
     * Hook / Opening ("Assalamu alaikum..."): strong mosque exterior / welcoming shot (set hookZoom: true on the first clip).
     * Body: wudu, walking in, praying in saf, kids/elders arriving, matching what the speaker says!
     * Ending: peaceful dawn/stepping out/wide masjid shot matching the final voiceover line (the 6s Outro Quote Card will immediately follow!).
   - IMPORTANT TIMING MATH: Each clip transition uses a 0.20s fade crossfade, so aim for sum(trimEnd - trimStart) - (N-1)*0.20 to MATCH EXACTLY ${goalVideoDur.toFixed(1)}s (the exact combined voiceover duration! Each clip ideally 2.0s to 5.5s long so pacing feels dynamic).
4. DYNAMIC OVERLAYS & OUTRO QUOTE CARD:
   - Refine dayLabel, hookTitle, locationLabel, badgeSwitchTime (usually right after the opening greeting VO ends, ~2.5s–8.5s).
   - Craft outroTopLines (2 white setup lines) + outroPunchLines (2 gold/white impactful serif lines) + outroFooter matching the video & transcript.

Return STRICT JSON matching this schema:
{
  "directorNotes": "1-2 sentences explaining your editing choices",
  "clipDescriptions": [
    { "clipIndex": 0, "summary": "Mosque exterior at dawn", "bestStart": 0.2, "bestEnd": 3.5 }
  ],
  "voPlan": [
    { "voIndex": 0, "trimStart": 0.1, "trimEnd": 2.4, "pauseAfter": 0.35, "cleanedTranscript": "Assalamu alaikum bhaiyon," }
  ],
  "videoSequence": [
    { "clipIndex": 0, "trimStart": 0.2, "trimEnd": 3.0, "hookZoom": true, "reason": "Opening mosque shot for Salam hook" }
  ],
  "dayLabel": "DAY 1",
  "hookTitle": "FAJR KI SAF",
  "locationLabel": "HOUSING BOARD, MAPUSA GOA",
  "badgeSwitchTime": 7.5,
  "outroTopLines": ["...", "..."],
  "outroPunchLines": ["...", "..."],
  "outroFooter": "INSHAALLAH KAL FAJR MEIN MULAQAT HOGI"
}`;

    const parts: Array<{ text?: string; inline_data?: { mime_type: string; data: string } }> = [
      { text: promptHeader },
    ];

    for (const clip of clips) {
      parts.push({
        text: `\n--- VIDEO CLIP #${clip.index} ("${clip.name}", duration=${clip.duration.toFixed(2)}s) ---`,
      });
      for (const fr of (clip.frames || []).slice(0, 4)) {
        const b64 = fr.dataUrl.includes(',') ? fr.dataUrl.split(',')[1] : fr.dataUrl;
        if (b64) {
          parts.push({ text: `[Clip #${clip.index} @ ${fr.time.toFixed(1)}s]` });
          parts.push({ inline_data: { mime_type: 'image/jpeg', data: b64 } });
        }
      }
    }

    let rawJson = '';
    try {
      rawJson = await callGeminiJson(parts);
    } catch (gemErr) {
      console.warn('[DirectorPlan] Gemini multimodal failed, trying Groq text fallback:', gemErr);
      const groqKey = process.env.GROQ_API_KEY;
      if (!groqKey) throw gemErr;
      const textOnlyPrompt =
        promptHeader +
        '\n\nCLIPS:\n' +
        clips.map((c) => `Clip #${c.index} ("${c.name}", dur=${c.duration.toFixed(2)}s)`).join('\n');
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${groqKey}` },
        body: JSON.stringify({
          model: 'llama-3.3-70b-versatile',
          messages: [{ role: 'user', content: textOnlyPrompt }],
          response_format: { type: 'json_object' },
        }),
      });
      if (!res.ok) throw gemErr;
      const gData = await res.json();
      rawJson = gData?.choices?.[0]?.message?.content || '{}';
    }

    const parsed = JSON.parse(rawJson);

    // Sanitize bounds carefully so no clip trim exceeds actual clip duration
    const clipMap = new Map(clips.map((c) => [c.index, c]));
    const voMap = new Map(voParts.map((v) => [v.index, v]));

    const sanitizedVoPlan = Array.isArray(parsed.voPlan) && parsed.voPlan.length > 0
      ? parsed.voPlan
          .filter((v: { voIndex?: number }) => voMap.has(Number(v.voIndex)))
          .map((v: { voIndex: number; trimStart?: number; trimEnd?: number; pauseAfter?: number; cleanedTranscript?: string }) => {
            const orig = voMap.get(Number(v.voIndex))!;
            const ts = Math.max(0, Math.min(orig.duration - 0.3, Number(v.trimStart ?? orig.trimStart ?? 0)));
            const te = Math.max(ts + 0.3, Math.min(orig.duration, Number(v.trimEnd ?? orig.trimEnd ?? orig.duration)));
            return {
              voIndex: orig.index,
              trimStart: Number(ts.toFixed(2)),
              trimEnd: Number(te.toFixed(2)),
              pauseAfter: Math.max(0.1, Math.min(1.5, Number(v.pauseAfter ?? 0.35))),
              cleanedTranscript: String(v.cleanedTranscript || orig.transcript || '').trim(),
            };
          })
      : voParts.map((orig) => ({
          voIndex: orig.index,
          trimStart: orig.trimStart,
          trimEnd: orig.trimEnd,
          pauseAfter: 0.35,
          cleanedTranscript: orig.transcript,
        }));

    const sanitizedVideoSeq = Array.isArray(parsed.videoSequence) && parsed.videoSequence.length > 0
      ? parsed.videoSequence
          .filter((s: { clipIndex?: number }) => clipMap.has(Number(s.clipIndex)))
          .map((s: { clipIndex: number; trimStart?: number; trimEnd?: number; hookZoom?: boolean; reason?: string }, idx: number) => {
            const orig = clipMap.get(Number(s.clipIndex))!;
            const ts = Math.max(0, Math.min(orig.duration - 0.5, Number(s.trimStart ?? 0)));
            const te = Math.max(ts + 0.5, Math.min(orig.duration, Number(s.trimEnd ?? Math.min(orig.duration, ts + 4.0))));
            return {
              clipIndex: orig.index,
              trimStart: Number(ts.toFixed(2)),
              trimEnd: Number(te.toFixed(2)),
              hookZoom: idx === 0 ? Boolean(s.hookZoom ?? true) : false,
              reason: String(s.reason || 'Selected best moment'),
            };
          })
      : clips.map((c, idx) => ({
          clipIndex: c.index,
          trimStart: 0,
          trimEnd: Number(Math.min(c.duration, 4.0).toFixed(2)),
          hookZoom: idx === 0,
          reason: 'Clip segment',
        }));

    return NextResponse.json({
      success: true,
      directorNotes: String(parsed.directorNotes || ''),
      clipDescriptions: Array.isArray(parsed.clipDescriptions) ? parsed.clipDescriptions : [],
      voPlan: sanitizedVoPlan,
      videoSequence: sanitizedVideoSeq,
      dayLabel: String(dayLabel || parsed.dayLabel || 'DAY 14').toUpperCase(),
      hookTitle: String(hookTitle || parsed.hookTitle || 'RIJAL UL FAJR').toUpperCase(),
      locationLabel: String(locationLabel || parsed.locationLabel || 'HOUSING BOARD, MAPUSA GOA').toUpperCase(),
      badgeSwitchTime: Number(parsed.badgeSwitchTime || 7.5),
      outroTopLines: Array.isArray(parsed.outroTopLines) && parsed.outroTopLines.length >= 2
        ? [String(parsed.outroTopLines[0]), String(parsed.outroTopLines[1])]
        : ['Neend toh sab ki', 'poori ho jaati hai...'],
      outroPunchLines: Array.isArray(parsed.outroPunchLines) && parsed.outroPunchLines.length >= 2
        ? [String(parsed.outroPunchLines[0]), String(parsed.outroPunchLines[1])]
        : ['Lekin muqaddar unhi ka jagta hai', 'jo Fajr mein uth jaate hain.'],
      outroFooter: String(parsed.outroFooter || 'INSHAALLAH KAL FAJR MEIN MULAQAT HOGI').toUpperCase(),
    });
  } catch (error: unknown) {
    const err = error as { message?: string };
    console.error('[DirectorPlan] Error:', err);
    return NextResponse.json(
      { error: err?.message || 'AI Director failed to analyze clips.' },
      { status: 500 }
    );
  }
}

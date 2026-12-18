import { NextResponse } from 'next/server';
import { transcribeWithDeepgram } from '@/lib/deepgram';
import {
  extractCompactAudioMp3,
  transcribeWithGroqWhisper,
  transcribeWithDeepgramWords,
  transcribeWithGeminiMultimodal,
  refineCaptionsWithAI,
} from '@/lib/transcription';

export const maxDuration = 120;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      mediaData,
      mediaUrl,
      mimeType,
      provider = 'hybrid',
      language = 'auto',
      romanize = true,
      instruction = '',
      frames = [],
      duration,
    } = body;

    if (!mediaData && !mediaUrl) {
      return NextResponse.json(
        { error: 'No media data or mediaUrl provided', type: 'missing_data' },
        { status: 400 }
      );
    }

    // Legacy simple Deepgram path when caller passes raw mediaData without new options
    if (!body.provider && mediaData && !mediaUrl) {
      const result = await transcribeWithDeepgram(mediaData, mimeType);
      return NextResponse.json(result);
    }

    // Extract compact 16kHz mono MP3 buffer so any MP4/M4A/MPEG/WAV works reliably
    const mp3Buffer = await extractCompactAudioMp3({ mediaUrl, mediaData, mimeType });

    let captions = [] as Awaited<ReturnType<typeof transcribeWithGroqWhisper>>;
    let providerUsed = provider;

    if (provider === 'groq') {
      captions = await transcribeWithGroqWhisper(mp3Buffer, language);
      if (romanize) {
        captions = await refineCaptionsWithAI(captions, { instruction, frames, romanize, language });
      }
    } else if (provider === 'deepgram') {
      captions = await transcribeWithDeepgramWords(mp3Buffer, language);
      if (romanize) {
        captions = await refineCaptionsWithAI(captions, { instruction, frames, romanize, language });
      }
    } else if (provider === 'gemini') {
      captions = await transcribeWithGeminiMultimodal(mp3Buffer, { frames, instruction, romanize, duration });
    } else {
      // 'hybrid' (Recommended): Best word timestamps from Groq Whisper -> fallback Deepgram -> refined by Gemini 2.5 Flash using video + user instructions
      try {
        captions = await transcribeWithGroqWhisper(mp3Buffer, language);
        providerUsed = 'groq-whisper+gemini';
      } catch (groqErr) {
        console.warn('[Transcribe] Groq Whisper failed, trying Deepgram Nova-3:', groqErr);
        try {
          captions = await transcribeWithDeepgramWords(mp3Buffer, language);
          providerUsed = 'deepgram+gemini';
        } catch (dgErr) {
          console.warn('[Transcribe] Deepgram failed, falling back to Gemini Multimodal:', dgErr);
          captions = await transcribeWithGeminiMultimodal(mp3Buffer, { frames, instruction, romanize, duration });
          providerUsed = 'gemini-multimodal';
        }
      }

      if (captions.length > 0 && providerUsed !== 'gemini-multimodal') {
        captions = await refineCaptionsWithAI(captions, { instruction, frames, romanize, language });
      }
    }

    const fullTranscript = captions.map((c) => c.text).join(' ');

    return NextResponse.json({
      captions,
      fullTranscript,
      providerUsed,
    });
  } catch (error: unknown) {
    const err = error as { message?: string; status?: number };
    console.error('Transcription Error:', err);

    if (err?.message?.includes('DEEPGRAM_API_KEY') || err?.message?.includes('GROQ_API_KEY')) {
      return NextResponse.json(
        {
          error: err.message,
          type: 'configuration_error',
        },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        error: 'Failed to transcribe media. Please try another transcription engine or check API keys.',
        type: 'transcription_failed',
        details: err?.message || 'Unknown error',
      },
      { status: 500 }
    );
  }
}

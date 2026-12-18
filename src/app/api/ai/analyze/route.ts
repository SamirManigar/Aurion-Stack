import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { streamText } from 'ai';

export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const { prompt, frames, videoData, mimeType } = await req.json();

    // 1. Load all available Gemini API keys
    const keysString = process.env.GOOGLE_GENERATIVE_AI_API_KEYS || process.env.GOOGLE_GENERATIVE_AI_API_KEY || '';
    const apiKeys = keysString
      .split(',')
      .map(k => k.trim())
      .filter(k => k.length > 0);

    if (apiKeys.length === 0) {
      return new Response(
        JSON.stringify({
          error: 'Google AI API key not configured. Please add GOOGLE_GENERATIVE_AI_API_KEYS to your .env.local file.',
          hint: 'Get a free key at https://ai.google.dev/',
        }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // 2. Prepare content parts for multimodal analysis
    const contentParts: any[] = [];
    const textPrompt = prompt || 'Analyze this video and write a natural, engaging voiceover script with timestamps.';
    contentParts.push({ type: 'text', text: textPrompt });

    if (Array.isArray(frames) && frames.length > 0) {
      // Lightweight frame extraction (recommended path: ~200KB total)
      for (const frame of frames) {
        const frameDataUrl = frame.startsWith('data:') ? frame : `data:image/jpeg;base64,${frame}`;
        contentParts.push({
          type: 'image',
          image: frameDataUrl,
        });
      }
    } else if (videoData) {
      // Legacy raw data fallback
      const dataUrl = videoData.startsWith('data:')
        ? videoData
        : `data:${mimeType || 'video/mp4'};base64,${videoData}`;
      contentParts.push({
        type: 'image',
        image: dataUrl,
      });
    }

    console.log('📹 Video Analysis Request:', {
      promptLength: textPrompt.length,
      framesCount: Array.isArray(frames) ? frames.length : 0,
      hasVideoData: !!videoData,
      totalKeys: apiKeys.length,
      model: 'gemini-2.5-flash',
    });

    let lastError: any = null;

    // 3. Try each API key in order until one succeeds
    for (let i = 0; i < apiKeys.length; i++) {
      const apiKey = apiKeys[i];
      console.log(`🔑 Attempting Gemini analysis with key ${i + 1}/${apiKeys.length} (ending in ...${apiKey.slice(-4)})`);

      try {
        const google = createGoogleGenerativeAI({ apiKey });

        const result = streamText({
          model: google('gemini-2.5-flash'),
          messages: [
            {
              role: 'user',
              content: contentParts.length > 1 ? contentParts : textPrompt,
            },
          ],
        });

        // Read the first chunk to ensure key validity
        const reader = result.textStream.getReader();
        const { value: firstChunk, done: firstDone } = await reader.read();

        if (firstDone && !firstChunk) {
          reader.releaseLock();
          throw new Error('Stream returned no data');
        }

        console.log(`✅ Gemini key ${i + 1} succeeded!`);

        // Stream the validated response back to client
        const encoder = new TextEncoder();
        const webStream = new ReadableStream({
          async start(controller) {
            try {
              if (firstChunk) controller.enqueue(encoder.encode(firstChunk));

              while (true) {
                const { value, done } = await reader.read();
                if (done) break;
                if (value) controller.enqueue(encoder.encode(value));
              }

              controller.close();
            } catch (err: any) {
              console.error(`Stream error with key ${i + 1}:`, err);
              controller.error(err);
            } finally {
              reader.releaseLock();
            }
          },
        });

        return new Response(webStream, {
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Transfer-Encoding': 'chunked',
            'Cross-Origin-Resource-Policy': 'cross-origin',
            'Access-Control-Allow-Origin': '*',
          },
        });

      } catch (keyErr: any) {
        console.warn(`⚠️ Gemini key ${i + 1} failed: ${keyErr?.message || keyErr}. Trying next key...`);
        lastError = keyErr;
      }
    }

    // 4. Fallback to Groq if all Gemini keys failed and Groq API key exists
    const groqKey = process.env.GROQ_API_KEY;
    if (groqKey) {
      try {
        console.log('🔄 All Gemini keys exhausted. Attempting fallback with Groq...');
        const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${groqKey}`,
          },
          body: JSON.stringify({
            model: 'llama-3.3-70b-versatile',
            messages: [
              {
                role: 'system',
                content: 'You are a professional voiceover scriptwriter. Write a natural, engaging voiceover script with timestamps: (MM:SS - MM:SS) followed by narration text.',
              },
              { role: 'user', content: textPrompt },
            ],
            stream: true,
          }),
        });

        if (groqRes.ok && groqRes.body) {
          console.log('✅ Fallback with Groq succeeded!');
          return new Response(groqRes.body, {
            headers: {
              'Content-Type': 'text/plain; charset=utf-8',
              'Cross-Origin-Resource-Policy': 'cross-origin',
              'Access-Control-Allow-Origin': '*',
            },
          });
        }
      } catch (groqErr) {
        console.error('Groq fallback error:', groqErr);
      }
    }

    return new Response(
      JSON.stringify({
        error: 'Video analysis failed across all API keys.',
        details: lastError?.message || 'Rate limit or quota exceeded.',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('❌ Server Fatal Error:', error);
    return new Response(
      JSON.stringify({ error: 'Video analysis failed completely', details: error?.message }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
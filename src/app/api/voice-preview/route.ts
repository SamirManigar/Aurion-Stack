import { NextResponse } from 'next/server';

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const voiceId = searchParams.get('voiceId');

        if (!voiceId) {
            return NextResponse.json({ error: 'Voice ID required' }, { status: 400 });
        }

        // Generate a short preview using ElevenLabs API
        const keysString = process.env.ELEVENLABS_API_KEYS || process.env.ELEVENLABS_API_KEY || "";
        const apiKeys = keysString.split(',').map(k => k.trim()).filter(k => k.length > 0);

        if (apiKeys.length === 0) {
            return NextResponse.json({ error: 'No API keys configured' }, { status: 500 });
        }

        // Short sample text for preview
        const sampleText = "Hello! This is a preview of my voice. I hope you like how I sound!";

        // Try with first available key
        const apiKey = apiKeys[0];

        const response = await fetch(
            `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'xi-api-key': apiKey,
                },
                body: JSON.stringify({
                    text: sampleText,
                    model_id: "eleven_turbo_v2_5",
                    voice_settings: { stability: 0.5, similarity_boost: 0.75 }
                }),
            }
        );

        if (!response.ok) {
            console.error('ElevenLabs API error:', await response.text());
            return NextResponse.json({ error: 'Preview generation failed' }, { status: response.status });
        }

        const audioBuffer = await response.arrayBuffer();

        return new Response(audioBuffer, {
            headers: {
                'Content-Type': 'audio/mpeg',
                'Cache-Control': 'public, max-age=3600', // Cache for 1 hour
            },
        });

    } catch (error) {
        console.error('Voice preview error:', error);
        return NextResponse.json({ error: 'Failed to generate preview' }, { status: 500 });
    }
}

import { createOpenAI } from '@ai-sdk/openai';
import { streamText } from 'ai';

// Global map to track exhausted keys and their expiry time
const exhaustedKeys = new Map<string, number>();

// OpenRouter does not have a single fixed reset time like Gemini.
// We'll use a standard 1-hour cooldown for rate limits.
const RATE_LIMIT_COOLDOWN = 60 * 60 * 1000;

export const maxDuration = 60;

export async function POST(req: Request) {
    try {
        const { script, instruction, targetLength } = await req.json();

        // Load OpenRouter Keys
        const keysString = process.env.OPENROUTER_API_KEYS || process.env.OPENROUTER_API_KEY || "";
        const apiKeys = keysString.split(',').map(k => k.trim()).filter(k => k.length > 0);

        if (apiKeys.length === 0) {
            return new Response(JSON.stringify({ error: "OpenRouter API keys not configured." }), { status: 500 });
        }

        // Filter exhausted keys
        const now = Date.now();
        const activeKeys = apiKeys.filter(key => {
            const expiry = exhaustedKeys.get(key);
            if (expiry && now < expiry) return false;
            if (expiry) exhaustedKeys.delete(key);
            return true;
        });

        if (activeKeys.length === 0) {
            return new Response(JSON.stringify({ error: "All OpenRouter API keys exhausted" }), { status: 429 });
        }

        let systemPrompt = "You are an expert script editor. Rewrite the provided script according to the user's instructions. Maintain the original tone unless asked otherwise. Return ONLY the new script text, no markdown, no explanations.";

        if (targetLength) {
            systemPrompt += ` The target length is approximately ${targetLength} characters/alphabets. Adjust the content to meet this length while preserving the core message.`;
        }

        for (let i = 0; i < activeKeys.length; i++) {
            const apiKey = activeKeys[i];

            // Create OpenRouter provider instance
            const openrouter = createOpenAI({
                baseURL: 'https://openrouter.ai/api/v1',
                apiKey: apiKey,
                headers: {
                    'HTTP-Referer': 'http://localhost:3000', // Update with production URL
                    'X-Title': 'Aura Studio',
                }
            });

            try {
                const result = streamText({
                    model: openrouter('openai/gpt-oss-120b'),
                    messages: [
                        { role: 'system', content: systemPrompt },
                        { role: 'user', content: `Current Script:\n${script}\n\nInstructions: ${instruction}` }
                    ],
                });

                // Validate first chunk
                const reader = result.textStream.getReader();
                const { value: firstChunk, done: firstDone } = await reader.read();

                if (firstDone && !firstChunk) throw new Error('No data returned');

                const encoder = new TextEncoder();
                const webStream = new ReadableStream({
                    async start(controller) {
                        if (firstChunk) controller.enqueue(encoder.encode(firstChunk));
                        try {
                            while (true) {
                                const { value, done } = await reader.read();
                                if (done) break;
                                if (value) controller.enqueue(encoder.encode(value));
                            }
                        } finally {
                            reader.releaseLock();
                            controller.close();
                        }
                    }
                });

                return new Response(webStream, { headers: { 'Content-Type': 'text/plain' } });

            } catch (error: any) {
                // Error handling
                if (error?.status === 429 || error?.toString().includes('429') || error?.toString().includes('rate limit')) {
                    console.warn(`OpenRouter Key ${i + 1} rate-limited.`);
                    exhaustedKeys.set(apiKey, Date.now() + RATE_LIMIT_COOLDOWN);
                    continue;
                }
                console.error("Refine error:", error);
            }
        }

        return new Response(JSON.stringify({ error: "Failed to refine script" }), { status: 500 });
    } catch (error) {
        return new Response(JSON.stringify({ error: "Server error" }), { status: 500 });
    }
}

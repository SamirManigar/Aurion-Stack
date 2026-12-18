import { createClient } from '@deepgram/sdk';

/**
 * Initialize Deepgram client with API key from environment
 */
export function getDeepgramClient() {
    const apiKey = process.env.DEEPGRAM_API_KEY;

    if (!apiKey) {
        throw new Error('DEEPGRAM_API_KEY is not configured');
    }

    return createClient(apiKey);
}

/**
 * Transcribe video/audio file using Deepgram
 * Returns captions in format compatible with Aura Studio timeline
 */
export async function transcribeWithDeepgram(
    mediaData: string,
    mimeType: string = 'video/mp4'
) {
    const deepgram = getDeepgramClient();

    try {
        // Convert base64 to buffer
        const buffer = Buffer.from(mediaData, 'base64');

        // Call Deepgram prerecorded API with optimal settings
        const { result, error } = await deepgram.listen.prerecorded.transcribeFile(
            buffer,
            {
                model: 'nova-3', // Best accuracy model
                smart_format: true, // Auto formatting
                punctuate: true, // Add punctuation
                paragraphs: false, // We want individual words/phrases
                utterances: true, // Get time-segmented utterances
                diarize: false, // Speaker detection (disable for single speaker)
            }
        );

        if (error) {
            throw error;
        }

        if (!result?.results?.utterances || result.results.utterances.length === 0) {
            // Fallback to words if no utterances
            const words = result?.results?.channels?.[0]?.alternatives?.[0]?.words || [];

            if (words.length === 0) {
                return { captions: [] };
            }

            // Group words into short segments (5-7 words max)
            const captions = [];
            for (let i = 0; i < words.length; i += 6) {
                const segment = words.slice(i, i + 6);
                const text = segment.map(w => w.word).join(' ');
                const start = segment[0].start.toString();
                const end = segment[segment.length - 1].end.toString();

                captions.push({ start, end, text });
            }

            return { captions };
        }

        // Format utterances into captions
        const captions = result.results.utterances.map((utterance) => {
            // Split long utterances into shorter segments (max 7 words)
            const words = utterance.transcript.split(' ');
            const maxWordsPerSegment = 7;

            if (words.length <= maxWordsPerSegment) {
                return {
                    start: utterance.start.toString(),
                    end: utterance.end.toString(),
                    text: utterance.transcript,
                };
            }

            // If utterance is too long, split it
            const segments = [];
            const duration = utterance.end - utterance.start;
            const timePerWord = duration / words.length;

            for (let i = 0; i < words.length; i += maxWordsPerSegment) {
                const segmentWords = words.slice(i, i + maxWordsPerSegment);
                const segmentStart = utterance.start + (i * timePerWord);
                const segmentEnd = utterance.start + ((i + segmentWords.length) * timePerWord);

                segments.push({
                    start: segmentStart.toString(),
                    end: segmentEnd.toString(),
                    text: segmentWords.join(' '),
                });
            }

            return segments;
        }).flat();

        return { captions };

    } catch (error) {
        console.error('Deepgram transcription error:', error);
        throw error;
    }
}

/**
 * Get word-level timestamps from audio using Deepgram
 * This provides precise timing for each word for accurate caption alignment
 */
export interface WordTimestamp {
    word: string;
    start: number;
    end: number;
    confidence: number;
    punctuated_word?: string;
}

export async function getWordLevelTimestamps(
    mediaData: string,
    mimeType: string = 'audio/mpeg'
): Promise<WordTimestamp[]> {
    const deepgram = getDeepgramClient();

    try {
        const buffer = Buffer.from(mediaData, 'base64');

        const { result, error } = await deepgram.listen.prerecorded.transcribeFile(
            buffer,
            {
                model: 'nova-3',
                smart_format: true,
                punctuate: true,
                utterances: false,
                paragraphs: false,
                diarize: false,
            }
        );

        if (error) {
            throw error;
        }

        // Extract word-level timestamps
        const words = result?.results?.channels?.[0]?.alternatives?.[0]?.words || [];

        if (words.length === 0) {
            return [];
        }

        // Format words with timestamps
        return words.map((word: any) => ({
            word: word.word,
            start: word.start,
            end: word.end,
            confidence: word.confidence,
            punctuated_word: word.punctuated_word || word.word
        }));

    } catch (error) {
        console.error('Word-level timestamp extraction failed:', error);
        throw error;
    }
}


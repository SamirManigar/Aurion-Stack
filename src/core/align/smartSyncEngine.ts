// src/core/align/smartSyncEngine.ts - Core Smart Align Decision Engine
import { getWordLevelTimestamps, WordTimestamp } from '@/lib/deepgram';
import {
    stretchAudioToTarget,
    removeSilenceFromAudio,
    detectSilenceSegments,
    getAudioDuration,
    calculateOptimalStrategy,
    SilenceSegment
} from '../ffmpeg/audioProcessing';

export interface Caption {
    start: number;
    end: number;
    text: string;
}

export interface AlignmentResult {
    processedAudioUrl?: string;
    alignedCaptions: Caption[];
    strategy: string;
    confidence: number;
    stats: {
        originalAudioDuration: number;
        finalAudioDuration: number;
        videoDuration: number;
        silenceRemoved: number;
        tempoAdjustment: number;
    };
    recommendations: string[];
}

/**
 * MASTER SMART ALIGN FUNCTION
 * Analyzes and processes audio/video to perfect alignment
 */
export async function executeSmartAlignment(
    videoUrl: string,
    videoDuration: number,
    audioUrl: string,
    scriptText: string,
    onProgress: (message: string, percent: number) => void
): Promise<AlignmentResult> {

    try {
        onProgress('🔍 Analyzing audio duration...', 5);
        const audioDuration = await getAudioDuration(audioUrl);

        onProgress('🔇 Detecting silence segments...', 15);
        const silenceSegments = await detectSilenceSegments(audioUrl);

        onProgress('🧠 Calculating optimal strategy...', 25);
        const strategy = calculateOptimalStrategy(audioDuration, videoDuration, silenceSegments);

        console.log(`📊 Selected strategy: ${strategy.strategy}`, strategy.params);

        let processedAudioUrl: string | undefined;
        let finalDuration = audioDuration;
        let silenceRemoved = 0;
        let tempoAdjustment = 1.0;

        // Execute selected strategy
        if (strategy.strategy === 'none') {
            onProgress('✅ Audio already matches video duration', 100);
            processedAudioUrl = undefined;

        } else if (strategy.strategy === 'trim-silence') {
            onProgress('✂️ Removing silence from audio...', 35);
            const result = await removeSilenceFromAudio(
                audioUrl,
                -40,
                0.5,
                (p) => onProgress(`✂️ Removing silence... ${p}%`, 35 + (p * 0.3))
            );

            processedAudioUrl = result.url;
            finalDuration = result.duration;
            silenceRemoved = audioDuration - finalDuration;

            // If still not perfect after silence removal, stretch
            if (Math.abs(finalDuration - videoDuration) > videoDuration * 0.02) {
                onProgress('🎵 Fine-tuning with time-stretch...', 70);
                const stretchResult = await stretchAudioToTarget(
                    processedAudioUrl,
                    finalDuration,
                    videoDuration,
                    (p) => onProgress(`🎵 Time-stretching... ${p}%`, 70 + (p * 0.15))
                );

                processedAudioUrl = stretchResult.url;
                finalDuration = stretchResult.duration;
                tempoAdjustment = audioDuration / finalDuration;
            }

        } else if (strategy.strategy === 'stretch') {
            onProgress('🎵 Time-stretching audio...', 35);
            const result = await stretchAudioToTarget(
                audioUrl,
                audioDuration,
                videoDuration,
                (p) => onProgress(`🎵 Stretching audio... ${p}%`, 35 + (p * 0.5))
            );

            processedAudioUrl = result.url;
            finalDuration = result.duration;
            tempoAdjustment = audioDuration / finalDuration;

        } else if (strategy.strategy === 'hybrid') {
            // First remove silence
            onProgress('✂️ Step 1: Removing silence...', 30);
            const silenceResult = await removeSilenceFromAudio(
                audioUrl,
                -40,
                0.5,
                (p) => onProgress(`✂️ Removing silence... ${p}%`, 30 + (p * 0.25))
            );

            processedAudioUrl = silenceResult.url;
            let intermediateDuration = silenceResult.duration;
            silenceRemoved = audioDuration - intermediateDuration;

            // Then stretch to exact duration
            onProgress('🎵 Step 2: Time-stretching...', 60);
            const stretchResult = await stretchAudioToTarget(
                processedAudioUrl,
                intermediateDuration,
                videoDuration,
                (p) => onProgress(`🎵 Stretching... ${p}%`, 60 + (p * 0.25))
            );

            processedAudioUrl = stretchResult.url;
            finalDuration = stretchResult.duration;
            tempoAdjustment = audioDuration / finalDuration;
        }

        // Generate word-level aligned captions
        onProgress('📝 Generating aligned captions...', 90);
        const alignedCaptions = await generateAlignedCaptions(
            processedAudioUrl || audioUrl,
            scriptText
        );

        onProgress('✅ Alignment complete!', 100);

        // Calculate confidence based on strategy and results
        const confidence = calculateConfidence(
            strategy.strategy,
            Math.abs(finalDuration - videoDuration),
            videoDuration
        );

        // Generate recommendations
        const recommendations = generateRecommendations(
            strategy.strategy,
            audioDuration,
            videoDuration,
            finalDuration,
            silenceRemoved,
            tempoAdjustment
        );

        return {
            processedAudioUrl,
            alignedCaptions,
            strategy: strategy.strategy,
            confidence,
            stats: {
                originalAudioDuration: audioDuration,
                finalAudioDuration: finalDuration,
                videoDuration,
                silenceRemoved,
                tempoAdjustment
            },
            recommendations
        };

    } catch (error) {
        console.error('Smart Align failed:', error);
        throw new Error('Alignment processing failed. Please check your files and try again.');
    }
}

/**
 * Generate captions aligned to actual speech using Deepgram word timestamps
 */
async function generateAlignedCaptions(
    audioUrl: string,
    scriptText: string
): Promise<Caption[]> {

    try {
        // Fetch audio and convert to base64
        const response = await fetch(audioUrl);
        const blob = await response.blob();
        const base64 = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.readAsDataURL(blob);
            reader.onload = () => resolve((reader.result as string).split(',')[1]);
        });

        // Get word-level timestamps from Deepgram
        const wordTimestamps = await getWordLevelTimestamps(base64, 'audio/mpeg');

        if (wordTimestamps.length === 0) {
            // Fallback: create simple time-based captions from script
            return createFallbackCaptions(scriptText, await getAudioDuration(audioUrl));
        }

        // Group words into caption-sized chunks (5-7 words)
        const captions: Caption[] = [];
        const maxWordsPerCaption = 6;

        for (let i = 0; i < wordTimestamps.length; i += maxWordsPerCaption) {
            const chunk = wordTimestamps.slice(i, i + maxWordsPerCaption);

            if (chunk.length === 0) continue;

            const text = chunk.map(w => w.punctuated_word || w.word).join(' ');
            const start = chunk[0].start;
            const end = chunk[chunk.length - 1].end;

            // Ensure minimum display duration (1 second)
            const duration = end - start;
            const finalEnd = duration < 1.0 ? start + 1.0 : end;

            captions.push({
                start,
                end: finalEnd,
                text
            });
        }

        return captions;

    } catch (error) {
        console.error('Caption generation failed:', error);
        // Fallback to simple captions
        return createFallbackCaptions(scriptText, await getAudioDuration(audioUrl));
    }
}

/**
 * Create fallback captions when Deepgram fails
 */
function createFallbackCaptions(scriptText: string, audioDuration: number): Caption[] {
    const words = scriptText
        .replace(/[\(\[].*?[\)\]]/g, '')
        .split(/\s+/)
        .filter(w => w.length > 0);

    const captions: Caption[] = [];
    const wordsPerCaption = 6;
    const totalCaptions = Math.ceil(words.length / wordsPerCaption);
    const captionDuration = audioDuration / totalCaptions;

    for (let i = 0; i < words.length; i += wordsPerCaption) {
        const chunk = words.slice(i, i + wordsPerCaption);
        const captionIndex = Math.floor(i / wordsPerCaption);

        captions.push({
            start: captionIndex * captionDuration,
            end: (captionIndex + 1) * captionDuration,
            text: chunk.join(' ')
        });
    }

    return captions;
}

/**
 * Calculate confidence score for alignment result
 */
function calculateConfidence(
    strategy: string,
    finalMismatch: number,
    videoDuration: number
): number {
    const mismatchPercent = (finalMismatch / videoDuration) * 100;

    if (mismatchPercent < 1) return 0.98;
    if (mismatchPercent < 3) return 0.92;
    if (mismatchPercent < 5) return 0.85;

    // Deduct confidence based on strategy aggressiveness
    let baseConfidence = 0.75;

    if (strategy === 'hybrid') baseConfidence = 0.70;
    if (strategy === 'none') return 0.50; // No processing means something went wrong

    return Math.max(0.60, baseConfidence - (mismatchPercent * 0.01));
}

/**
 * Generate user-friendly recommendations
 */
function generateRecommendations(
    strategy: string,
    originalDuration: number,
    videoDuration: number,
    finalDuration: number,
    silenceRemoved: number,
    tempoAdjustment: number
): string[] {
    const recommendations: string[] = [];
    const mismatch = originalDuration - videoDuration;
    const finalMismatch = Math.abs(finalDuration - videoDuration);

    // Strategy-specific feedback
    if (strategy === 'stretch') {
        const change = ((tempoAdjustment - 1) * 100).toFixed(1);
        recommendations.push(
            `✅ Audio ${tempoAdjustment > 1 ? 'sped up' : 'slowed down'} by ${Math.abs(Number(change))}%`
        );

        if (Math.abs(Number(change)) < 10) {
            recommendations.push('✅ Change is subtle and maintains natural sound');
        } else if (Math.abs(Number(change)) < 20) {
            recommendations.push('⚠️ Noticeable tempo change - script regeneration recommended for best quality');
        } else {
            recommendations.push('🚨 Significant tempo change - strongly recommend adjusting script length');
        }
    }

    if (strategy === 'trim-silence') {
        recommendations.push(`✅ Removed ${silenceRemoved.toFixed(1)}s of silence`);
        recommendations.push('✅ Audio tightened while preserving all speech');
    }

    if (strategy === 'hybrid') {
        const change = ((tempoAdjustment - 1) * 100).toFixed(1);
        recommendations.push(`✅ Removed ${silenceRemoved.toFixed(1)}s silence + ${Math.abs(Number(change))}% tempo adjustment`);
        recommendations.push('✅ Multi-step approach for optimal quality');
    }

    // Quality assessment
    if (finalMismatch < videoDuration * 0.01) {
        recommendations.push('🎯 Perfect sync achieved (<1% deviation)');
    } else if (finalMismatch < videoDuration * 0.03) {
        recommendations.push('✅ Excellent sync (<3% deviation)');
    } else {
        recommendations.push(`⚠️ Good sync but ${(finalMismatch / videoDuration * 100).toFixed(1)}% mismatch remains`);
    }

    // Future improvements
    if (mismatch > videoDuration * 0.15) {
        recommendations.push('💡 TIP: For best results, adjust script to match video length before generating voice');
    }

    return recommendations;
}

// src/core/ffmpeg/audioProcessing.ts - Advanced Audio Processing
import { FFmpegClient } from './client';

export interface SilenceSegment {
    start: number;
    end: number;
    duration: number;
}

export interface ProcessingResult {
    url: string;
    duration: number;
    originalDuration: number;
    strategy: string;
}

/**
 * Stretch or compress audio to match target duration
 * Uses FFmpeg atempo filter with pitch preservation
 */
export async function stretchAudioToTarget(
    audioUrl: string,
    currentDuration: number,
    targetDuration: number,
    onProgress?: (percent: number) => void
): Promise<ProcessingResult> {
    const ffmpeg = await FFmpegClient.getInstance();

    const tempoFactor = currentDuration / targetDuration;

    // FFmpeg atempo filter supports 0.5-2.0 range
    // For larger changes, chain multiple filters
    const filters: string[] = [];
    let remainingTempo = tempoFactor;

    while (remainingTempo > 2.0) {
        filters.push('atempo=2.0');
        remainingTempo /= 2.0;
    }

    while (remainingTempo < 0.5) {
        filters.push('atempo=0.5');
        remainingTempo /= 0.5;
    }

    if (remainingTempo !== 1.0) {
        filters.push(`atempo=${remainingTempo.toFixed(3)}`);
    }

    const filterChain = filters.join(',');

    console.log(`🎵 Stretching audio: ${currentDuration}s → ${targetDuration}s (${filterChain})`);

    try {
        // Fetch audio file
        const response = await fetch(audioUrl);
        const audioBlob = await response.blob();
        const audioBuffer = await audioBlob.arrayBuffer();

        // Write input file
        await ffmpeg.writeFile('input.mp3', new Uint8Array(audioBuffer));

        // Process with progress callback
        const progressHandler = (progress: { ratio: number }) => {
            if (onProgress) {
                onProgress(Math.floor(progress.ratio * 100));
            }
        };

        (ffmpeg as any).on('progress', progressHandler);

        // Run FFmpeg command
        await ffmpeg.exec([
            '-i', 'input.mp3',
            '-af', filterChain,
            '-acodec', 'libmp3lame',
            '-b:a', '192k',
            'output.mp3'
        ]);

        (ffmpeg as any).off('progress', progressHandler);

        // Read output
        const data = await ffmpeg.readFile('output.mp3');
        const blob = new Blob([new Uint8Array(data as unknown as ArrayBuffer)], { type: 'audio/mpeg' });
        const url = URL.createObjectURL(blob);

        // Cleanup
        await ffmpeg.deleteFile('input.mp3');
        await ffmpeg.deleteFile('output.mp3');

        return {
            url,
            duration: targetDuration,
            originalDuration: currentDuration,
            strategy: filters.length > 1 ? 'multi-stage-stretch' : 'simple-stretch'
        };

    } catch (error) {
        console.error('Audio stretching failed:', error);
        throw new Error('Failed to process audio. Please try again.');
    }
}

/**
 * Remove silence from audio to reduce duration
 * Removes segments with volume below threshold
 */
export async function removeSilenceFromAudio(
    audioUrl: string,
    silenceThreshold: number = -40, // dB
    minSilenceDuration: number = 0.5, // seconds
    onProgress?: (percent: number) => void
): Promise<ProcessingResult> {
    const ffmpeg = await FFmpegClient.getInstance();

    console.log(`🔇 Removing silence: threshold=${silenceThreshold}dB, min=${minSilenceDuration}s`);

    try {
        const response = await fetch(audioUrl);
        const audioBlob = await response.blob();
        const audioBuffer = await audioBlob.arrayBuffer();

        await ffmpeg.writeFile('input.mp3', new Uint8Array(audioBuffer));

        const progressHandler = (progress: { ratio: number }) => {
            if (onProgress) {
                onProgress(Math.floor(progress.ratio * 100));
            }
        };

        (ffmpeg as any).on('progress', progressHandler);

        // FFmpeg silenceremove filter
        await ffmpeg.exec([
            '-i', 'input.mp3',
            '-af', `silenceremove=stop_periods=-1:stop_duration=${minSilenceDuration}:stop_threshold=${silenceThreshold}dB`,
            '-acodec', 'libmp3lame',
            '-b:a', '192k',
            'output.mp3'
        ]);

        (ffmpeg as any).off('progress', progressHandler);

        const data = await ffmpeg.readFile('output.mp3');
        const blob = new Blob([new Uint8Array(data as unknown as ArrayBuffer)], { type: 'audio/mpeg' });
        const url = URL.createObjectURL(blob);

        // Get duration of processed audio
        const audio = new Audio(url);
        const newDuration = await new Promise<number>((resolve, reject) => {
            audio.addEventListener('loadedmetadata', () => {
                resolve(audio.duration);
            });
            audio.addEventListener('error', reject);
            audio.load();
        });

        await ffmpeg.deleteFile('input.mp3');
        await ffmpeg.deleteFile('output.mp3');

        return {
            url,
            duration: newDuration,
            originalDuration: 0, // Will be set by caller
            strategy: 'silence-removal'
        };

    } catch (error) {
        console.error('Silence removal failed:', error);
        throw new Error('Failed to remove silence from audio.');
    }
}

/**
 * Detect silence segments in audio using Web Audio API
 */
export async function detectSilenceSegments(
    audioUrl: string,
    threshold: number = 0.01, // Linear (0-1) equivalent to ~-40dB
    minDuration: number = 0.3 // Minimum silence duration in seconds
): Promise<SilenceSegment[]> {

    console.log('🔍 Detecting silence segments...');

    try {
        // Fetch audio
        const response = await fetch(audioUrl);
        const arrayBuffer = await response.arrayBuffer();

        // Decode audio
        const audioContext = new AudioContext();
        const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);

        // Analyze first channel
        const channelData = audioBuffer.getChannelData(0);
        const sampleRate = audioBuffer.sampleRate;

        const segments: SilenceSegment[] = [];
        let silenceStart: number | null = null;

        // Scan audio samples
        for (let i = 0; i < channelData.length; i++) {
            const time = i / sampleRate;
            const isSilent = Math.abs(channelData[i]) < threshold;

            if (isSilent && silenceStart === null) {
                // Start of silence
                silenceStart = time;
            } else if (!isSilent && silenceStart !== null) {
                // End of silence
                const duration = time - silenceStart;

                if (duration >= minDuration) {
                    segments.push({
                        start: silenceStart,
                        end: time,
                        duration
                    });
                }

                silenceStart = null;
            }
        }

        // Handle trailing silence
        if (silenceStart !== null) {
            const finalTime = channelData.length / sampleRate;
            const duration = finalTime - silenceStart;

            if (duration >= minDuration) {
                segments.push({
                    start: silenceStart,
                    end: finalTime,
                    duration
                });
            }
        }

        console.log(`Found ${segments.length} silence segments (total: ${segments.reduce((sum, s) => sum + s.duration, 0).toFixed(2)}s)`);

        await audioContext.close();
        return segments;

    } catch (error) {
        console.error('Silence detection failed:', error);
        return [];
    }
}

/**
 * Get accurate audio duration using Web Audio API
 */
export async function getAudioDuration(audioUrl: string): Promise<number> {
    return new Promise((resolve, reject) => {
        const audio = new Audio(audioUrl);

        audio.addEventListener('loadedmetadata', () => {
            if (audio.duration && isFinite(audio.duration)) {
                resolve(audio.duration);
            } else {
                reject(new Error('Invalid audio duration'));
            }
        });

        audio.addEventListener('error', () => {
            reject(new Error('Failed to load audio'));
        });

        audio.load();
    });
}

/**
 * Calculate optimal processing strategy
 */
export function calculateOptimalStrategy(
    audioDuration: number,
    videoDuration: number,
    silenceSegments: SilenceSegment[]
): {
    strategy: 'stretch' | 'trim-silence' | 'hybrid' | 'none';
    params: any;
} {
    const mismatch = Math.abs(audioDuration - videoDuration);
    const mismatchPercent = (mismatch / videoDuration) * 100;
    const totalSilence = silenceSegments.reduce((sum, s) => sum + s.duration, 0);

    console.log(`📊 Analysis: mismatch=${mismatchPercent.toFixed(1)}%, silence=${totalSilence.toFixed(2)}s`);

    // Perfect match
    if (mismatchPercent < 2) {
        return { strategy: 'none', params: {} };
    }

    // Audio shorter than video - can't help much
    if (audioDuration < videoDuration) {
        return {
            strategy: 'none',
            params: { reason: 'audio-shorter', suggestion: 'Add pauses or extend script' }
        };
    }

    // Audio longer - choose best strategy
    const excessDuration = audioDuration - videoDuration;

    // Can remove silence to fix
    if (totalSilence >= excessDuration * 0.8) {
        return {
            strategy: 'trim-silence',
            params: { silenceToRemove: excessDuration }
        };
    }

    // Can stretch reasonably (<20%)
    if (mismatchPercent < 20) {
        return {
            strategy: 'stretch',
            params: { targetDuration: videoDuration }
        };
    }

    // Need hybrid approach
    return {
        strategy: 'hybrid',
        params: {
            silenceToRemove: totalSilence * 0.8,
            stretchAfterSilence: true,
            targetDuration: videoDuration
        }
    };
}

// src/core/align/intelligentAutoSync.ts - Smart Align Auto-Regeneration System
import type { WordTimestamp } from '@/lib/deepgram';

export interface AudioAnalysis {
    duration: number;
    averageWordsPerSecond: number;
    pacingVariation: number; // 0-1, higher = more variation
    silencePercentage: number;
    energyLevels: number[]; // Energy over time
    speechSegments: {
        start: number;
        end: number;
        wordsPerSecond: number;
    }[];
}

export interface ScriptOptimizationParams {
    currentCharCount: number;
    targetCharCount: number;
    adjustmentRatio: number; // <1 = reduce, >1 = expand
    targetDuration: number;
    estimatedWordsPerSecond: number;
}

export interface RegenerationResult {
    newScript: string;
    newAudioUrl: string;
    newCaptions: Array<{
        start: number;
        end: number;
        text: string;
    }>;
    stats: {
        originalDuration: number;
        newDuration: number;
        videoDuration: number;
        matchAccuracy: number; // 0-1
        iterations: number;
    };
}

/**
 * MASTER FUNCTION: Intelligent Auto-Sync
 * Analyzes, regenerates, and optimizes everything with one click
 */
export async function executeIntelligentAutoSync(
    videoUrl: string,
    videoDuration: number,
    currentAudioUrl: string,
    currentScript: string,
    voiceSettings: any,
    onProgress: (message: string, percent: number) => void
): Promise<RegenerationResult> {

    onProgress('🔍 Step 1/5: Analyzing current voiceover...', 5);

    // Step 1: Deep analysis of current audio
    const audioAnalysis = await analyzeAudioCharacteristics(currentAudioUrl);

    console.log('📊 Audio Analysis:', {
        duration: audioAnalysis.duration,
        wps: audioAnalysis.averageWordsPerSecond,
        variation: audioAnalysis.pacingVariation
    });

    onProgress('🧮 Step 2/5: Calculating optimal script parameters...', 20);

    // Step 2: Calculate target script parameters
    // Step 2: Calculate target script parameters using Voice Settings
    const optimization = calculateScriptOptimization(
        currentScript,
        videoDuration,
        audioAnalysis,
        voiceSettings
    );

    console.log('🎯 Optimization Params:', optimization);

    onProgress(`📝 Step 3/5: Regenerating script (${optimization.targetCharCount} chars)...`, 35);

    // Step 3: Regenerate script with Gemini
    const newScript = await regenerateOptimizedScript(
        currentScript,
        videoUrl,
        optimization,
        onProgress
    );

    onProgress('🎤 Step 4/5: Generating optimized voiceover...', 60);

    // Step 4: Generate new voiceover with ElevenLabs
    const newAudioUrl = await generateOptimizedVoiceover(
        newScript,
        voiceSettings,
        onProgress
    );

    // Verify duration match
    const newAudioDuration = await getAudioDuration(newAudioUrl);
    const durationMatch = Math.abs(newAudioDuration - videoDuration) / videoDuration;

    console.log(`⏱️ Duration Check: ${newAudioDuration}s vs ${videoDuration}s (${(durationMatch * 100).toFixed(1)}% diff)`);

    // If still mismatched significantly, try one more time with adjusted params
    if (durationMatch > 0.10 && durationMatch < 0.30) {
        onProgress('🔄 Fine-tuning (iteration 2)...', 75);

        const refinedOptimization = {
            ...optimization,
            targetCharCount: Math.floor(optimization.targetCharCount * (videoDuration / newAudioDuration))
        };

        const refinedScript = await regenerateOptimizedScript(
            newScript,
            videoUrl,
            refinedOptimization,
            onProgress
        );

        const refinedAudioUrl = await generateOptimizedVoiceover(
            refinedScript,
            voiceSettings,
            onProgress
        );

        // Use refined version if better
        const refinedDuration = await getAudioDuration(refinedAudioUrl);
        if (Math.abs(refinedDuration - videoDuration) < Math.abs(newAudioDuration - videoDuration)) {
            onProgress('✅ Refined version is better', 80);
            return finalizeSyncResult(refinedScript, refinedAudioUrl, audioAnalysis.duration, videoDuration, 2, onProgress);
        }
    }

    onProgress('📝 Step 5/5: Generating aligned captions...', 85);

    return finalizeSyncResult(newScript, newAudioUrl, audioAnalysis.duration, videoDuration, 1, onProgress);
}

/**
 * Analyze audio characteristics using Web Audio API and word timestamps
 */
async function analyzeAudioCharacteristics(audioUrl: string): Promise<AudioAnalysis> {
    try {
        // Fetch and decode audio
        const response = await fetch(audioUrl);
        const arrayBuffer = await response.arrayBuffer();
        const audioContext = new AudioContext();
        const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);

        const duration = audioBuffer.duration;
        const channelData = audioBuffer.getChannelData(0);
        const sampleRate = audioBuffer.sampleRate;

        // Analyze energy levels with smaller windows for better precision
        const windowSize = sampleRate * 0.05; // 50ms windows (was 100ms)
        const energyLevels: number[] = [];

        for (let i = 0; i < channelData.length; i += windowSize) {
            let energy = 0;
            const end = Math.min(i + windowSize, channelData.length);

            for (let j = i; j < end; j++) {
                energy += Math.abs(channelData[j]);
            }

            energyLevels.push(energy / (end - i));
        }

        // Calculate silence percentage with adaptive threshold
        const avgEnergy = energyLevels.reduce((a, b) => a + b, 0) / energyLevels.length;
        const silenceThreshold = Math.max(0.005, avgEnergy * 0.15); // Adaptive threshold
        const silentSamples = energyLevels.filter(e => e < silenceThreshold).length;
        const silencePercentage = silentSamples / energyLevels.length;

        // Detect speech segments
        const speechSegments: AudioAnalysis['speechSegments'] = [];
        let segmentStart: number | null = null;

        for (let i = 0; i < energyLevels.length; i++) {
            const time = (i * windowSize) / sampleRate;
            const isSpeech = energyLevels[i] > silenceThreshold;

            if (isSpeech && segmentStart === null) {
                segmentStart = time;
            } else if (!isSpeech && segmentStart !== null) {
                speechSegments.push({
                    start: segmentStart,
                    end: time,
                    wordsPerSecond: 0 // Will be calculated if we have word timestamps
                });
                segmentStart = null;
            }
        }

        // Estimate words per second (rough estimate: 150 words/min = 2.5 words/sec average)
        const speechDuration = duration * (1 - silencePercentage);
        const estimatedWordsPerSecond = 2.5; // Will be refined with actual transcription

        // Calculate pacing variation
        const energyMean = energyLevels.reduce((a, b) => a + b, 0) / energyLevels.length;
        const energyVariance = energyLevels.reduce((sum, e) => sum + Math.pow(e - energyMean, 2), 0) / energyLevels.length;
        const energyStdDev = Math.sqrt(energyVariance);
        const pacingVariation = Math.min(1, energyStdDev / energyMean);

        await audioContext.close();

        return {
            duration,
            averageWordsPerSecond: estimatedWordsPerSecond,
            pacingVariation,
            silencePercentage,
            energyLevels,
            speechSegments
        };

    } catch (error) {
        console.error('Audio analysis failed:', error);
        // Return fallback analysis
        return {
            duration: 0,
            averageWordsPerSecond: 2.5,
            pacingVariation: 0.3,
            silencePercentage: 0.15,
            energyLevels: [],
            speechSegments: []
        };
    }
}

/**
 * DEEP ANALYSIS: Calculate optimal script parameters using empirical measurements
 * This analyzes the ACTUAL speaking rate from the current audio/script pair
 */
function calculateScriptOptimization(
    currentScript: string,
    targetDuration: number,
    audioAnalysis: AudioAnalysis,
    voiceSettings: any
): ScriptOptimizationParams {

    // Step 1: Clean script and get actual character count
    const cleanScript = currentScript
        .replace(/[\(\[].*?[\)\]]/g, '') // Remove timestamps
        .replace(/[#\*]/g, '') // Remove markdown
        .replace(/\s+/g, ' ') // Normalize whitespace
        .trim();

    const currentCharCount = cleanScript.length;
    const currentWords = cleanScript.split(/\s+/).filter(w => w.length > 0).length;

    console.log(`\n🔬 DEEP ANALYSIS STARTING:`);
    console.log(`📄 Current Script: ${currentCharCount} chars, ${currentWords} words`);
    console.log(`🎵 Current Audio Duration: ${audioAnalysis.duration.toFixed(2)}s`);
    console.log(`🎯 Target Video Duration: ${targetDuration.toFixed(2)}s`);

    // Step 2: Calculate Rate based on Standard + Voice Settings (Ignore stale audio)
    // Standard speaking rate is ~15-16 chars/sec (approx 150 wpm)
    // We adjust this by the user's voice speed setting
    const BASE_CHARS_PER_SEC = 16;
    const speedMultiplier = voiceSettings?.speed || 1.0;

    // Use the standard rate instead of audio-derived rate since audio might be stale
    const actualCharsPerSecond = BASE_CHARS_PER_SEC * speedMultiplier;

    // Word rate approx: 16 chars / 5.2 chars/word = ~3.0 words/sec
    const actualWordsPerSecond = actualCharsPerSecond / 5.2;

    console.log(`📊 Target Speaking Rate (Standard adjusted by Speed ${speedMultiplier}x):`);
    console.log(`   - ${actualCharsPerSecond.toFixed(2)} characters/second`);
    console.log(`   - ${actualWordsPerSecond.toFixed(2)} words/second`);

    // Step 3: Calculate TARGET character count more directly
    // Problem: Previous approach used speech density which was too conservative
    // Solution: Use actual speaking rate × 90% of target duration (10% buffer for natural pauses)

    const bufferMultiplier = 0.90; // 10% buffer for natural breathing room
    const targetSpeechTime = targetDuration * bufferMultiplier;

    console.log(`🎤 Speech Analysis:`);
    console.log(`   - Silence in current audio: ${(audioAnalysis.silencePercentage * 100).toFixed(1)}%`);
    console.log(`   - Target duration: ${targetDuration.toFixed(2)}s`);
    console.log(`   - Target speech time (90%): ${targetSpeechTime.toFixed(2)}s`);

    // Step 4: Calculate target character count using ACTUAL measured rate
    // This is the most accurate approach - use the rate we measured from current audio
    let targetCharCount = Math.round(actualCharsPerSecond * targetSpeechTime);

    console.log(`🎯 Target Calculation:`);
    console.log(`   - Direct Calculation: ${actualCharsPerSecond.toFixed(2)} chars/sec × ${targetSpeechTime.toFixed(2)}s = ${targetCharCount} chars`);

    // Step 5: Apply intelligent adjustment based on pacing variation
    // If the voice has high variation, allow slightly more content for natural flow
    if (audioAnalysis.pacingVariation > 0.5) {
        const variationBonus = 1 + (audioAnalysis.pacingVariation - 0.5) * 0.1; // Up to 5% more
        targetCharCount = Math.round(targetCharCount * variationBonus);
        console.log(`   - Pacing Variation Bonus: +${((variationBonus - 1) * 100).toFixed(1)}%`);
    }

    // Step 6: Ensure reasonable bounds (prevent extreme changes)
    const minTarget = Math.floor(currentCharCount * 0.5); // No less than 50%
    const maxTarget = Math.ceil(currentCharCount * 2.0);  // No more than 200%

    if (targetCharCount < minTarget) {
        console.warn(`⚠️ Target too low (${targetCharCount}), using minimum: ${minTarget}`);
        targetCharCount = minTarget;
    } else if (targetCharCount > maxTarget) {
        console.warn(`⚠️ Target too high (${targetCharCount}), using maximum: ${maxTarget}`);
        targetCharCount = maxTarget;
    }

    // Calculate adjustment ratio
    const adjustmentRatio = targetCharCount / currentCharCount;

    console.log(`\n📈 FINAL OPTIMIZATION PARAMETERS:`);
    console.log(`   Current: ${currentCharCount} chars → Target: ${targetCharCount} chars`);
    console.log(`   Adjustment: ${(adjustmentRatio * 100).toFixed(1)}% (${adjustmentRatio < 1 ? 'CONDENSE' : 'EXPAND'})`);
    console.log(`   Expected Duration: ${(targetCharCount / actualCharsPerSecond).toFixed(2)}s\n`);

    return {
        currentCharCount,
        targetCharCount,
        adjustmentRatio,
        targetDuration,
        estimatedWordsPerSecond: actualWordsPerSecond
    };
}

/**
 * Regenerate script using Gemini with specific constraints
 */
async function regenerateOptimizedScript(
    currentScript: string,
    videoUrl: string,
    optimization: ScriptOptimizationParams,
    onProgress: (message: string, percent: number) => void
): Promise<string> {

    const action = optimization.adjustmentRatio < 1 ? 'shorten' : 'expand';

    // Simplified, focused prompt for better results
    const optimizationPrompt = `Rewrite this script to be exactly ${optimization.targetCharCount} characters (current: ${optimization.currentCharCount} characters).

ORIGINAL SCRIPT:
${currentScript}

INSTRUCTIONS:
- Target length: ${optimization.targetCharCount} characters (±3%)
- ${action === 'shorten'
            ? 'Remove unnecessary words, use concise language, keep core message'
            : 'Add relevant details, elaborate key points, maintain natural flow'}
- Preserve the tone, style, and key information
- Write ONLY the rewritten script, no explanations
- No markdown, no formatting, just plain text
- Ensure smooth narrative flow without repetition

REWRITTEN SCRIPT:`;

    try {
        const response = await fetch('/api/ai/analyze', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                prompt: optimizationPrompt,
                videoData: null, // No video needed for script optimization
                mimeType: 'text/plain'
            })
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
            console.error('Script regeneration API error:', errorData);
            throw new Error(errorData.error || 'Script regeneration failed');
        }

        // Read the streamed response
        const reader = response.body?.getReader();
        const decoder = new TextDecoder();
        let newScript = '';

        if (reader) {
            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                newScript += decoder.decode(value, { stream: true });
            }
        }

        // Clean up the response
        newScript = newScript
            .replace(/[#\*\"]/g, '')
            .replace(/Here'?s.*?:/gi, '')
            .replace(/REVISED SCRIPT:?/gi, '')
            .trim();

        // MULTI-PASS AGGRESSIVE DUPLICATE DETECTION

        // Pass 1: Basic cleanup
        newScript = newScript
            .replace(/[#\*\"]/g, '')
            .replace(/Here'?s.*?:/gi, '')
            .replace(/REVISED SCRIPT:?/gi, '')
            .replace(/REWRITTEN SCRIPT:?/gi, '')
            .trim();

        console.log(`📝 Original response length: ${newScript.length} chars`);

        // Pass 2: Detect and remove exact half-duplicates (entire script repeated)
        const words = newScript.split(/\s+/);
        if (words.length > 20) {
            const half = Math.floor(words.length / 2);
            const firstHalf = words.slice(0, half).join(' ');
            const secondHalf = words.slice(half).join(' ');

            // Check if second half is duplicate of first half
            const similarity = calculateSimilarity(
                firstHalf.toLowerCase(),
                secondHalf.toLowerCase()
            );

            if (similarity > 0.6) {
                console.warn(`⚠️ Exact half-duplicate detected (${(similarity * 100).toFixed(0)}% match)`);
                newScript = firstHalf;
            }
        }

        // Pass 3: Sliding window duplicate detection (catches mid-sentence duplicates)
        newScript = removeOverlappingDuplicates(newScript);

        // Pass 4: Sentence-level deduplication
        const sentences = newScript.split(/(?<=[.!?])\s+/);
        const seenSentences = new Set<string>();
        const uniqueSentences: string[] = [];

        for (const sentence of sentences) {
            const normalized = sentence.toLowerCase().trim();
            if (normalized.length > 10 && !seenSentences.has(normalized)) {
                seenSentences.add(normalized);
                uniqueSentences.push(sentence);
            } else if (normalized.length > 10) {
                console.log(`⏭️ Removed duplicate sentence: "${sentence.substring(0, 50)}..."`);
            }
        }

        if (uniqueSentences.length < sentences.length) {
            console.log(`✅ Deduplicated: ${sentences.length} → ${uniqueSentences.length} sentences`);
            newScript = uniqueSentences.join(' ');
        }

        // Pass 5: Continuous repetition check (word sequences)
        newScript = removeContinuousRepetition(newScript);

        // Pass 6: Final cleanup - remove excess whitespace
        newScript = newScript.replace(/\s+/g, ' ').trim();

        // Pass 7: Clean up trailing fragments (ensure script ends properly)
        // Remove incomplete sentences or word fragments at the end
        const lastSentenceEnd = Math.max(
            newScript.lastIndexOf('.'),
            newScript.lastIndexOf('!'),
            newScript.lastIndexOf('?')
        );

        if (lastSentenceEnd > 0 && lastSentenceEnd < newScript.length - 50) {
            // If there's a sentence ending, and there's significant trailing text
            const trailing = newScript.substring(lastSentenceEnd + 1).trim();
            if (trailing.length < 100 && !trailing.match(/[.!?]$/)) {
                // Trailing text is short and doesn't end properly - likely a fragment
                console.log(`🧹 Removing trailing fragment: "${trailing}"`);
                newScript = newScript.substring(0, lastSentenceEnd + 1).trim();
            }
        }

        const finalCharCount = newScript.length;
        console.log(`✅ Final cleaned script: ${finalCharCount} chars (target: ${optimization.targetCharCount})`);

        return newScript;

    } catch (error: any) {
        console.error('Script regeneration failed:', error);
        // Fallback: simple trim/pad
        if (optimization.adjustmentRatio < 1) {
            // Trim to target length
            return currentScript.substring(0, optimization.targetCharCount);
        } else {
            // Return original if expansion needed
            return currentScript;
        }
    }
}

/**
 * Generate voiceover using ElevenLabs
 */
async function generateOptimizedVoiceover(
    script: string,
    voiceSettings: any,
    onProgress: (message: string, percent: number) => void
): Promise<string> {

    try {
        const response = await fetch('/api/ai/voice', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                text: script,
                voiceId: voiceSettings.voiceId,
                speed: voiceSettings.speed,
                pitch: voiceSettings.pitch,
                stability: voiceSettings.stability,
                similarityBoost: voiceSettings.similarityBoost
            })
        });

        if (!response.ok) {
            throw new Error('Voice generation failed');
        }

        const blob = await response.blob();
        const url = URL.createObjectURL(blob);

        console.log('✅ Voiceover generated');
        return url;

    } catch (error) {
        console.error('Voiceover generation failed:', error);
        throw new Error('Failed to generate optimized voiceover');
    }
}

/**
 * Finalize sync result with captions
 */
async function finalizeSyncResult(
    script: string,
    audioUrl: string,
    originalDuration: number,
    videoDuration: number,
    iterations: number,
    onProgress: (message: string, percent: number) => void
): Promise<RegenerationResult> {

    onProgress('📝 Generating captions...', 90);

    try {
        // Generate captions using Deepgram
        const response = await fetch(audioUrl);
        const blob = await response.blob();
        const base64 = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.readAsDataURL(blob);
            reader.onload = () => resolve((reader.result as string).split(',')[1]);
        });

        const captionResponse = await fetch('/api/ai/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                mediaData: base64,
                mimeType: 'audio/mpeg'
            })
        });

        const { captions } = await captionResponse.json();
        const newDuration = await getAudioDuration(audioUrl);
        const matchAccuracy = 1 - Math.abs(newDuration - videoDuration) / videoDuration;

        onProgress('✅ Optimization complete!', 100);

        return {
            newScript: script,
            newAudioUrl: audioUrl,
            newCaptions: captions || [],
            stats: {
                originalDuration,
                newDuration,
                videoDuration,
                matchAccuracy: Math.max(0, Math.min(1, matchAccuracy)),
                iterations
            }
        };

    } catch (error) {
        console.error('Caption generation failed:', error);
        throw error;
    }
}

/**
 * Get audio duration helper
 */
async function getAudioDuration(audioUrl: string): Promise<number> {
    return new Promise((resolve, reject) => {
        const audio = new Audio(audioUrl);
        audio.addEventListener('loadedmetadata', () => {
            resolve(audio.duration);
        });
        audio.addEventListener('error', reject);
        audio.load();
    });
}

/**
 * Remove overlapping duplicates using sliding window (catches mid-sentence dupes)
 */
function removeOverlappingDuplicates(text: string): string {
    const words = text.split(/\s+/);

    // Use a sliding window to check for duplicate phrases at ANY position
    // Check phrases of 8-30 words
    for (let phraseLen = 30; phraseLen >= 8; phraseLen--) {
        for (let i = 0; i < words.length - phraseLen; i++) {
            const phrase = words.slice(i, i + phraseLen).join(' ').toLowerCase();

            // Search for this phrase appearing again later in the text
            for (let j = i + phraseLen; j < words.length - phraseLen; j++) {
                const comparePhrase = words.slice(j, j + phraseLen).join(' ').toLowerCase();

                if (phrase === comparePhrase) {
                    console.warn(`⚠️ Found overlapping duplicate phrase (${phraseLen} words) at positions ${i} and ${j}`);
                    console.warn(`   Duplicate: "${phrase.substring(0, 80)}..."`);
                    // Cut off everything from the duplicate onwards
                    return words.slice(0, j).join(' ');
                }
            }
        }
    }

    return text;
}

/**
 * Remove continuous repetition within text (catches mid-sentence duplicates)
 */
function removeContinuousRepetition(text: string): string {
    const words = text.split(/\s+/);

    // Check for repeating sequences of various lengths (5-50 words)
    for (let seqLen = 50; seqLen >= 5; seqLen--) {
        for (let i = 0; i < words.length - seqLen * 2; i++) {
            const sequence1 = words.slice(i, i + seqLen).join(' ').toLowerCase();
            const sequence2 = words.slice(i + seqLen, i + seqLen * 2).join(' ').toLowerCase();

            // If we find an exact match, we have a repetition
            if (sequence1 === sequence2) {
                console.warn(`⚠️ Found continuous repetition of ${seqLen} words starting at position ${i}`);
                // Remove the duplicate portion (everything after the first occurrence)
                return words.slice(0, i + seqLen).join(' ');
            }
        }
    }

    return text;
}

/**
 * Calculate similarity between two text strings (0-1)
 */
function calculateSimilarity(text1: string, text2: string): number {
    const words1 = text1.split(/\s+/);
    const words2 = text2.split(/\s+/);

    if (words1.length === 0 || words2.length === 0) return 0;

    let matches = 0;
    const minLength = Math.min(words1.length, words2.length);

    for (let i = 0; i < minLength; i++) {
        if (words1[i] === words2[i]) {
            matches++;
        }
    }

    return matches / minLength;
}

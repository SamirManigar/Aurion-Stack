/**
 * Client-side cache for video analysis results
 * Stores analysis results in localStorage to avoid re-analyzing the same videos
 */

interface CachedAnalysis {
    script: string;
    timestamp: number;
    videoHash: string;
    fileSize: number;
}

const CACHE_KEY = 'aura_video_analysis_cache';
const CACHE_EXPIRY_DAYS = 7;
const MAX_CACHE_ENTRIES = 10;

/**
 * Generate a simple hash for a video file
 * Uses file size, name, and first/last modified for quick comparison
 */
export async function generateVideoHash(file: File): Promise<string> {
    const metadata = `${file.name}-${file.size}-${file.lastModified}`;

    // Use simple string hash for quick cache lookup
    let hash = 0;
    for (let i = 0; i < metadata.length; i++) {
        const char = metadata.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash; // Convert to 32bit integer
    }

    return Math.abs(hash).toString(36);
}

/**
 * Get cached analysis for a video file
 * Returns null if not found or expired
 */
export async function getCachedAnalysis(file: File): Promise<string | null> {
    try {
        const videoHash = await generateVideoHash(file);
        const cacheData = localStorage.getItem(CACHE_KEY);

        if (!cacheData) {
            console.log('📦 Cache: No cache found');
            return null;
        }

        const cache: Record<string, CachedAnalysis> = JSON.parse(cacheData);
        const cached = cache[videoHash];

        if (!cached) {
            console.log('📦 Cache: No entry for this video');
            return null;
        }

        // Check if expired
        const age = Date.now() - cached.timestamp;
        const maxAge = CACHE_EXPIRY_DAYS * 24 * 60 * 60 * 1000;

        if (age > maxAge) {
            console.log('📦 Cache: Entry expired (age:', Math.floor(age / (24 * 60 * 60 * 1000)), 'days)');
            delete cache[videoHash];
            localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
            return null;
        }

        console.log('✅ Cache HIT! Using cached analysis (age:', Math.floor(age / (60 * 1000)), 'minutes)');
        return cached.script;

    } catch (error) {
        console.error('Cache read error:', error);
        return null;
    }
}

/**
 * Save analysis result to cache
 */
export async function setCachedAnalysis(file: File, script: string): Promise<void> {
    try {
        const videoHash = await generateVideoHash(file);

        // Get existing cache
        let cache: Record<string, CachedAnalysis> = {};
        const cacheData = localStorage.getItem(CACHE_KEY);

        if (cacheData) {
            cache = JSON.parse(cacheData);
        }

        // Add new entry
        cache[videoHash] = {
            script,
            timestamp: Date.now(),
            videoHash,
            fileSize: file.size
        };

        // Limit cache size - keep only the most recent entries
        const entries = Object.entries(cache);
        if (entries.length > MAX_CACHE_ENTRIES) {
            // Sort by timestamp (newest first)
            entries.sort((a, b) => b[1].timestamp - a[1].timestamp);

            // Keep only the newest MAX_CACHE_ENTRIES
            cache = Object.fromEntries(entries.slice(0, MAX_CACHE_ENTRIES));

            console.log(`🧹 Cache: Trimmed to ${MAX_CACHE_ENTRIES} entries`);
        }

        // Save to localStorage
        localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
        console.log('💾 Cache: Saved analysis result');

    } catch (error) {
        console.error('Cache write error:', error);
        // Don't throw - caching is non-critical
    }
}

/**
 * Clear all cached analyses
 */
export function clearAnalysisCache(): void {
    localStorage.removeItem(CACHE_KEY);
    console.log('🗑️ Cache: Cleared all entries');
}

/**
 * Get cache statistics
 */
export function getCacheStats(): { count: number; totalSize: number; oldestEntry: number | null } {
    try {
        const cacheData = localStorage.getItem(CACHE_KEY);
        if (!cacheData) return { count: 0, totalSize: 0, oldestEntry: null };

        const cache: Record<string, CachedAnalysis> = JSON.parse(cacheData);
        const entries = Object.values(cache);

        return {
            count: entries.length,
            totalSize: entries.reduce((sum, e) => sum + e.script.length, 0),
            oldestEntry: entries.length > 0
                ? Math.min(...entries.map(e => e.timestamp))
                : null
        };
    } catch {
        return { count: 0, totalSize: 0, oldestEntry: null };
    }
}

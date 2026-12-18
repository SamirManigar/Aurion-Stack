import { FFmpegClient } from '../ffmpeg/client';

export interface CompressVideoOptions {
    maxWidth?: number;          // Max width (default: 1280 for 720p)
    maxHeight?: number;         // Max height (default: 720)
    videoBitrate?: string;      // Video bitrate (default: '600k')
    audioBitrate?: string;      // Audio bitrate (default: '64k')
    preset?: string;            // FFmpeg preset (default: 'veryfast')
    onProgress?: (percent: number, message: string) => void;
}

/**
 * Compress a video file for faster upload to AI APIs
 * Optimized for Gemini analysis - reduces size by 60-80%
 */
export async function compressVideoForAnalysis(
    videoFile: File,
    options: CompressVideoOptions = {}
): Promise<Blob> {
    const {
        maxWidth = 1280,
        maxHeight = 720,
        videoBitrate = '600k',
        audioBitrate = '64k',
        preset = 'veryfast',
        onProgress
    } = options;

    onProgress?.(0, 'Initializing FFmpeg...');

    // Get FFmpeg instance
    const ffmpeg = await FFmpegClient.getInstance();

    try {
        onProgress?.(10, 'Loading video...');

        // Convert File to Uint8Array
        const fileData = new Uint8Array(await videoFile.arrayBuffer());
        const inputFileName = 'input.mp4';
        const outputFileName = 'compressed.mp4';

        // Write input file to FFmpeg virtual filesystem
        await ffmpeg.writeFile(inputFileName, fileData);

        onProgress?.(20, 'Compressing video...');

        // Compression command optimized for AI analysis
        // - Scale down to 720p max
        // - Low bitrate (AI doesn't need high quality)
        // - Fast preset for quick compression
        // - Mono audio (AI doesn't need stereo)
        await ffmpeg.exec([
            '-i', inputFileName,
            '-vf', `scale='min(${maxWidth},iw)':min'(${maxHeight},ih)':force_original_aspect_ratio=decrease`,
            '-c:v', 'libx264',
            '-preset', preset,
            '-b:v', videoBitrate,
            '-c:a', 'aac',
            '-b:a', audioBitrate,
            '-ac', '1',  // Mono audio
            '-movflags', '+faststart',
            '-y',
            outputFileName
        ]);

        onProgress?.(80, 'Finalizing...');

        // Read compressed file
        const compressedData = await ffmpeg.readFile(outputFileName);

        // Clean up
        await ffmpeg.deleteFile(inputFileName);
        await ffmpeg.deleteFile(outputFileName);

        onProgress?.(100, 'Compression complete!');

        // Convert to Blob - cast through unknown to satisfy TypeScript
        const uint8Data = new Uint8Array(compressedData as unknown as ArrayBuffer);
        const blob = new Blob([uint8Data], { type: 'video/mp4' });

        // Log compression stats
        const originalSize = videoFile.size;
        const compressedSize = blob.size;
        const reduction = ((1 - compressedSize / originalSize) * 100).toFixed(1);

        console.log(`📦 Compression Stats:
    Original: ${(originalSize / 1024 / 1024).toFixed(2)} MB
    Compressed: ${(compressedSize / 1024 / 1024).toFixed(2)} MB
    Reduction: ${reduction}%`);

        return blob;

    } catch (error) {
        console.error('❌ Compression failed:', error);
        throw new Error(`Video compression failed: ${error}`);
    }
}

/**
 * Estimate compressed file size (rough estimate)
 */
export function estimateCompressedSize(originalSize: number): number {
    // Assume 60-80% reduction, use 70% as middle ground
    return originalSize * 0.3;
}

/**
 * Format bytes to human-readable size
 */
export function formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

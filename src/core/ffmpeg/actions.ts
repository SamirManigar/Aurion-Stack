// src/core/ffmpeg/actions.ts - FIXED VERSION
import { fetchFile } from '@ffmpeg/util';
import { FFmpegClient } from './client';

// Helper to generate unique filenames
const generateFileName = (prefix: string, ext: string) =>
  `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}.${ext}`;

// Helper to safely cleanup files
async function safeCleanup(ffmpeg: any, ...fileNames: string[]) {
  for (const fileName of fileNames) {
    try {
      await ffmpeg.deleteFile(fileName);
    } catch (e) {
      // File might not exist, ignore
    }
  }
}

export async function compressVideo(
  videoUrl: string,
  onProgress: (progress: number) => void
): Promise<Blob> {
  const ffmpeg = await FFmpegClient.getInstance();

  const inputName = generateFileName('input', 'mp4');
  const outputName = generateFileName('output', 'mp4');

  onProgress(0);

  const progressListener = ({ progress }: { progress: number }) => {
    const pct = Math.min(99, Math.round(progress * 100));
    onProgress(pct);
  };

  ffmpeg.on('progress', progressListener);

  try {
    console.log('📥 Loading video into FFmpeg...');
    await ffmpeg.writeFile(inputName, await fetchFile(videoUrl));

    console.log('⚙️ Compressing video...');
    await ffmpeg.exec([
      '-i', inputName,
      '-vf', 'scale=-2:360,fps=15',
      '-c:v', 'libx264',
      '-preset', 'ultrafast',
      '-crf', '32',
      '-c:a', 'aac',
      '-ar', '16000',
      '-b:a', '32k',
      '-y', // Overwrite output
      outputName
    ]);

    console.log('📤 Reading compressed video...');
    const data = await ffmpeg.readFile(outputName);
    onProgress(100);

    return new Blob([data as any], { type: 'video/mp4' });

  } catch (error: any) {
    console.error('❌ Compression failed:', error);
    throw new Error(`Video compression failed: ${error.message}`);
  } finally {
    await safeCleanup(ffmpeg, inputName, outputName);
    ffmpeg.off('progress', progressListener);
  }
}

export async function mergeAudioWithVideo(
  videoUrl: string,
  audioUrl: string,
  onProgress: (progress: number) => void,
  speed: number = 1.0
): Promise<string> {
  const ffmpeg = await FFmpegClient.getInstance();

  const videoName = generateFileName('video', 'mp4');
  const audioName = generateFileName('audio', 'mp3');
  const outputName = generateFileName('final', 'mp4');

  onProgress(0);

  const progressListener = ({ progress }: { progress: number }) => {
    onProgress(Math.min(99, Math.round(progress * 100)));
  };

  ffmpeg.on('progress', progressListener);

  try {
    console.log('📥 Loading video and audio...');
    await Promise.all([
      ffmpeg.writeFile(videoName, await fetchFile(videoUrl)),
      ffmpeg.writeFile(audioName, await fetchFile(audioUrl))
    ]);

    console.log(`🎬 Merging audio with video (Speed: ${speed}x)...`);

    const ffmpegArgs = [
      '-i', videoName,
      '-i', audioName,
      '-c:v', 'copy',
      '-c:a', 'aac',
      '-b:a', '128k',
      '-map', '0:v:0',
      '-map', '1:a:0',
      '-shortest',
      '-y',
      outputName
    ];

    // Apply speed filter if not 1.0
    if (speed !== 1.0) {
      // Find insertion point for audio filter (before outputName)
      // Actually, we need to replace -c:a aac with filter complex or just filter:a
      // But -filter:a is incompatible with stream copy? No, we are encoding audio (-c:a aac), so it's fine.
      // We just need to add -filter:a "atempo=X"

      // We need to inject it before outputName
      // Let's rebuild args for clarity
      const filterArgs = ['-filter:a', `atempo=${speed}`];
      ffmpegArgs.splice(ffmpegArgs.length - 2, 0, ...filterArgs);
    }

    await ffmpeg.exec(ffmpegArgs);

    console.log('📤 Reading final video...');
    const data = await ffmpeg.readFile(outputName);
    const blob = new Blob([data as any], { type: 'video/mp4' });
    onProgress(100);

    return URL.createObjectURL(blob);

  } catch (error: any) {
    console.error('❌ Merge failed:', error);
    throw new Error(`Audio merge failed: ${error.message}`);
  } finally {
    await safeCleanup(ffmpeg, videoName, audioName, outputName);
    ffmpeg.off('progress', progressListener);
  }
}

export async function trimVideo(
  videoUrl: string,
  start: number,
  end: number,
  onProgress: (progress: number) => void
): Promise<string> {
  const ffmpeg = await FFmpegClient.getInstance();

  const inputName = generateFileName('input', 'mp4');
  const outputName = generateFileName('trimmed', 'mp4');

  onProgress(0);

  const progressListener = ({ progress }: { progress: number }) => {
    onProgress(Math.min(99, Math.round(progress * 100)));
  };

  ffmpeg.on('progress', progressListener);

  try {
    console.log('📥 Loading video...');
    await ffmpeg.writeFile(inputName, await fetchFile(videoUrl));

    console.log(`✂️ Trimming video (${start}s to ${end}s)...`);
    await ffmpeg.exec([
      '-i', inputName,
      '-ss', start.toString(),
      '-to', end.toString(),
      '-c', 'copy',
      '-y',
      outputName
    ]);

    console.log('📤 Reading trimmed video...');
    const data = await ffmpeg.readFile(outputName);
    const blob = new Blob([data as any], { type: 'video/mp4' });
    onProgress(100);

    return URL.createObjectURL(blob);

  } catch (error: any) {
    console.error('❌ Trim failed:', error);
    throw new Error(`Video trim failed: ${error.message}`);
  } finally {
    await safeCleanup(ffmpeg, inputName, outputName);
    ffmpeg.off('progress', progressListener);
  }
}

export async function downscaleVideo(videoUrl: string): Promise<string> {
  const ffmpeg = await FFmpegClient.getInstance();

  const inputName = generateFileName('input_ds', 'mp4');
  const outputName = generateFileName('output_ds', 'mp4');

  try {
    console.log('📥 Loading video...');
    await ffmpeg.writeFile(inputName, await fetchFile(videoUrl));

    console.log('⬇️ Downscaling to 480p...');
    await ffmpeg.exec([
      '-i', inputName,
      '-vf', 'scale=-2:480',
      '-c:v', 'libx264',
      '-crf', '28',
      '-preset', 'ultrafast',
      '-y',
      outputName
    ]);

    console.log('📤 Reading downscaled video...');
    const data = await ffmpeg.readFile(outputName);
    const blob = new Blob([data as any], { type: 'video/mp4' });

    return URL.createObjectURL(blob);

  } catch (error: any) {
    console.error('❌ Downscale failed:', error);
    throw new Error(`Video downscale failed: ${error.message}`);
  } finally {
    await safeCleanup(ffmpeg, inputName, outputName);
  }
}

export async function processAudioSpeed(
  audioUrl: string,
  speed: number,
  onProgress?: (progress: number) => void
): Promise<string> {
  // If speed is 1.0, just return the original
  if (speed === 1.0) return audioUrl;

  const ffmpeg = await FFmpegClient.getInstance();
  const inputName = generateFileName('input_audio', 'mp3');
  const outputName = generateFileName('speed_audio', 'mp3');

  try {
    console.log(`Processing audio speed: ${speed}x`);
    await ffmpeg.writeFile(inputName, await fetchFile(audioUrl));

    // atempo filter for speed
    // range 0.5 to 2.0 supported by single atempo
    await ffmpeg.exec([
      '-i', inputName,
      '-filter:a', `atempo=${speed}`,
      '-vn', // No video
      '-y',
      outputName
    ]);

    const data = await ffmpeg.readFile(outputName);
    const blob = new Blob([data as any], { type: 'audio/mpeg' });

    if (onProgress) onProgress(100);
    return URL.createObjectURL(blob);

  } catch (error: any) {
    console.error('Audio speed processing failed:', error);
    throw new Error(`Speed processing failed: ${error.message}`);
  } finally {
    await safeCleanup(ffmpeg, inputName, outputName);
  }
}

export interface ExportVideoOptions {
  videoUrl: string;
  audioUrl?: string | null;
  speed?: number;
  resolution?: 'original' | '1080p' | '720p';
  onProgress: (progress: number) => void;
}

export async function exportProjectVideo({
  videoUrl,
  audioUrl,
  speed = 1.0,
  resolution = 'original',
  onProgress,
}: ExportVideoOptions): Promise<string> {
  const ffmpeg = await FFmpegClient.getInstance();

  const videoName = generateFileName('video', 'mp4');
  const audioName = audioUrl ? generateFileName('audio', 'mp3') : null;
  const outputName = generateFileName('exported', 'mp4');

  onProgress(0);

  const progressListener = ({ progress }: { progress: number }) => {
    onProgress(Math.min(99, Math.round(progress * 100)));
  };

  ffmpeg.on('progress', progressListener);

  try {
    console.log('📥 Loading video for export...');
    await ffmpeg.writeFile(videoName, await fetchFile(videoUrl));

    if (audioName && audioUrl) {
      console.log('📥 Loading voiceover audio...');
      await ffmpeg.writeFile(audioName, await fetchFile(audioUrl));
    }

    const ffmpegArgs: string[] = ['-i', videoName];

    if (audioName) {
      ffmpegArgs.push('-i', audioName);
    }

    const vfFilters: string[] = [];
    if (resolution === '1080p') {
      vfFilters.push('scale=-2:1080');
    } else if (resolution === '720p') {
      vfFilters.push('scale=-2:720');
    }

    if (vfFilters.length > 0) {
      ffmpegArgs.push('-vf', vfFilters.join(','));
      ffmpegArgs.push('-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22');
    } else {
      ffmpegArgs.push('-c:v', 'copy');
    }

    if (audioName) {
      ffmpegArgs.push('-c:a', 'aac', '-b:a', '192k', '-map', '0:v:0', '-map', '1:a:0');
      if (speed !== 1.0) {
        ffmpegArgs.push('-filter:a', `atempo=${speed}`);
      }
      ffmpegArgs.push('-shortest');
    } else {
      ffmpegArgs.push('-c:a', 'copy');
    }

    ffmpegArgs.push('-y', outputName);

    console.log('⚙️ Executing FFmpeg export:', ffmpegArgs.join(' '));
    await ffmpeg.exec(ffmpegArgs);

    const data = await ffmpeg.readFile(outputName);
    const blob = new Blob([data as any], { type: 'video/mp4' });
    onProgress(100);

    return URL.createObjectURL(blob);
  } catch (err: any) {
    console.error('❌ Export failed:', err);
    throw new Error(`Export failed: ${err.message}`);
  } finally {
    const toClean = [videoName, outputName];
    if (audioName) toClean.push(audioName);
    await safeCleanup(ffmpeg, ...toClean);
    ffmpeg.off('progress', progressListener);
  }
}
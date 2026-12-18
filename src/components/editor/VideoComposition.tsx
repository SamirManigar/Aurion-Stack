// src/components/editor/VideoComposition.tsx
import React, { useState } from 'react';
import { AbsoluteFill, Audio, Sequence, useCurrentFrame, useVideoConfig, OffthreadVideo } from 'remotion';
import { Flame } from 'lucide-react';
import {
  buildWordsFromText,
  type Caption,
  type CaptionStyle,
  type ReelTemplateConfig,
  type TimelineClip,
} from '@/core/stores/useTimelineStore';
import {
  REEL_XFADE_SEC,
  getClipTimelineRanges,
  getEffectiveClipsDuration,
} from '@/core/utils/timelineMath';

interface VideoCompositionProps {
  videoUrl: string | null;
  clips?: TimelineClip[];
  audioUrl?: string | null;
  bgmUrl?: string | null;
  bgmVolume?: number;
  enableAntiCopyright?: boolean;
  aspectRatio?: '16:9' | '9:16';
  captions: Caption[];
  defaultCaptionStyle?: CaptionStyle;
  reelTemplate?: ReelTemplateConfig;
  speed?: number;
  masterVolume?: number;
}

const ClipSequenceItem: React.FC<{
  clip: TimelineClip;
  clipIndex: number;
  totalClips: number;
  allClips: TimelineClip[];
  isFirstClip: boolean;
  enableAntiCopyright: boolean;
  aspectRatio?: '16:9' | '9:16';
  isEditorialReel: boolean;
  muteClipAudio: boolean;
  masterVolume: number;
}> = ({
  clip,
  clipIndex,
  allClips,
  isFirstClip,
  enableAntiCopyright,
  aspectRatio = '16:9',
  isEditorialReel,
  muteClipAudio,
  masterVolume,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const clipTime = frame / fps;

  const rawTitle = clip.overlayText || clip.title || 'TOP HIGHLIGHT';
  const titleWords = rawTitle.trim().split(/\s+/).filter(Boolean);

  const fadeInDuration = 0.25;
  const fadeOutStart = 3.2;
  const fadeOutEnd = 3.8;

  let badgeOpacity = 0;
  let badgeTranslateY = 0;
  if (clipTime < fadeInDuration) {
    badgeOpacity = clipTime / fadeInDuration;
    badgeTranslateY = (1 - badgeOpacity) * -10;
  } else if (clipTime <= fadeOutStart) {
    badgeOpacity = 1;
    badgeTranslateY = 0;
  } else if (clipTime < fadeOutEnd) {
    badgeOpacity = 1 - (clipTime - fadeOutStart) / (fadeOutEnd - fadeOutStart);
    badgeTranslateY = (1 - badgeOpacity) * -10;
  }

  const startFrame = Math.max(0, Math.round(clip.start * fps));
  const endFrame = Math.max(startFrame + 1, Math.round(clip.end * fps));
  const isVertical = aspectRatio === '9:16';
  const rankNum = clip.rank ?? clipIndex + 1;

  const uniqueRanks = Array.from(new Set(allClips.map((c, i) => c.rank ?? i + 1))).sort((a, b) => a - b);
  const playedRanks = new Set(allClips.slice(0, clipIndex).map((c, i) => c.rank ?? i + 1));

  // Editorial Reel mode: clean full-bleed 9:16 cover with subtle opening hook zoom + crossfade-in
  if (isEditorialReel) {
    const hookScale = clipIndex === 0 ? Math.min(1.07, 1.0 + clipTime * 0.025) : 1.0;
    const xfadeOpacity = clipIndex > 0 ? Math.min(1, clipTime / REEL_XFADE_SEC) : 1;
    return (
      <AbsoluteFill className="bg-black overflow-hidden select-none" style={{ opacity: xfadeOpacity }}>
        <OffthreadVideo
          src={clip.url}
          startFrom={startFrame}
          endAt={endFrame}
          muted={muteClipAudio || masterVolume <= 0.001}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transform: hookScale > 1.0 ? `scale(${hookScale})` : undefined,
            filter: 'contrast(1.05) saturate(1.07) brightness(0.98)',
          }}
          volume={muteClipAudio ? 0 : Math.max(0, Math.min(1, 0.85 * masterVolume))}
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: 'radial-gradient(circle at center, transparent 62%, rgba(0,0,0,0.38) 100%)',
          }}
        />
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill className="bg-black overflow-hidden select-none">
      {isVertical && (
        <AbsoluteFill style={{ transform: 'scale(1.35)', filter: 'blur(35px) brightness(0.35)' }}>
          <OffthreadVideo
            src={clip.url}
            startFrom={startFrame}
            endAt={endFrame}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            volume={0}
          />
        </AbsoluteFill>
      )}

      <OffthreadVideo
        src={clip.url}
        startFrom={startFrame}
        endAt={endFrame}
        muted={muteClipAudio || masterVolume <= 0.001}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          transform: isVertical
            ? `scale(${enableAntiCopyright ? 1.08 : 1.06}) translateY(1.5%)`
            : enableAntiCopyright
              ? 'scale(1.03)'
              : undefined,
          filter: enableAntiCopyright ? 'contrast(1.05) saturate(1.08) brightness(1.01)' : undefined,
        }}
        volume={muteClipAudio ? 0 : (clip.narrationAudioUrl ? 0.15 : 0.8) * masterVolume}
      />

      <div
        className="absolute top-0 left-0 right-0 pointer-events-none z-20"
        style={{
          height: isVertical ? '25%' : '18%',
          background:
            'linear-gradient(to bottom, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.65) 45%, rgba(0,0,0,0.25) 75%, transparent 100%)',
        }}
      />

      {!isFirstClip && <Audio src="/audio/whoosh.wav" volume={0.45} />}

      {clip.narrationAudioUrl && <Audio src={clip.narrationAudioUrl} volume={1.0} />}

      {badgeOpacity > 0 && (
        <div
          className="absolute z-30 pointer-events-none left-1/2 -translate-x-1/2 flex items-center justify-center w-[92%] sm:w-[88%] max-w-[560px]"
          style={{
            top: isVertical ? '11%' : '7%',
            opacity: badgeOpacity,
            transform: `translate(-50%, ${badgeTranslateY}px) scale(${0.96 + badgeOpacity * 0.04})`,
          }}
        >
          <div className="w-full flex items-center gap-3 sm:gap-4 p-3.5 sm:p-4 rounded-3xl bg-black/85 backdrop-blur-xl border border-white/25 shadow-[0_20px_60px_rgba(0,0,0,0.85)]">
            {allClips && allClips.length > 1 && (
              <div className="flex flex-col gap-1.5 p-1.5 rounded-2xl bg-white/5 border border-white/10 shrink-0">
                {uniqueRanks.map((r) => {
                  const isCurrent = r === rankNum;
                  const isPassed = playedRanks.has(r);
                  return (
                    <div
                      key={r}
                      className={`w-9 h-9 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center font-black transition-all duration-300 ${
                        isCurrent
                          ? 'bg-gradient-to-r from-amber-500 via-pink-500 to-purple-600 text-white shadow-xl shadow-pink-500/60 scale-110 ring-2 ring-white/90 text-base sm:text-lg'
                          : isPassed
                            ? 'bg-white/15 text-emerald-400 font-bold text-xs sm:text-sm border border-emerald-500/30'
                            : 'bg-white/5 text-gray-400 font-bold text-xs sm:text-sm border border-white/5'
                      }`}
                    >
                      {isCurrent ? `#${r}` : r}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex flex-col flex-1 min-w-0 gap-1.5">
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-gradient-to-r from-amber-500 via-pink-500 to-purple-600 text-white font-black text-xs sm:text-sm shadow-md uppercase tracking-wider">
                  <Flame className="w-4 h-4 fill-white text-white animate-pulse" />
                  <span>RANK #{rankNum}</span>
                </div>
                <span className="text-[11px] sm:text-xs text-gray-300 font-mono font-semibold tracking-wide">
                  COUNTDOWN
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5 text-white font-black text-sm sm:text-lg md:text-xl tracking-wide uppercase drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)] leading-snug">
                {titleWords.map((word, wIdx) => {
                  const wordRevealTime = 0.15 + wIdx * 0.18;
                  const isRevealed = clipTime >= wordRevealTime;
                  const isLatest = isRevealed && clipTime < wordRevealTime + 0.35;
                  if (!isRevealed) return null;
                  return (
                    <span
                      key={wIdx}
                      className={`inline-block ${
                        isLatest
                          ? 'text-amber-300 scale-105 drop-shadow-[0_0_12px_rgba(251,191,36,0.9)]'
                          : 'text-white'
                      }`}
                    >
                      {word}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};

export const VideoComposition: React.FC<VideoCompositionProps> = ({
  videoUrl,
  clips,
  audioUrl,
  enableAntiCopyright = true,
  aspectRatio = '16:9',
  captions,
  defaultCaptionStyle,
  reelTemplate,
  masterVolume = 1,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const [videoError, setVideoError] = useState(false);

  const compositionTime = frame / fps;
  const hasClips = Array.isArray(clips) && clips.length > 0;
  const isVertical = aspectRatio === '9:16';
  const isEditorialReel = !!reelTemplate?.enabled;
  const muteClipAudio = isEditorialReel
    ? Boolean(reelTemplate?.muteOriginalVideoAudio ?? !!audioUrl)
    : Boolean(audioUrl);

  const xfade = isEditorialReel ? REEL_XFADE_SEC : 0;
  const clipRanges = hasClips ? getClipTimelineRanges(clips, xfade) : [];
  const totalClipsDuration = hasClips
    ? getEffectiveClipsDuration(clips, xfade)
    : 10;

  const outroStart = reelTemplate?.outroStart ?? totalClipsDuration;
  const inOutro = !!(isEditorialReel && reelTemplate?.outroEnabled && compositionTime >= outroStart);

  // Active caption (hidden during outro quote card)
  const activeCaption = !inOutro && Array.isArray(captions)
    ? captions.find((c) => compositionTime >= c.start && compositionTime <= c.end)
    : null;

  const fallbackStyle: CaptionStyle = defaultCaptionStyle || {
    color: '#FFFFFF',
    fontSize: isVertical ? 44 : 36,
    fontFamily: 'Inter, sans-serif',
    fontWeight: 'bold',
    textAlign: 'center',
    backgroundColor: 'transparent',
    position: 'bottom',
    opacity: 1,
    preset: 'editorial-gold',
    highlightColor: '#F5C443',
    shadow: true,
  };

  const captionStyle = activeCaption?.style || fallbackStyle;
  const isTransparentBg =
    !captionStyle.backgroundColor ||
    captionStyle.backgroundColor === 'transparent' ||
    captionStyle.preset === 'editorial-gold' ||
    captionStyle.preset === 'warm-serif' ||
    captionStyle.preset === 'clean-tech' ||
    captionStyle.preset === 'minimal-white' ||
    captionStyle.preset === 'emerald-deen' ||
    captionStyle.preset === 'royal-cream' ||
    captionStyle.preset === 'bold-impact';

  const highlightColor = captionStyle.highlightColor || '#F5C443';
  const useWordHighlight = captionStyle.preset !== 'minimal-white';

  const verticalMap = {
    top: 'justify-start pt-28',
    center: 'justify-center',
    bottom: isVertical ? 'justify-end pb-[22%]' : 'justify-end pb-[12%]',
  };

  const horizontalMap = {
    left: 'items-start pl-12',
    center: 'items-center',
    right: 'items-end pr-12',
  };

  const captionProgress = activeCaption
    ? (compositionTime - activeCaption.start) / Math.max(0.01, activeCaption.end - activeCaption.start)
    : 0;

  const captionOpacity = Math.min(
    1,
    captionProgress < 0.08 ? captionProgress / 0.08 : captionProgress > 0.94 ? (1 - captionProgress) / 0.06 : 1
  );

  // Word-by-word highlight data
  const captionWords = activeCaption
    ? activeCaption.words && activeCaption.words.length > 0
      ? activeCaption.words
      : buildWordsFromText(activeCaption.text, activeCaption.start, activeCaption.end)
    : [];

  let activeWordIdx = -1;
  if (captionWords.length > 0) {
    activeWordIdx = captionWords.findIndex((w) => compositionTime >= w.start && compositionTime < w.end);
    if (activeWordIdx === -1) {
      for (let i = captionWords.length - 1; i >= 0; i--) {
        if (compositionTime >= captionWords[i].start) {
          activeWordIdx = i;
          break;
        }
      }
      if (activeWordIdx === -1) activeWordIdx = 0;
    }
  }

  // Editorial Reel top badge animations
  const badgeSwitchTime = reelTemplate?.badgeSwitchTime ?? 8.2;
  const fullHookBadge = `${reelTemplate?.dayLabel || 'DAY 14'}  |  ${reelTemplate?.hookTitle || 'RIJAL UL FAJR'}`;
  const locBadge = `${reelTemplate?.dayLabel || 'DAY 14'}  •  ${reelTemplate?.locationLabel || 'HOUSING BOARD, MAPUSA GOA'}`;

  let topBadgeText = '';
  let topBadgeIsBig = true;
  let topBadgeAlpha = 0;

  if (isEditorialReel && !inOutro) {
    if (compositionTime < badgeSwitchTime) {
      topBadgeIsBig = true;
      const revealFrac = Math.min(1, compositionTime / 0.65);
      const nChars = Math.max(1, Math.round(revealFrac * fullHookBadge.length));
      topBadgeText = fullHookBadge.slice(0, nChars);
      topBadgeAlpha = compositionTime > badgeSwitchTime - 0.3 ? Math.max(0, (badgeSwitchTime - compositionTime) / 0.3) : 1;
    } else {
      topBadgeIsBig = false;
      topBadgeText = locBadge;
      if (compositionTime < badgeSwitchTime + 0.35) {
        topBadgeAlpha = (compositionTime - badgeSwitchTime) / 0.35;
      } else if (reelTemplate?.outroEnabled && compositionTime > outroStart - 0.35) {
        topBadgeAlpha = Math.max(0, (outroStart - compositionTime) / 0.35);
      } else {
        topBadgeAlpha = 1;
      }
    }
  }

  // Outro animations
  const outroBlurAlpha = inOutro ? Math.min(1, (compositionTime - outroStart) / 0.5) : 0;
  const outroCardAlpha = inOutro ? Math.min(1, (compositionTime - outroStart) / 0.55) : 0;
  const outroPunchAlpha = inOutro ? Math.min(1, Math.max(0, (compositionTime - outroStart - 0.75) / 0.65)) : 0;

  return (
    <AbsoluteFill className="bg-black overflow-hidden select-none">
      {/* LAYER 0: TOP RETENTION PROGRESS BAR */}
      {!isEditorialReel && (
        <div className="absolute top-0 left-0 right-0 h-1.5 sm:h-2 bg-black/40 z-50 overflow-hidden pointer-events-none">
          <div
            className="h-full bg-gradient-to-r from-purple-500 via-pink-500 to-amber-400 shadow-[0_0_10px_rgba(236,72,153,0.8)]"
            style={{
              width: `${Math.min(100, (compositionTime / Math.max(1, totalClipsDuration)) * 100)}%`,
            }}
          />
        </div>
      )}

      {/* LAYER 1: VIDEO */}
      <AbsoluteFill style={{ filter: inOutro ? `blur(${Math.round(outroBlurAlpha * 20)}px)` : undefined }}>
        {hasClips ? (
          <AbsoluteFill>
            {clipRanges.map(({ clip, index, dur, timelineStart }) => {
              const isLast = index === clipRanges.length - 1;
              const extraOutroFrames =
                isLast && isEditorialReel && reelTemplate?.outroEnabled
                  ? Math.round((reelTemplate.outroDuration || 5.0) * fps)
                  : 0;
              const startFrame = Math.max(0, Math.round(timelineStart * fps));
              const clipDurationInFrames = Math.max(1, Math.round(dur * fps)) + extraOutroFrames;
              return (
                <Sequence
                  key={`${clip.id}-${index}`}
                  from={startFrame}
                  durationInFrames={clipDurationInFrames}
                >
                  <ClipSequenceItem
                    clip={clip}
                    clipIndex={index}
                    totalClips={clips.length}
                    allClips={clips}
                    isFirstClip={index === 0}
                    enableAntiCopyright={enableAntiCopyright}
                    aspectRatio={aspectRatio}
                    isEditorialReel={isEditorialReel}
                    muteClipAudio={muteClipAudio}
                    masterVolume={masterVolume}
                  />
                </Sequence>
              );
            })}
          </AbsoluteFill>
        ) : videoUrl && !videoError ? (
          <AbsoluteFill>
            {isVertical && !isEditorialReel && (
              <AbsoluteFill style={{ transform: 'scale(1.35)', filter: 'blur(35px) brightness(0.35)' }}>
                <OffthreadVideo
                  src={videoUrl}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  volume={0}
                />
              </AbsoluteFill>
            )}
            <OffthreadVideo
              src={videoUrl}
              muted={muteClipAudio || masterVolume <= 0.001}
              style={{
                width: '100%',
                height: '100%',
                objectFit: isEditorialReel && isVertical ? 'cover' : 'contain',
                transform: enableAntiCopyright && !isEditorialReel ? 'scale(1.03)' : undefined,
                filter: isEditorialReel
                  ? 'contrast(1.05) saturate(1.07) brightness(0.98)'
                  : enableAntiCopyright
                    ? 'contrast(1.05) saturate(1.08) brightness(1.01)'
                    : undefined,
              }}
              volume={muteClipAudio ? 0 : Math.max(0, Math.min(1, masterVolume))}
              onError={() => setVideoError(true)}
            />
          </AbsoluteFill>
        ) : (
          <AbsoluteFill className="bg-[#111] flex items-center justify-center">
            <span className="text-gray-500 font-mono text-lg">
              {videoError ? 'Video Load Error' : 'No Video Source'}
            </span>
          </AbsoluteFill>
        )}
      </AbsoluteFill>

      {/* LAYER 2: SUBTLE BOTTOM GRADIENT SCRIM FOR BORDERLESS PRO CAPTIONS */}
      {activeCaption && isTransparentBg && (
        <div
          className="absolute bottom-0 left-0 right-0 pointer-events-none z-25"
          style={{
            height: isVertical ? '38%' : '30%',
            opacity: captionOpacity,
            background:
              'linear-gradient(to top, rgba(6,9,15,0.62) 0%, rgba(6,9,15,0.36) 55%, transparent 100%)',
          }}
        />
      )}

      {/* LAYER 3: ANTI-COPYRIGHT VIGNETTE */}
      {enableAntiCopyright && !isEditorialReel && (
        <div
          className="absolute inset-0 pointer-events-none z-20"
          style={{
            boxShadow: 'inset 0 0 100px rgba(0,0,0,0.4)',
            background: 'radial-gradient(circle at center, transparent 72%, rgba(0,0,0,0.35) 100%)',
          }}
        />
      )}

      {/* LAYER 4: EDITORIAL REEL TOP BADGES (DAY / HOOK -> MASJID LOCATION) */}
      {isEditorialReel && !inOutro && topBadgeAlpha > 0 && (() => {
        const hookPx = Math.round((reelTemplate?.hookFontSize ?? 36) * (isVertical ? 1 : 0.8));
        const locPx = Math.round((reelTemplate?.locationFontSize ?? 30) * (isVertical ? 1 : 0.8));
        return (
          <div
            className="absolute left-0 right-0 flex justify-center pointer-events-none z-30 px-6"
            style={{
              top: topBadgeIsBig ? '9.8%' : '6.8%',
              opacity: topBadgeAlpha,
            }}
          >
            {topBadgeIsBig ? (
              <div
                className="px-7 py-3 rounded-2xl border-2 text-center"
                style={{
                  backgroundColor: 'rgba(12, 16, 24, 0.82)',
                  borderColor: 'rgba(234, 182, 62, 0.88)',
                }}
              >
                <span
                  className="text-white font-bold tracking-wide"
                  style={{ fontFamily: 'Inter, sans-serif', fontSize: hookPx }}
                >
                  {topBadgeText}
                </span>
              </div>
            ) : (
              <div
                className="px-7 py-2.5 rounded-full border-2 text-center"
                style={{
                  backgroundColor: 'rgba(12, 16, 24, 0.78)',
                  borderColor: 'rgba(234, 182, 62, 0.75)',
                }}
              >
                <span
                  className="font-bold tracking-wide"
                  style={{ fontFamily: 'Inter, sans-serif', fontSize: locPx, color: '#EEBE4A' }}
                >
                  {topBadgeText}
                </span>
              </div>
            )}
          </div>
        );
      })()}

      {/* LAYER 5: PRO WORD-BY-WORD CAPTIONS */}
      {activeCaption && (
        <AbsoluteFill
          className={`flex flex-col ${verticalMap[captionStyle.position]} ${horizontalMap[captionStyle.textAlign]} pointer-events-none z-40 px-8`}
          style={{ opacity: captionStyle.opacity * captionOpacity }}
        >
          <div
            className={isTransparentBg ? 'max-w-[90%]' : 'px-6 py-3 rounded-2xl shadow-2xl backdrop-blur-md max-w-[88%]'}
            style={{
              backgroundColor: isTransparentBg ? 'transparent' : captionStyle.backgroundColor,
              transform: `scale(${0.97 + captionOpacity * 0.03}) translateY(${(1 - captionOpacity) * 6}px)`,
            }}
          >
            <p
              style={{
                color: captionStyle.color,
                fontSize: captionStyle.fontSize,
                fontFamily: captionStyle.fontFamily,
                fontWeight: captionStyle.fontWeight,
                textAlign: captionStyle.textAlign,
                margin: 0,
                lineHeight: 1.32,
                textShadow:
                  captionStyle.shadow !== false
                    ? '0px 4px 14px rgba(0,0,0,0.92), 0px 1px 4px rgba(0,0,0,0.95)'
                    : undefined,
                WebkitTextStroke: isTransparentBg ? '1px rgba(8,11,18,0.65)' : undefined,
                letterSpacing: '-0.01em',
              }}
            >
              {captionWords.length > 0
                ? captionWords.map((w, wi) => {
                    const isActive = useWordHighlight && wi === activeWordIdx;
                    return (
                      <span
                        key={wi}
                        style={{
                          color: isActive ? highlightColor : captionStyle.color,
                          transition: 'color 80ms ease',
                        }}
                      >
                        {w.word}
                        {wi < captionWords.length - 1 ? ' ' : ''}
                      </span>
                    );
                  })
                : activeCaption.text}
            </p>
          </div>
        </AbsoluteFill>
      )}

      {/* LAYER 6: EDITORIAL REEL OUTRO QUOTE CARD */}
      {inOutro && reelTemplate && (
        <AbsoluteFill
          className="flex items-center justify-center pointer-events-none z-50 px-14"
          style={{ backgroundColor: `rgba(6, 10, 18, ${0.70 * outroCardAlpha})` }}
        >
          <div
            className="w-full rounded-[34px] border-2 px-10 py-14 flex flex-col items-center text-center"
            style={{
              opacity: outroCardAlpha,
              backgroundColor: 'rgba(14, 21, 36, 0.95)',
              borderColor: 'rgba(212, 160, 57, 0.88)',
            }}
          >
            <div
              className="font-bold tracking-wider mb-6"
              style={{ fontFamily: 'Inter, sans-serif', fontSize: 24, color: '#E5B53A' }}
            >
              {locBadge}
            </div>
            <div className="w-72 h-1 rounded-full mb-12" style={{ backgroundColor: '#E5B53A' }} />

            <div
              className="text-white font-bold leading-snug mb-12"
              style={{ fontFamily: 'Inter, sans-serif', fontSize: 42 }}
            >
              <div>{reelTemplate.outroTopLines[0]}</div>
              <div>{reelTemplate.outroTopLines[1]}</div>
            </div>

            <div
              className="leading-snug mb-14"
              style={{
                fontFamily: 'Fraunces, Georgia, serif',
                fontWeight: 600,
                fontSize: 46,
                opacity: outroPunchAlpha,
              }}
            >
              <div style={{ color: '#F2B738' }}>{reelTemplate.outroPunchLines[0]}</div>
              <div className="text-white mt-2">{reelTemplate.outroPunchLines[1]}</div>
            </div>

            <div
              className="font-bold tracking-widest uppercase"
              style={{
                fontFamily: 'Inter, sans-serif',
                fontSize: 21,
                color: '#8292AC',
                opacity: outroPunchAlpha,
              }}
            >
              {reelTemplate.outroFooter}
            </div>
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

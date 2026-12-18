// src/components/studio/TimelineControls.tsx
'use client';

import { useEffect, useState } from 'react';
import {
  Play,
  Pause,
  Square,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Undo2,
  Redo2,
} from 'lucide-react';
import { useTimelineStore } from '@/core/stores/useTimelineStore';
import { formatTime } from '@/core/utils/time';
import {
  onAudioBlockedChange,
  triggerPauseOnGesture,
  triggerPlayOnGesture,
  unlockAudioOnGesture,
} from '@/core/utils/audioController';

export const TimelineControls = () => {
  const {
    isPlaying,
    setIsPlaying,
    currentTime,
    setCurrentTime,
    duration,
    bufferState,
    zoomLevel,
    setZoomLevel,
    volume,
    setVolume,
    isMuted,
    setIsMuted,
    audioUrl,
    bgmUrl,
    canUndo,
    canRedo,
    undo,
    redo,
  } = useTimelineStore();

  const [audioBlocked, setAudioBlocked] = useState(false);

  useEffect(() => onAudioBlockedChange(setAudioBlocked), []);

  const handleTogglePlay = () => {
    const next = !isPlaying;
    if (next) {
      const startAt = currentTime >= duration ? 0 : currentTime;
      triggerPlayOnGesture(startAt, isMuted, isMuted, volume);
    } else {
      triggerPauseOnGesture();
    }
    setIsPlaying(next);
  };

  const handleSkip = (amount: number) => {
    unlockAudioOnGesture();
    setCurrentTime(Math.min(duration, Math.max(0, currentTime + amount)));
  };

  const handleStop = () => {
    triggerPauseOnGesture();
    setIsPlaying(false);
    setCurrentTime(0);
  };

  const handleUnlockAudio = () => {
    triggerPlayOnGesture(currentTime, isMuted, isMuted, volume);
    if (!isPlaying) setIsPlaying(true);
  };

  return (
    <div className="h-12 md:h-14 bg-[#0D0E13] border-t border-white/[0.07] flex items-center justify-between gap-1.5 sm:gap-2 px-2.5 sm:px-3 md:px-6 shrink-0 select-none z-10">
      {/* Left: Transport + Undo/Redo */}
      <div className="flex items-center gap-1 md:gap-2 shrink-0">
        <div className="flex items-center border-r border-white/10 pr-1 mr-0.5">
          <button
            onClick={undo}
            disabled={!canUndo}
            className="p-1.5 text-gray-400 hover:text-white disabled:opacity-25 rounded-lg transition"
            title="Undo (Ctrl+Z)"
          >
            <Undo2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
          <button
            onClick={redo}
            disabled={!canRedo}
            className="p-1.5 text-gray-400 hover:text-white disabled:opacity-25 rounded-lg transition"
            title="Redo (Ctrl+Y)"
          >
            <Redo2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
        </div>

        <button
          onClick={() => handleSkip(-5)}
          className="p-1.5 md:p-2 text-gray-400 hover:text-white hover:bg-white/5 rounded-lg transition"
          title="Back 5s"
          disabled={bufferState.isBuffering}
        >
          <SkipBack className="w-4 h-4" />
        </button>

        <button
          onClick={handleTogglePlay}
          disabled={bufferState.isBuffering}
          className="w-8 h-8 md:w-9 md:h-9 bg-amber-400 hover:bg-amber-300 disabled:bg-gray-700 text-black rounded-full transition flex items-center justify-center shadow"
          title="Play/Pause (Space)"
        >
          {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
        </button>

        <button
          onClick={handleStop}
          className="hidden sm:flex p-2 text-gray-400 hover:text-white hover:bg-white/5 rounded-lg transition"
          title="Stop"
          disabled={bufferState.isBuffering}
        >
          <Square className="w-3.5 h-3.5 fill-current" />
        </button>

        <button
          onClick={() => handleSkip(5)}
          className="p-1.5 md:p-2 text-gray-400 hover:text-white hover:bg-white/5 rounded-lg transition"
          title="Forward 5s"
          disabled={bufferState.isBuffering}
        >
          <SkipForward className="w-4 h-4" />
        </button>

        <button
          onClick={() => {
            unlockAudioOnGesture();
            setIsMuted(!isMuted);
          }}
          className="p-1.5 md:p-2 text-gray-400 hover:text-white hover:bg-white/5 rounded-lg transition"
          title={isMuted ? 'Unmute' : 'Mute'}
        >
          {isMuted || volume === 0 ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
        </button>

        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={isMuted ? 0 : volume}
          onChange={(e) => {
            unlockAudioOnGesture();
            setVolume(parseFloat(e.target.value));
          }}
          className="hidden md:block w-16 h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-amber-400"
        />

        {audioBlocked && (audioUrl || bgmUrl) && (
          <button
            onClick={handleUnlockAudio}
            className="px-2 py-1 rounded-full bg-amber-400/20 border border-amber-400/50 text-[10px] font-bold text-amber-300 animate-pulse shrink-0"
          >
            Tap for Sound
          </button>
        )}
      </div>

      {/* Center: Time & Scrubber */}
      <div className="flex-1 flex items-center justify-center gap-2 sm:gap-3 min-w-0 max-w-md mx-1 sm:mx-2">
        <span className="text-[11px] font-mono text-amber-300 shrink-0">{formatTime(currentTime)}</span>
        <input
          type="range"
          min="0"
          max={Math.max(0.1, duration)}
          step="0.01"
          value={Math.min(currentTime, duration)}
          onChange={(e) => {
            unlockAudioOnGesture();
            setCurrentTime(parseFloat(e.target.value));
          }}
          className="w-full h-1.5 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-amber-400"
          disabled={bufferState.isBuffering}
        />
        <span className="text-[11px] font-mono text-gray-500 shrink-0">{formatTime(duration)}</span>
      </div>

      {/* Right: Desktop Zoom & Audio Status */}
      <div className="hidden lg:flex items-center gap-2 shrink-0">
        {(audioUrl || bgmUrl) && (
          <div className="flex items-center gap-1 text-[10px] font-mono px-2 py-1 rounded-lg bg-[#14161D] border border-white/10">
            {audioUrl && <span className="text-emerald-400">VO</span>}
            {audioUrl && bgmUrl && <span className="text-gray-600">+</span>}
            {bgmUrl && <span className="text-amber-300">BGM</span>}
          </div>
        )}
        <div className="flex items-center gap-1 bg-[#14161D] rounded-lg border border-white/10 px-2 py-1">
          <button
            onClick={() => setZoomLevel(Math.max(10, zoomLevel - 10))}
            className="px-1 text-gray-400 hover:text-white text-xs font-bold"
          >
            −
          </button>
          <span className="text-[11px] text-gray-400 font-mono w-12 text-center">{Math.round(zoomLevel)}px/s</span>
          <button
            onClick={() => setZoomLevel(Math.min(300, zoomLevel + 10))}
            className="px-1 text-gray-400 hover:text-white text-xs font-bold"
          >
            +
          </button>
        </div>
      </div>
    </div>
  );
};

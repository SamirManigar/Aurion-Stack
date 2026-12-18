// Synced Audio Player - Sample-accurate Web Audio API engine (VO + Auto-Ducked BGM) with HTMLAudio fallback
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTimelineStore } from '@/core/stores/useTimelineStore';
import {
  getSharedAudioContext,
  registerAudioElements,
  registerAudioEngineCallbacks,
  setAutoplayBlocked,
  unlockAudioOnGesture,
} from '@/core/utils/audioController';

const decodedBufferCache = new Map<string, AudioBuffer>();

async function loadDecodedAudio(url: string): Promise<AudioBuffer> {
  const cached = decodedBufferCache.get(url);
  if (cached) return cached;

  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} loading ${url}`);
  const arr = await res.arrayBuffer();

  const ctx = getSharedAudioContext();
  if (!ctx) throw new Error('AudioContext unavailable');
  const buf = await ctx.decodeAudioData(arr.slice(0));

  if (decodedBufferCache.size > 10) {
    const firstKey = decodedBufferCache.keys().next().value;
    if (firstKey) decodedBufferCache.delete(firstKey);
  }
  decodedBufferCache.set(url, buf);
  return buf;
}

export const SyncedAudioPlayer = () => {
  const voFallbackElRef = useRef<HTMLAudioElement | null>(null);
  const bgmFallbackElRef = useRef<HTMLAudioElement | null>(null);

  const voBufferRef = useRef<AudioBuffer | null>(null);
  const bgmBufferRef = useRef<AudioBuffer | null>(null);
  const voSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const bgmSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const voGainRef = useRef<GainNode | null>(null);
  const bgmGainRef = useRef<GainNode | null>(null);

  const startCtxTimeRef = useRef<number>(0);
  const startTimelineTimeRef = useRef<number>(0);
  const isEnginePlayingRef = useRef<boolean>(false);

  const [voFallbackUrl, setVoFallbackUrl] = useState<string | null>(null);
  const [bgmFallbackUrl, setBgmFallbackUrl] = useState<string | null>(null);

  const {
    audioUrl,
    audioDuration,
    bgmUrl,
    bgmVolume,
    captions,
    currentTime,
    isPlaying,
    playbackSpeed,
    volume,
    isMuted,
  } = useTimelineStore();

  const voFallbackMode = !!audioUrl && voFallbackUrl === audioUrl;
  const bgmFallbackMode = !!bgmUrl && bgmFallbackUrl === bgmUrl;

  const isVoiceActiveNow =
    !!audioUrl &&
    (captions.length > 0
      ? captions.some((c) => currentTime >= c.start - 0.15 && currentTime <= c.end + 0.25)
      : currentTime <= (audioDuration || 999));

  const computeGains = useCallback(
    (voiceActive: boolean) => {
      const st = useTimelineStore.getState();
      const master = st.isMuted ? 0 : Math.max(0, Math.min(1, st.volume));
      const base = Math.max(0, Math.min(1, st.bgmVolume ?? 0.22));
      const duckedBgm = voiceActive
        ? Math.min(0.85, base * 1.15)
        : Math.min(0.95, base * 1.75);
      return {
        voGain: master,
        bgmGain: Math.max(0, Math.min(1, duckedBgm * master)),
      };
    },
    []
  );

  const stopWebAudioNodes = useCallback(() => {
    try {
      voSourceRef.current?.stop();
    } catch {
      // ignore
    }
    try {
      voSourceRef.current?.disconnect();
    } catch {
      // ignore
    }
    try {
      bgmSourceRef.current?.stop();
    } catch {
      // ignore
    }
    try {
      bgmSourceRef.current?.disconnect();
    } catch {
      // ignore
    }
    voSourceRef.current = null;
    bgmSourceRef.current = null;
    isEnginePlayingRef.current = false;
  }, []);

  const startWebAudioAt = useCallback(
    (timelineTime: number) => {
      const ctx = getSharedAudioContext();
      if (!ctx) return;

      if (ctx.state === 'suspended') {
        ctx
          .resume()
          .then(() => setAutoplayBlocked(false))
          .catch(() => setAutoplayBlocked(true));
      } else {
        setAutoplayBlocked(false);
      }

      stopWebAudioNodes();

      const st = useTimelineStore.getState();
      const voiceActive =
        !!st.audioUrl &&
        (st.captions.length > 0
          ? st.captions.some((c) => timelineTime >= c.start - 0.15 && timelineTime <= c.end + 0.25)
          : timelineTime <= (st.audioDuration || 999));
      const { voGain, bgmGain } = computeGains(voiceActive);

      if (!voGainRef.current) {
        voGainRef.current = ctx.createGain();
        voGainRef.current.connect(ctx.destination);
      }
      if (!bgmGainRef.current) {
        bgmGainRef.current = ctx.createGain();
        bgmGainRef.current.connect(ctx.destination);
      }

      voGainRef.current.gain.setValueAtTime(voGain, ctx.currentTime);
      bgmGainRef.current.gain.setValueAtTime(bgmGain, ctx.currentTime);

      const rate = st.playbackSpeed || 1.0;

      if (voBufferRef.current && st.audioUrl && !voFallbackMode) {
        const buf = voBufferRef.current;
        if (timelineTime < buf.duration - 0.03) {
          const src = ctx.createBufferSource();
          src.buffer = buf;
          src.playbackRate.value = rate;
          src.connect(voGainRef.current);
          src.start(0, Math.max(0, timelineTime));
          voSourceRef.current = src;
        }
      }

      if (bgmBufferRef.current && st.bgmUrl && !bgmFallbackMode) {
        const buf = bgmBufferRef.current;
        if (buf.duration > 0.1) {
          const src = ctx.createBufferSource();
          src.buffer = buf;
          src.loop = true;
          src.playbackRate.value = rate;
          src.connect(bgmGainRef.current);
          src.start(0, Math.max(0, timelineTime % buf.duration));
          bgmSourceRef.current = src;
        }
      }

      startCtxTimeRef.current = ctx.currentTime;
      startTimelineTimeRef.current = timelineTime;
      isEnginePlayingRef.current = true;
    },
    [computeGains, stopWebAudioNodes, voFallbackMode, bgmFallbackMode]
  );

  // Global gesture unlock listener
  useEffect(() => {
    const onGesture = () => unlockAudioOnGesture();
    window.addEventListener('pointerdown', onGesture, { passive: true });
    window.addEventListener('keydown', onGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', onGesture);
      window.removeEventListener('keydown', onGesture);
    };
  }, []);

  // Register callbacks + fallback refs with synchronous audioController
  useEffect(() => {
    registerAudioElements(
      voFallbackMode ? voFallbackElRef.current : null,
      bgmFallbackMode ? bgmFallbackElRef.current : null
    );
    registerAudioEngineCallbacks({
      onGesturePlay: (t) => startWebAudioAt(t),
      onGesturePause: () => stopWebAudioNodes(),
    });
    return () => {
      registerAudioElements(null, null);
      registerAudioEngineCallbacks({});
    };
  }, [startWebAudioAt, stopWebAudioNodes, voFallbackMode, bgmFallbackMode]);

  // Decode Voiceover into Web Audio buffer when audioUrl changes
  useEffect(() => {
    let cancelled = false;
    voBufferRef.current = null;

    if (!audioUrl) {
      if (voSourceRef.current) {
        try {
          voSourceRef.current.stop();
        } catch {
          // ignore
        }
        voSourceRef.current = null;
      }
      return;
    }

    loadDecodedAudio(audioUrl)
      .then((buf) => {
        if (cancelled) return;
        voBufferRef.current = buf;
        setVoFallbackUrl(null);
        const st = useTimelineStore.getState();
        if (st.isPlaying) {
          startWebAudioAt(st.currentTime);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        console.warn('VO WebAudio decode fallback to <audio>:', err);
        setVoFallbackUrl(audioUrl);
      });

    return () => {
      cancelled = true;
    };
  }, [audioUrl, startWebAudioAt]);

  // Decode BGM into Web Audio buffer when bgmUrl changes
  useEffect(() => {
    let cancelled = false;
    bgmBufferRef.current = null;

    if (!bgmUrl) {
      if (bgmSourceRef.current) {
        try {
          bgmSourceRef.current.stop();
        } catch {
          // ignore
        }
        bgmSourceRef.current = null;
      }
      return;
    }

    loadDecodedAudio(bgmUrl)
      .then((buf) => {
        if (cancelled) return;
        bgmBufferRef.current = buf;
        setBgmFallbackUrl(null);
        const st = useTimelineStore.getState();
        if (st.isPlaying) {
          startWebAudioAt(st.currentTime);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        console.warn('BGM WebAudio decode fallback to <audio>:', err);
        setBgmFallbackUrl(bgmUrl);
      });

    return () => {
      cancelled = true;
    };
  }, [bgmUrl, startWebAudioAt]);

  // Update GainNodes & fallback volumes smoothly
  useEffect(() => {
    const ctx = getSharedAudioContext();
    const { voGain, bgmGain } = computeGains(isVoiceActiveNow);

    if (ctx) {
      if (voGainRef.current) {
        voGainRef.current.gain.setTargetAtTime(voGain, ctx.currentTime, 0.03);
      }
      if (bgmGainRef.current) {
        bgmGainRef.current.gain.setTargetAtTime(bgmGain, ctx.currentTime, 0.08);
      }
      if (voSourceRef.current) {
        voSourceRef.current.playbackRate.value = playbackSpeed;
      }
      if (bgmSourceRef.current) {
        bgmSourceRef.current.playbackRate.value = playbackSpeed;
      }
    }

    if (voFallbackElRef.current) {
      voFallbackElRef.current.volume = voGain;
      voFallbackElRef.current.muted = isMuted;
      voFallbackElRef.current.playbackRate = playbackSpeed;
    }
    if (bgmFallbackElRef.current) {
      bgmFallbackElRef.current.volume = bgmGain;
      bgmFallbackElRef.current.muted = isMuted;
      bgmFallbackElRef.current.playbackRate = playbackSpeed;
    }
  }, [volume, isMuted, bgmVolume, isVoiceActiveNow, playbackSpeed, computeGains]);

  // Play / Pause transitions
  useEffect(() => {
    if (isPlaying) {
      const t = useTimelineStore.getState().currentTime;
      if (!isEnginePlayingRef.current) {
        startWebAudioAt(t);
      }
      if (voFallbackMode && voFallbackElRef.current && audioUrl) {
        const el = voFallbackElRef.current;
        if (el.readyState >= 1) el.currentTime = t;
        el.play().catch(() => {});
      }
      if (bgmFallbackMode && bgmFallbackElRef.current && bgmUrl) {
        const el = bgmFallbackElRef.current;
        if (el.readyState >= 1 && el.duration > 0) el.currentTime = t % el.duration;
        el.play().catch(() => {});
      }
    } else {
      stopWebAudioNodes();
      if (voFallbackElRef.current && !voFallbackElRef.current.paused) voFallbackElRef.current.pause();
      if (bgmFallbackElRef.current && !bgmFallbackElRef.current.paused) bgmFallbackElRef.current.pause();
    }
  }, [isPlaying, audioUrl, bgmUrl, voFallbackMode, bgmFallbackMode, startWebAudioAt, stopWebAudioNodes]);

  // Resync on explicit Seek / Skip / Timestamp jump while playing
  useEffect(() => {
    if (!isPlaying) return;

    const ctx = getSharedAudioContext();
    if (ctx && isEnginePlayingRef.current) {
      const elapsed = (ctx.currentTime - startCtxTimeRef.current) * (playbackSpeed || 1);
      const expected = startTimelineTimeRef.current + elapsed;
      if (Math.abs(expected - currentTime) > 0.45) {
        startWebAudioAt(currentTime);
      }
    }

    if (voFallbackMode && voFallbackElRef.current && voFallbackElRef.current.readyState >= 1) {
      const drift = Math.abs(voFallbackElRef.current.currentTime - currentTime);
      if (drift > 0.45) voFallbackElRef.current.currentTime = currentTime;
    }
    if (bgmFallbackMode && bgmFallbackElRef.current && bgmFallbackElRef.current.readyState >= 1) {
      const d = bgmFallbackElRef.current.duration || 1;
      const target = currentTime % d;
      if (Math.abs(bgmFallbackElRef.current.currentTime - target) > 0.55) {
        bgmFallbackElRef.current.currentTime = target;
      }
    }
  }, [currentTime, isPlaying, playbackSpeed, voFallbackMode, bgmFallbackMode, startWebAudioAt]);

  // Cleanup on unmount
  useEffect(() => {
    return () => stopWebAudioNodes();
  }, [stopWebAudioNodes]);

  return (
    <>
      {voFallbackMode && audioUrl && (
        <audio
          key={`fb-vo-${audioUrl}`}
          ref={voFallbackElRef}
          src={audioUrl}
          preload="auto"
          playsInline
          style={{ display: 'none' }}
          onCanPlay={() => {
            const st = useTimelineStore.getState();
            if (voFallbackElRef.current && st.isPlaying) {
              voFallbackElRef.current.currentTime = st.currentTime;
              voFallbackElRef.current.play().catch(() => {});
            }
          }}
        />
      )}
      {bgmFallbackMode && bgmUrl && (
        <audio
          key={`fb-bgm-${bgmUrl}`}
          ref={bgmFallbackElRef}
          src={bgmUrl}
          preload="auto"
          loop
          playsInline
          style={{ display: 'none' }}
          onCanPlay={() => {
            const st = useTimelineStore.getState();
            if (bgmFallbackElRef.current && st.isPlaying) {
              const dur = bgmFallbackElRef.current.duration || 1;
              bgmFallbackElRef.current.currentTime = st.currentTime % dur;
              bgmFallbackElRef.current.play().catch(() => {});
            }
          }}
        />
      )}
    </>
  );
};

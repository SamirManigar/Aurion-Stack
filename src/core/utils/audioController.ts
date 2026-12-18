// Unified synchronous user-gesture audio unlocker & playback controller (Web Audio + Remotion + HTMLAudio)
import type { PlayerRef } from '@remotion/player';

type EngineCallbacks = {
  onGesturePlay?: (timelineTime: number) => void;
  onGesturePause?: () => void;
};

type AudioRefs = {
  vo: HTMLAudioElement | null;
  bgm: HTMLAudioElement | null;
};

const refs: AudioRefs = { vo: null, bgm: null };
let playerInstance: PlayerRef | null = null;
let engineCallbacks: EngineCallbacks = {};
let audioCtx: AudioContext | null = null;
let blockedListeners: Array<(blocked: boolean) => void> = [];
let isAutoplayBlocked = false;

export function getSharedAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctx && !audioCtx) {
      audioCtx = new Ctx();
    }
    return audioCtx;
  } catch {
    return null;
  }
}

export function registerAudioElements(vo: HTMLAudioElement | null, bgm: HTMLAudioElement | null) {
  refs.vo = vo;
  refs.bgm = bgm;
}

export function registerPlayerRef(player: PlayerRef | null) {
  playerInstance = player;
}

export function registerAudioEngineCallbacks(cbs: EngineCallbacks) {
  engineCallbacks = cbs;
}

export function onAudioBlockedChange(cb: (blocked: boolean) => void): () => void {
  blockedListeners.push(cb);
  cb(isAutoplayBlocked);
  return () => {
    blockedListeners = blockedListeners.filter((fn) => fn !== cb);
  };
}

export function setAutoplayBlocked(blocked: boolean) {
  if (isAutoplayBlocked !== blocked) {
    isAutoplayBlocked = blocked;
    blockedListeners.forEach((fn) => fn(blocked));
  }
}

export function unlockAudioOnGesture() {
  const ctx = getSharedAudioContext();
  if (ctx && ctx.state === 'suspended') {
    ctx
      .resume()
      .then(() => setAutoplayBlocked(false))
      .catch(() => setAutoplayBlocked(true));
  }
  if (playerInstance) {
    try {
      playerInstance.unmute();
    } catch {
      // ignore
    }
  }
}

export function triggerPlayOnGesture(
  timelineTime: number,
  voMuted: boolean,
  bgmMuted: boolean,
  masterVolume: number = 1
) {
  unlockAudioOnGesture();

  if (playerInstance) {
    try {
      if (masterVolume <= 0 || (voMuted && bgmMuted)) {
        playerInstance.mute();
      } else {
        playerInstance.unmute();
        playerInstance.setVolume(Math.max(0, Math.min(1, masterVolume)));
      }
      if (!playerInstance.isPlaying()) {
        playerInstance.play();
      }
    } catch {
      // ignore
    }
  }

  engineCallbacks.onGesturePlay?.(timelineTime);

  if (refs.vo && !voMuted && refs.vo.src) {
    const voDur = refs.vo.duration && isFinite(refs.vo.duration) ? refs.vo.duration : Infinity;
    if (timelineTime < voDur) {
      try {
        if (Math.abs(refs.vo.currentTime - timelineTime) > 0.2) {
          refs.vo.currentTime = timelineTime;
        }
        refs.vo
          .play()
          .then(() => setAutoplayBlocked(false))
          .catch((err) => {
            if (err?.name === 'NotAllowedError') setAutoplayBlocked(true);
          });
      } catch {
        // ignore
      }
    }
  }

  if (refs.bgm && !bgmMuted && refs.bgm.src) {
    const bgmDur =
      refs.bgm.duration && isFinite(refs.bgm.duration) && refs.bgm.duration > 0
        ? refs.bgm.duration
        : null;
    const target = bgmDur ? timelineTime % bgmDur : timelineTime;
    try {
      if (Math.abs(refs.bgm.currentTime - target) > 0.25) {
        refs.bgm.currentTime = target;
      }
      refs.bgm
        .play()
        .then(() => setAutoplayBlocked(false))
        .catch((err) => {
          if (err?.name === 'NotAllowedError') setAutoplayBlocked(true);
        });
    } catch {
      // ignore
    }
  }
}

export function triggerPauseOnGesture() {
  if (playerInstance && playerInstance.isPlaying()) {
    try {
      playerInstance.pause();
    } catch {
      // ignore
    }
  }
  engineCallbacks.onGesturePause?.();
  if (refs.vo && !refs.vo.paused) refs.vo.pause();
  if (refs.bgm && !refs.bgm.paused) refs.bgm.pause();
}

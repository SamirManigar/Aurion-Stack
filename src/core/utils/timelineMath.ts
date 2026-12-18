// Shared timeline duration, crossfade alignment, and Editorial Reel math helpers

export const REEL_XFADE_SEC = 0.2;

export interface MinimalClipLike {
  start: number;
  end: number;
  sourceDuration?: number;
}

/**
 * Computes effective stitched duration of sequential clips accounting for crossfade overlap.
 */
export function getEffectiveClipsDuration(
  clips: MinimalClipLike[],
  xfade: number = REEL_XFADE_SEC
): number {
  if (!Array.isArray(clips) || clips.length === 0) return 0;
  const raw = clips.reduce((sum, c) => sum + Math.max(0.4, c.end - c.start), 0);
  const overlap = Math.max(0, clips.length - 1) * Math.max(0, xfade);
  return Math.max(0.5, Number((raw - overlap).toFixed(2)));
}

/**
 * Computes cumulative start/end timestamps of each clip on the playback timeline.
 */
export function getClipTimelineRanges<T extends MinimalClipLike>(
  clips: T[],
  xfade: number = REEL_XFADE_SEC
): Array<{ clip: T; index: number; dur: number; timelineStart: number; timelineEnd: number }> {
  let cursor = 0;
  return clips.map((clip, index) => {
    const dur = Math.max(0.4, clip.end - clip.start);
    const effectiveAdvance = index < clips.length - 1 ? Math.max(0.2, dur - xfade) : dur;
    const timelineStart = Number(cursor.toFixed(3));
    const timelineEnd = Number((cursor + dur).toFixed(3));
    cursor += effectiveAdvance;
    return { clip, index, dur, timelineStart, timelineEnd };
  });
}

/**
 * Aligns a sequence of clip trims [trimStart, trimEnd] so their effective duration
 * (after crossfades) matches targetEffectiveDuration as closely as source bounds allow.
 */
export function fitClipsToTargetDuration<T extends MinimalClipLike>(
  clips: T[],
  targetEffectiveDuration: number,
  xfade: number = REEL_XFADE_SEC
): T[] {
  if (!Array.isArray(clips) || clips.length === 0 || targetEffectiveDuration <= 0.5) {
    return clips;
  }

  const desiredRawSum = targetEffectiveDuration + Math.max(0, clips.length - 1) * Math.max(0, xfade);
  const result = clips.map((c) => ({ ...c }));

  const currentRaw = () =>
    result.reduce((s, c) => s + Math.max(0.5, c.end - c.start), 0);

  let diff = desiredRawSum - currentRaw();

  // Pass 1: Proportionally trim or expand within each clip's source bounds
  if (Math.abs(diff) > 0.03) {
    const curTotal = currentRaw();
    if (diff < 0) {
      // Shrink proportionally while keeping >= 0.75s per clip
      let remainingShrink = -diff;
      for (let round = 0; round < 3 && remainingShrink > 0.02; round++) {
        const shrinkable = result.map((c) => Math.max(0, c.end - c.start - 0.75));
        const totalShrinkable = shrinkable.reduce((a, b) => a + b, 0);
        if (totalShrinkable <= 0.02) break;
        const ratio = Math.min(1, remainingShrink / totalShrinkable);
        let took = 0;
        for (let i = 0; i < result.length; i++) {
          const cut = Number((shrinkable[i] * ratio).toFixed(2));
          if (cut > 0) {
            result[i].end = Number((result[i].end - cut).toFixed(2));
            took += cut;
          }
        }
        remainingShrink = Math.max(0, remainingShrink - took);
      }
    } else {
      // Expand within available sourceDuration (or fall back to modest headroom if sourceDuration unknown)
      let remainingGrow = diff;
      for (let round = 0; round < 3 && remainingGrow > 0.02; round++) {
        const growable = result.map((c) => {
          const maxEnd = c.sourceDuration && c.sourceDuration > c.end ? c.sourceDuration : c.end;
          const tailRoom = Math.max(0, maxEnd - c.end);
          const headRoom = Math.max(0, c.start);
          return tailRoom + headRoom;
        });
        const totalGrowable = growable.reduce((a, b) => a + b, 0);
        if (totalGrowable <= 0.02) break;

        const ratio = Math.min(1, remainingGrow / totalGrowable);
        let added = 0;
        for (let i = 0; i < result.length; i++) {
          const c = result[i];
          const targetAdd = growable[i] * ratio;
          if (targetAdd <= 0) continue;
          const maxEnd = c.sourceDuration && c.sourceDuration > c.end ? c.sourceDuration : c.end;
          const tailRoom = Math.max(0, maxEnd - c.end);
          const addTail = Math.min(tailRoom, targetAdd);
          const addHead = Math.min(c.start, targetAdd - addTail);
          c.end = Number((c.end + addTail).toFixed(2));
          c.start = Number((c.start - addHead).toFixed(2));
          added += addTail + addHead;
        }
        remainingGrow = Math.max(0, remainingGrow - added);
      }
    }

    // Final sub-0.1s precision tweak on the last clip if bounds allow
    diff = desiredRawSum - currentRaw();
    if (Math.abs(diff) > 0.01 && result.length > 0 && curTotal > 0) {
      const last = result[result.length - 1];
      const maxEnd = last.sourceDuration && last.sourceDuration > 0 ? last.sourceDuration : Infinity;
      const proposedEnd = Number((last.end + diff).toFixed(2));
      if (proposedEnd >= last.start + 0.5 && proposedEnd <= maxEnd) {
        last.end = proposedEnd;
      }
    }
  }

  return result;
}

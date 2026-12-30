'use client';

import { RefObject, useCallback, useEffect, useRef, useState } from 'react';
import type { YouTubePlayer } from 'react-youtube';

const STORAGE_KEY = 'lesson-video-captions';
const PREFERRED_LANGUAGE = 'pt';

/** Undocumented-but-stable IFrame API methods used to control the captions module. */
interface CaptionsCapablePlayer {
  loadModule?: (module: string) => void;
  unloadModule?: (module: string) => void;
  getOption?: (module: string, option: string) => unknown;
  setOption?: (module: string, option: string, value: unknown) => void;
}

interface CaptionTrack {
  languageCode?: string;
}

function readPreference(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'on';
  } catch {
    return false;
  }
}

function savePreference(enabled: boolean) {
  try {
    localStorage.setItem(STORAGE_KEY, enabled ? 'on' : 'off');
  } catch {
    /* storage unavailable */
  }
}

/**
 * Captions on/off for the YouTube IFrame player.
 *
 * `cc_load_policy: 0` cannot force captions off — YouTube still honours the viewer's
 * account preference or the uploader's default. The only reliable way is unloading the
 * captions module once playback starts (the module loads lazily on play).
 */
function unrefTimer(id: ReturnType<typeof setTimeout>) {
  if (typeof id === 'object' && id !== null && 'unref' in id) {
    (id as { unref: () => void }).unref();
  }
}

export function useYouTubeCaptions(playerRef: RefObject<YouTubePlayer | null>) {
  const [enabled, setEnabled] = useState(false);
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  // Read after mount to avoid SSR hydration mismatch.
  useEffect(() => {
    setEnabled(readPreference());
    const timers = timersRef.current;
    return () => {
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
    };
  }, []);

  const apply = useCallback(
    (on: boolean) => {
      const p = playerRef.current as CaptionsCapablePlayer | null;
      if (!p) return;
      try {
        if (on) {
          p.loadModule?.('captions');
          // Track list is only available shortly after the module loads.
          const id = setTimeout(() => {
            timersRef.current.delete(id);
            try {
              const tracks = (p.getOption?.('captions', 'tracklist') ?? []) as CaptionTrack[];
              const preferred =
                tracks.find((t) => t.languageCode?.startsWith(PREFERRED_LANGUAGE)) ?? tracks[0];
              if (preferred?.languageCode) {
                p.setOption?.('captions', 'track', { languageCode: preferred.languageCode });
              }
            } catch {
              /* storage unavailable */
            }
          }, 500);
          unrefTimer(id);
          timersRef.current.add(id);
        } else {
          p.unloadModule?.('captions');
          p.unloadModule?.('cc'); // legacy (Flash-era) module name, harmless if absent
        }
      } catch {
        // player detached
      }
    },
    [playerRef],
  );

  /** Call when the player enters the "playing" state to enforce the current preference. */
  const syncOnPlay = useCallback(() => {
    if (enabledRef.current) return;
    apply(false);
    // The captions module can attach a moment after the state change.
    const id = setTimeout(() => {
      timersRef.current.delete(id);
      if (!enabledRef.current) apply(false);
    }, 600);
    unrefTimer(id);
    timersRef.current.add(id);
  }, [apply]);

  const toggle = useCallback(() => {
    const next = !enabledRef.current;
    setEnabled(next);
    savePreference(next);
    apply(next);
  }, [apply]);

  return { enabled, toggle, syncOnPlay };
}

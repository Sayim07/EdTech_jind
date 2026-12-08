import { useEffect, useRef } from 'react';

interface Options {
  enabled: boolean;
  /** Called for every recorded violation */
  onViolation: (type: string) => void;
}

/**
 * Deterrents for a proctored test. They record and discourage; no browser can fully stop cheating.
 *  - leaving the tab or window, or exiting full screen, is a violation
 *  - copy, cut, paste, right-click, print and save shortcuts are blocked (copy and paste are also recorded)
 */
export function useProctorGuards({ enabled, onViolation }: Options) {
  const cb = useRef(onViolation);
  useEffect(() => {
    cb.current = onViolation;
  });

  useEffect(() => {
    if (!enabled) return;

    let last = 0;
    const fire = (type: string) => {
      const now = Date.now();
      // One real action often fires several events (blur + hidden): count it once
      if (now - last < 1500) return;
      last = now;
      cb.current(type);
    };

    const onVisibility = () => document.hidden && fire('tab_hidden');
    const onBlur = () => fire('window_blur');
    const onFullscreen = () => !document.fullscreenElement && fire('left_fullscreen');

    const stop = (e: Event) => e.preventDefault();
    const onClipboard = (e: Event) => {
      e.preventDefault();
      fire('copy_paste');
    };
    const onKey = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      if ((mod && ['c', 'v', 'x', 'p', 's', 'u', 'a'].includes(key)) || e.key === 'F12' || e.key === 'PrintScreen') {
        e.preventDefault();
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    document.addEventListener('fullscreenchange', onFullscreen);
    document.addEventListener('contextmenu', stop);
    document.addEventListener('dragstart', stop);
    document.addEventListener('copy', onClipboard);
    document.addEventListener('cut', onClipboard);
    document.addEventListener('paste', onClipboard);
    document.addEventListener('keydown', onKey);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('fullscreenchange', onFullscreen);
      document.removeEventListener('contextmenu', stop);
      document.removeEventListener('dragstart', stop);
      document.removeEventListener('copy', onClipboard);
      document.removeEventListener('cut', onClipboard);
      document.removeEventListener('paste', onClipboard);
      document.removeEventListener('keydown', onKey);
    };
  }, [enabled]);
}

/** Draws the current camera frame to a small JPEG. */
export function captureFrame(video: HTMLVideoElement | null, width = 480): Promise<Blob | null> {
  return new Promise((resolve) => {
    if (!video || !video.videoWidth) return resolve(null);
    // A camera that has stopped only gives a black picture, which is worse than no photo
    const camera = (video.srcObject as MediaStream | null)?.getVideoTracks?.()[0];
    if (camera && camera.readyState !== 'live') return resolve(null);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = Math.round((video.videoHeight / video.videoWidth) * width);
    const ctx = canvas.getContext('2d');
    if (!ctx) return resolve(null);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.7);
  });
}

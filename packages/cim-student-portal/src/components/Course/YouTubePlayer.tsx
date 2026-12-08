import { useEffect, useRef, useState } from 'react';
import { Maximize, Minimize, Pause, Play, RotateCcw, RotateCw, Volume2, VolumeX } from 'lucide-react';

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<any> | null = null;

function loadYouTubeApi(): Promise<any> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!apiPromise) {
    apiPromise = new Promise((resolve, reject) => {
      const previous = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        previous?.();
        resolve(window.YT);
      };
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        apiPromise = null;
        reject(new Error('Could not load the video player'));
      };
      document.head.appendChild(script);
    });
  }
  return apiPromise;
}

interface Props {
  videoId: string;
  /** Resume position in seconds */
  startAt?: number;
  /** Shown drifting across the video so leaked recordings can be traced */
  watermark: string;
  onProgress?: (seconds: number) => void;
  onEnded?: () => void;
}

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

const clock = (s: number) => {
  const t = Math.max(0, Math.floor(s || 0));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(t % 60).padStart(2, '0')}`;
};

/**
 * Unlisted YouTube video inside the course, with our own controls.
 * A glass layer sits over the YouTube frame, so its title, share button, "Watch on YouTube" link and
 * right-click menu (all of which hand out the video address) cannot be reached.
 * This stops ordinary copying. Someone using browser developer tools can still find the address:
 * no web page can hide what the browser itself has to load.
 */
export default function YouTubePlayer({ videoId, startAt = 0, watermark, onProgress, onEnded }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<any>(null);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<'idle' | 'playing' | 'paused' | 'ended'>('idle');
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(0);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [full, setFull] = useState(false);

  // Keep the latest callbacks without rebuilding the player
  const progressRef = useRef(onProgress);
  const endedRef = useRef(onEnded);
  useEffect(() => {
    progressRef.current = onProgress;
    endedRef.current = onEnded;
  });

  useEffect(() => {
    let player: any;
    let tick: number | undefined;
    let saved = 0;
    let cancelled = false;
    setError('');
    setReady(false);
    setState('idle');
    setTime(0);

    loadYouTubeApi()
      .then((YT) => {
        if (cancelled || !hostRef.current) return;
        const mount = document.createElement('div');
        hostRef.current.replaceChildren(mount);

        player = new YT.Player(mount, {
          videoId,
          host: 'https://www.youtube-nocookie.com',
          width: '100%',
          height: '100%',
          playerVars: {
            controls: 0,
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
            fs: 0,
            iv_load_policy: 3,
            disablekb: 1,
            start: Math.floor(startAt),
            origin: window.location.origin,
          },
          events: {
            onReady: () => {
              playerRef.current = player;
              player.getIframe?.()?.setAttribute('tabindex', '-1');
              setReady(true);
              setLength(player.getDuration?.() || 0);
              tick = window.setInterval(() => {
                const t = player.getCurrentTime?.();
                if (typeof t !== 'number') return;
                setTime(t);
                setLength(player.getDuration?.() || 0);
                if (player.getPlayerState?.() === YT.PlayerState.PLAYING && Date.now() - saved > 5000) {
                  saved = Date.now();
                  progressRef.current?.(t);
                }
              }, 500);
            },
            onStateChange: (e: any) => {
              if (e.data === YT.PlayerState.PLAYING) setState('playing');
              if (e.data === YT.PlayerState.PAUSED) {
                setState('paused');
                progressRef.current?.(player.getCurrentTime?.() || 0);
              }
              if (e.data === YT.PlayerState.ENDED) {
                setState('ended');
                endedRef.current?.();
              }
            },
            onError: () => setError('This video could not be played. Please try again later.'),
          },
        });
      })
      .catch((e) => !cancelled && setError(e.message));

    return () => {
      cancelled = true;
      window.clearInterval(tick);
      playerRef.current = null;
      try {
        const t = player?.getCurrentTime?.();
        if (typeof t === 'number' && t > 1) progressRef.current?.(t);
        player?.destroy?.();
      } catch {
        /* player already gone */
      }
    };
    // startAt is only read when the video first loads
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId]);

  useEffect(() => {
    const change = () => setFull(document.fullscreenElement === boxRef.current);
    document.addEventListener('fullscreenchange', change);
    return () => document.removeEventListener('fullscreenchange', change);
  }, []);

  const toggle = () => {
    const p = playerRef.current;
    if (!p) return;
    if (state === 'playing') p.pauseVideo();
    else p.playVideo();
  };
  const seek = (to: number) => {
    playerRef.current?.seekTo(Math.min(Math.max(0, to), length || to), true);
    setTime(to);
  };
  const toggleMute = () => {
    const p = playerRef.current;
    if (!p) return;
    if (muted) p.unMute();
    else p.mute();
    setMuted(!muted);
  };
  const nextSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
    playerRef.current?.setPlaybackRate(next);
    setSpeed(next);
  };
  // Full screen on our own box, so the watermark and the glass layer stay on top
  const toggleFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void boxRef.current?.requestFullscreen?.();
  };

  const button = 'flex h-10 min-w-10 items-center justify-center rounded-md px-2 text-white hover:bg-white/15 disabled:opacity-50';

  return (
    <div
      ref={boxRef}
      className="flex w-full select-none flex-col overflow-hidden rounded-lg bg-black"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className={full ? 'relative min-h-0 flex-1' : 'relative aspect-video w-full'}>
        <div ref={hostRef} className="pointer-events-none absolute inset-0 [&_iframe]:h-full [&_iframe]:w-full" />

        {/* Glass layer: every tap lands here, never on YouTube. Covers the picture when not playing. */}
        <button
          type="button"
          aria-label={state === 'playing' ? 'Pause video' : 'Play video'}
          onClick={toggle}
          disabled={!ready}
          className={`absolute inset-0 flex items-center justify-center ${state === 'playing' ? '' : 'bg-black'}`}
        >
          {state !== 'playing' && (
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white/90 text-black">
              {state === 'ended' ? <RotateCcw className="h-7 w-7" /> : <Play className="ml-1 h-7 w-7" />}
            </span>
          )}
        </button>

        {/* Moving watermark */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <span className="watermark-drift absolute whitespace-nowrap text-xs font-semibold text-white/50 [text-shadow:0_0_3px_rgba(0,0,0,0.8)] sm:text-sm">
            {watermark}
          </span>
        </div>

        {error && (
          <div role="alert" className="absolute inset-0 flex items-center justify-center bg-black p-6 text-center text-sm text-white">
            {error}
          </div>
        )}
      </div>

      <div className="px-2 pb-1 pt-1">
        <input
          type="range"
          aria-label="Video position"
          min={0}
          max={Math.max(1, Math.floor(length))}
          value={Math.floor(time)}
          disabled={!ready}
          onChange={(e) => seek(Number(e.target.value))}
          className="h-5 w-full accent-white"
        />
        <div className="flex items-center gap-1 text-xs text-white">
          <button type="button" className={button} onClick={toggle} disabled={!ready} aria-label={state === 'playing' ? 'Pause' : 'Play'}>
            {state === 'playing' ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
          </button>
          <button type="button" className={button} onClick={() => seek(time - 10)} disabled={!ready} aria-label="Back 10 seconds">
            <RotateCcw className="h-5 w-5" />
          </button>
          <button type="button" className={button} onClick={() => seek(time + 10)} disabled={!ready} aria-label="Forward 10 seconds">
            <RotateCw className="h-5 w-5" />
          </button>
          <span className="ml-1 tabular-nums">
            {clock(time)} / {clock(length)}
          </span>
          <button type="button" className={`${button} ml-auto font-semibold`} onClick={nextSpeed} disabled={!ready} aria-label="Playback speed">
            {speed}x
          </button>
          <button type="button" className={button} onClick={toggleMute} disabled={!ready} aria-label={muted ? 'Unmute' : 'Mute'}>
            {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </button>
          <button type="button" className={button} onClick={toggleFull} disabled={!ready} aria-label={full ? 'Exit full screen' : 'Full screen'}>
            {full ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}
          </button>
        </div>
      </div>
    </div>
  );
}

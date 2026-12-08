import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, IdCard, RefreshCw, ShieldCheck } from 'lucide-react';
import { Button } from 'cim-atoms';
import { useAuthStore } from '@/store/auth';
import { isLocal } from 'cim-cloud';
import { uploadProctorPhoto } from '@/lib/shop';
import { captureFrame } from './useProctorGuards';
import { enterFullscreen, exitFullscreen } from '@/lib/fullscreen';

export interface SetupResult {
  stream: MediaStream | null;
  selfiePath?: string;
  idPath?: string;
  devBypass?: boolean;
}

interface Props {
  testId: string;
  /** Resuming an attempt that was already identity-checked: only the camera is needed */
  resume: boolean;
  /** Also take a photo of the student's ID card (set per test by the admin) */
  requireId: boolean;
  onReady: (result: SetupResult) => Promise<void>;
  onCancel: () => void;
}

type Shot = { blob: Blob; url: string };

/**
 * Before a proctored test: consent, camera, a selfie and a photo of the student's ID card.
 * The photos go to private storage and are only seen by staff reviewing the attempt.
 */
export default function ProctorSetup({ testId, resume, requireId, onReady, onCancel }: Props) {
  const user = useAuthStore((s) => s.user)!;
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [consent, setConsent] = useState(false);
  const [camera, setCamera] = useState<'idle' | 'asking' | 'on' | 'failed'>('idle');
  const [selfie, setSelfie] = useState<Shot | null>(null);
  const [idShot, setIdShot] = useState<Shot | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  // Release the camera if the student leaves this screen without starting
  useEffect(() => () => stopStream(), [stopStream]);

  const startCamera = async () => {
    setError('');
    setCamera('asking');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 } }, audio: false });
      streamRef.current = stream;
      setCamera('on');
      // The video element exists once camera === 'on'
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      });
    } catch {
      setCamera('failed');
    }
  };

  const take = async (set: (s: Shot | null) => void) => {
    const blob = await captureFrame(videoRef.current);
    if (!blob) return setError('The camera is not ready yet. Wait a second and try again.');
    set({ blob, url: URL.createObjectURL(blob) });
  };

  const begin = async (bypass = false) => {
    setError('');
    setBusy(true);
    // Full screen must be requested straight from the click
    void enterFullscreen();
    try {
      let selfiePath: string | undefined;
      let idPath: string | undefined;
      if (!resume && !bypass && selfie && (!requireId || idShot)) {
        const folder = `proctoring/${user.id}/pre-${testId}`;
        selfiePath = await uploadProctorPhoto(`${folder}/selfie-${Date.now()}.jpg`, selfie.blob);
        if (requireId && idShot) idPath = await uploadProctorPhoto(`${folder}/id-${Date.now()}.jpg`, idShot.blob);
      }
      // This screen closes as soon as the test starts, and must not take the camera with it:
      // from here it belongs to the test, which switches it off at submission
      const stream = streamRef.current;
      streamRef.current = null;
      try {
        await onReady({ stream: bypass ? null : stream, selfiePath, idPath, devBypass: bypass || undefined });
      } catch (e) {
        streamRef.current = stream;
        throw e;
      }
    } catch (e) {
      setError(e instanceof Error ? e.message.replace(/^[A-Za-z/-]+: /, '') : 'Could not start the test.');
      void exitFullscreen();
      setBusy(false);
    }
  };

  const ready = consent && camera === 'on' && (resume || (selfie && (!requireId || idShot)));

  return (
    <div className="mx-auto w-full max-w-2xl">
      <h2 className="flex items-center gap-2 text-xl font-bold">
        <ShieldCheck className="h-6 w-6 text-primary" /> Proctoring check
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {resume ? 'Turn the camera back on to continue your test.' : 'A few quick steps before the test starts.'}
      </p>

      <section className="mt-5 rounded-lg border border-border bg-card p-5">
        <label className="flex cursor-pointer items-start gap-3">
          <input type="checkbox" className="mt-1 h-5 w-5" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span className="text-sm leading-relaxed">
            <strong>1. I agree.</strong> My camera will take still photos (no video, no sound) before and during the test. Tab switches and leaving
            full screen are recorded. The photos are used only to check this attempt and are deleted after 14 days. If I am under 18, my parent or
            guardian agrees too.
          </span>
        </label>
      </section>

      <p className="mt-2 text-xs text-muted-foreground">
        Details:{' '}
        <a href="/exam-policy" target="_blank" rel="noopener" className="font-medium text-primary underline underline-offset-2">
          Tests and proctoring
        </a>
      </p>

      <section className="mt-4 rounded-lg border border-border bg-card p-5">
        <p className="font-semibold">2. Turn on the camera</p>

        {camera === 'idle' && (
          <Button className="mt-3 h-11" disabled={!consent} onClick={startCamera}>
            <Camera /> Allow camera
          </Button>
        )}
        {camera === 'asking' && <p className="mt-3 text-sm text-muted-foreground">Waiting for your permission…</p>}
        {camera === 'failed' && (
          <div className="mt-3">
            <p role="alert" className="text-sm text-destructive">
              The camera could not be turned on. Allow camera access for this site in your browser settings, make sure no other app is using it, then try again.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="outline" className="h-11" onClick={startCamera}>
                <RefreshCw /> Try again
              </Button>
              {isLocal && (
                <Button variant="ghost" className="h-11" disabled={busy} onClick={() => begin(true)}>
                  Skip camera (local testing only)
                </Button>
              )}
            </div>
          </div>
        )}

        {camera === 'on' && (
          <div className="mt-3">
            <video ref={videoRef} muted playsInline className="aspect-[4/3] w-full max-w-sm -scale-x-100 rounded-lg bg-black object-cover" />
            <p className="mt-2 text-xs text-muted-foreground">Make sure your face is clearly visible and the room is well lit.</p>
          </div>
        )}
      </section>

      {!resume && (
        <section className="mt-4 rounded-lg border border-border bg-card p-5">
          <p className="font-semibold">{requireId ? '3. Selfie and ID card' : '3. Selfie'}</p>
          <div className={`mt-3 grid gap-4 ${requireId ? 'sm:grid-cols-2' : 'max-w-xs'}`}>
            {[
              { label: 'Selfie', shot: selfie, set: setSelfie, icon: Camera, hint: 'Look at the camera.' },
              { label: 'ID card', shot: idShot, set: setIdShot, icon: IdCard, hint: 'Hold your school or government ID card (front) next to your face.' },
            ]
              .filter((x) => requireId || x.label !== 'ID card')
              .map(({ label, shot, set, icon: Icon, hint }) => (
              <div key={label}>
                <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-lg border border-dashed border-border bg-muted">
                  {shot ? <img src={shot.url} alt={`${label} preview`} className="h-full w-full object-cover" /> : <Icon className="h-8 w-8 text-muted-foreground" />}
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>
                <Button
                  type="button"
                  variant={shot ? 'outline' : 'default'}
                  className="mt-2 h-10 w-full"
                  disabled={camera !== 'on'}
                  onClick={() => take(set)}
                >
                  {shot ? (
                    <>
                      <RefreshCw /> Retake {label.toLowerCase()}
                    </>
                  ) : (
                    <>Take {label.toLowerCase()}</>
                  )}
                </Button>
                {shot && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-success">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Captured
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {error && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="mt-6 flex flex-wrap gap-3">
        <Button className="h-12 px-8 text-base font-semibold" disabled={!ready} loading={busy} onClick={() => begin(false)}>
          Start test in full screen
        </Button>
        <Button variant="outline" className="h-12" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

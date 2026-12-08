import { useCallback, useEffect, useState } from 'react';
import { useBlocker } from 'react-router';
import { toast } from 'sonner';
import { enterFullscreen } from '@/lib/fullscreen';

const outsideFullscreen = () => Boolean(document.fullscreenEnabled) && !document.fullscreenElement;

/**
 * Holds a student on a running test until it is submitted: the site's menus are hidden, the Back
 * button and links do nothing, closing the tab asks first, and full screen is asked for again if
 * it is left. No website can stop someone pressing the home button or ending the browser.
 * iPhones have no full screen for web pages, so there only the rest applies.
 */
export function useExamLock(active: boolean) {
  const [outside, setOutside] = useState(false);

  const blocker = useBlocker(({ currentLocation, nextLocation }) => active && currentLocation.pathname !== nextLocation.pathname);
  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    toast.error('Submit the test before leaving it.');
    blocker.reset();
  }, [blocker]);

  useEffect(() => {
    if (!active) return;
    const check = () => setOutside(outsideFullscreen());
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    check();
    document.documentElement.classList.add('exam-lock');
    document.addEventListener('fullscreenchange', check);
    window.addEventListener('beforeunload', warn);
    return () => {
      document.documentElement.classList.remove('exam-lock');
      document.removeEventListener('fullscreenchange', check);
      window.removeEventListener('beforeunload', warn);
    };
  }, [active]);

  // A browser that refuses full screen must not leave a student stuck behind the cover
  const goFullscreen = useCallback(() => void enterFullscreen().then(() => document.fullscreenElement || setOutside(false)), []);
  return { outside: active && outside, goFullscreen };
}

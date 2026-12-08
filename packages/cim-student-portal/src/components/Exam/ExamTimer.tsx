import { useEffect, useState } from 'react';
import { useTimer } from 'react-timer-hook';
import clsx from 'clsx';
import { Clock } from 'lucide-react';

const pad = (n: number) => String(n).padStart(2, '0');

interface Props {
  /** Test length in minutes */
  time: number;
  /** Stops the clock once the test has been submitted */
  paused: boolean;
  onExpire: () => void;
}

export default function ExamTimer({ time, paused, onExpire }: Props) {
  // Fixed at first render so re-renders never move the deadline
  const [expiryTimestamp] = useState(() => new Date(Date.now() + time * 60000));

  const { minutes, seconds, totalSeconds, pause } = useTimer({
    autoStart: true,
    expiryTimestamp,
    onExpire,
  });

  useEffect(() => {
    if (paused) pause();
  }, [paused, pause]);

  const low = !paused && totalSeconds <= 60;

  return (
    <div
      role="timer"
      aria-label="Time remaining"
      className={clsx(
        'inline-flex items-center gap-2 rounded-md border px-3 h-10 font-mono text-lg font-bold tabular-nums',
        low
          ? 'border-destructive text-destructive bg-destructive/10'
          : 'border-border bg-card text-foreground',
      )}
    >
      <Clock className="w-4 h-4" aria-hidden="true" />
      {pad(minutes)}:{pad(seconds)}
    </div>
  );
}

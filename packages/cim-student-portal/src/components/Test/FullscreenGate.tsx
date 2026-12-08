import { AlertTriangle } from 'lucide-react';
import { Button } from 'cim-atoms';

/** Covers a running test while it is not in full screen. */
export default function FullscreenGate({ onReturn }: { onReturn: () => void }) {
  return (
    <div role="alertdialog" aria-label="Return to full screen" className="fixed inset-0 z-[60] flex items-center justify-center bg-background p-6 text-center">
      <div className="max-w-sm">
        <AlertTriangle className="mx-auto h-10 w-10 text-destructive" />
        <h2 className="mt-3 text-xl font-bold">Return to full screen</h2>
        <p className="mt-2 text-sm text-muted-foreground">The test continues in full screen only, until you submit it. The timer is still running.</p>
        <Button className="mt-5 h-12 px-8 font-semibold" onClick={onReturn}>
          Go full screen
        </Button>
      </div>
    </div>
  );
}

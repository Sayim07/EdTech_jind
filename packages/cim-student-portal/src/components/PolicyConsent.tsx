import { Link } from 'react-router';

const linkClass = 'font-medium text-primary underline underline-offset-2';

/** "By doing this you agree to…", opening in a new tab so nothing typed is lost. */
export function PolicyConsent({ action, refunds }: { action: string; refunds?: boolean }) {
  return (
    <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
      By {action} you agree to the{' '}
      <Link to="/terms" target="_blank" className={linkClass}>
        Terms of service
      </Link>
      {refunds ? ', the ' : ' and the '}
      <Link to="/privacy" target="_blank" className={linkClass}>
        Privacy policy
      </Link>
      {refunds && (
        <>
          {' '}
          and the{' '}
          <Link to="/refund-policy" target="_blank" className={linkClass}>
            Refund policy
          </Link>
        </>
      )}
      . If you are under 18, a parent or guardian must agree too.
    </p>
  );
}

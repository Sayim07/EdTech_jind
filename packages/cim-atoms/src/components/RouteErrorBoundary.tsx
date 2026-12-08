import { isRouteErrorResponse, useRouteError } from 'react-router';
import { Button } from './ui/button';

function isChunkLoadError(error: unknown) {
  const message = String(
    error instanceof Error ? error.message : (error ?? ''),
  );
  return (
    message.includes('Failed to fetch dynamically imported module') ||
    message.includes('Importing a module script failed') ||
    message.includes('error loading dynamically imported module') ||
    message.includes('Loading chunk')
  );
}

/**
 * Catches React Router lazy-load failures after a deploy (stale chunk URLs).
 * Reloads once so the browser picks up the new index/assets.
 */
export default function RouteErrorBoundary() {
  const error = useRouteError();

  if (isChunkLoadError(error) || isChunkLoadError((error as { message?: string })?.message)) {
    const key = 'cimindia:chunk-reload';
    if (!sessionStorage.getItem(key)) {
      sessionStorage.setItem(key, '1');
      window.location.reload();
      return (
        <div className="p-8 text-center text-muted-foreground">
          Updating app…
        </div>
      );
    }
  }

  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : 'Something went wrong';

  return (
    <div className="max-w-lg mx-auto p-8 text-center">
      <h1 className="text-xl font-bold mb-2">Unexpected Application Error</h1>
      <p className="text-sm text-muted-foreground mb-4 break-words">{message}</p>
      <Button
        onClick={() => {
          sessionStorage.removeItem('cimindia:chunk-reload');
          window.location.href = '/';
        }}
      >
        Go home
      </Button>
    </div>
  );
}

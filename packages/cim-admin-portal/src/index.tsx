import React, { PropsWithChildren, useEffect } from 'react';
import ReactDOM from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'cim-atoms';

import routes from './routes';
import './styles/main.css';
import 'katex/dist/katex.min.css';
import { useAuthStore } from './store/auth';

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

function reloadOnceForStaleChunk() {
  const key = 'cimindia:chunk-reload';
  if (sessionStorage.getItem(key)) return;
  sessionStorage.setItem(key, '1');
  window.location.reload();
}

window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  reloadOnceForStaleChunk();
});

window.addEventListener('unhandledrejection', (event) => {
  if (!isChunkLoadError(event.reason)) return;
  event.preventDefault();
  reloadOnceForStaleChunk();
});

const queryClient = new QueryClient();

const AuthWrapper = ({ children }: PropsWithChildren) => {
  const { initAuth } = useAuthStore();

  useEffect(() => {
    initAuth();
  }, [initAuth]);

  return children;
};


const rootEl = document.getElementById('root');
if (rootEl) {
  const root = ReactDOM.createRoot(rootEl);
  root.render(
    <React.StrictMode>
      <AuthWrapper>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={routes} />
          <Toaster />
        </QueryClientProvider>
      </AuthWrapper>
    </React.StrictMode>
  );
}

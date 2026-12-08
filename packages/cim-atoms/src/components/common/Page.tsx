import { PropsWithChildren, Suspense } from 'react';

export default function Page({ children }: PropsWithChildren) {
  return <Suspense fallback={<p>Loading profile...</p>}>{children}</Suspense>;
}

import { Outlet } from 'react-router';
import { Header } from '../components/Header';

/** Wide layout for the course player, with no bottom navigation. */
export default function LearnLayout() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <Header />
      <main className="pt-[calc(3.5rem+var(--sat))] pb-10 md:pt-[calc(4rem+var(--sat))]">
        <Outlet />
      </main>
    </div>
  );
}

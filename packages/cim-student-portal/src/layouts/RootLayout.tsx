import { Outlet } from 'react-router';
import { Header } from '../components/Header';
import { MobileBottomNav } from '../components/MobileBottomNav';
import { SiteFooter } from '../components/SiteFooter';

function RootLayout() {
  return (
    <div className="min-h-dvh flex flex-col bg-background text-foreground">
      <Header />

      {/* Top padding matches the header height; bottom padding clears the phone nav bar */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-[calc(3.5rem+var(--sat))] md:pt-[calc(4rem+var(--sat))] pb-8">
        <Outlet />
      </main>

      <SiteFooter />

      <MobileBottomNav />
    </div>
  );
}

export default RootLayout;

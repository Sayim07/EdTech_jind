import { HomeHero } from '../components/Home/HomeHero';
import { Banners, NoticeLine } from '../components/Home/Banners';
import { AppSection, Features, FreeZone, Goals, JoinCall, TestExperience } from '../components/Home/MoreSections';
import { ContinueBanner, HowItWorks, ProductRails, StatsStrip } from '../components/Home/HomeSections';
import { StudentDashboardWidget } from '../components/Home/StudentDashboardWidget';
import { PracticeBrowser } from '../components/Home/PracticeBrowser';
import AboutSection from '../components/Home/AboutSection';
import { FaqSection } from '../components/Home/FaqSection';
import { VisitSection } from '../components/Home/VisitSection';
import { ContactSection } from '@/components/Footer';

function Home() {
  return (
    <>
      <NoticeLine />
      <Banners />
      <HomeHero />
      <ContinueBanner />
      <StudentDashboardWidget />
      <StatsStrip />
      <FreeZone />
      <ProductRails />
      <PracticeBrowser />
      <Features />
      <Goals />
      <TestExperience />
      <AppSection />
      <HowItWorks />
      <AboutSection />
      <FaqSection />
      <JoinCall />
      <VisitSection />
      <ContactSection />
    </>
  );
}

export default Home;

import { Banners, NoticeLine } from '../components/Home/Banners';
import { ContinueBanner, ProductRails } from '../components/Home/HomeSections';
import { StudentDashboardWidget } from '../components/Home/StudentDashboardWidget';
import { PracticeBrowser } from '../components/Home/PracticeBrowser';
import { AdmissionSteps, LandingHero, Leadership, ProgrammeDirectory, StudyOnline, VerifyBox } from '../components/Home/Landing';
import { FaqSection } from '../components/Home/FaqSection';
import { ContactSection } from '@/components/Footer';

const wrap = 'mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8';

function Home() {
  return (
    <>
      <div className={wrap}>
        <NoticeLine />
        <Banners />
        <ContinueBanner />
      </div>
      <LandingHero />
      <div className={wrap}>
        <StudentDashboardWidget />
      </div>
      <ProgrammeDirectory />
      <StudyOnline />
      <div className={wrap}>
        <ProductRails />
        <PracticeBrowser />
      </div>
      <AdmissionSteps />
      <Leadership />
      <div className={wrap}>
        <VerifyBox />
        <FaqSection />
        <ContactSection />
      </div>
    </>
  );
}

export default Home;

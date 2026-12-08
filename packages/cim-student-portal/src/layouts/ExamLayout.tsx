import { Outlet } from 'react-router';
import { Header } from '../components/Header';

function ExamLayout() {
  return (
    <div>
      <Header />

      <main className="pt-[80px]">
        <Outlet />
      </main>

    </div>
  );
}

export default ExamLayout;

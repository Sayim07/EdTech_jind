import { createElement, lazy } from 'react';
import { Navigate, createBrowserRouter } from 'react-router';
import { RouteErrorBoundary } from 'cim-atoms';

import AdminLayout from './layouts/AdminLayout';
import Subjects from './pages/admin/Subjects';
import Dashboard from './pages/admin/Dashboard';
import Login from './pages/Login';
import { PANELS } from './lib/panel';

const ReviewQuestions = lazy(() => import('./pages/admin/ReviewQuestions'));
const QuestionPage = lazy(() => import('./pages/admin/Question'));
const Chapters = lazy(() => import('./pages/admin/Chapters'));
const Topics = lazy(() => import('./pages/admin/Topics'));
const Questions = lazy(() => import('./pages/admin/Questions'));
const Users = lazy(() => import('./pages/admin/Users'));
const Courses = lazy(() => import('./pages/admin/courses/Courses'));
const CourseEditor = lazy(() => import('./pages/admin/courses/CourseEditor'));
const Students = lazy(() => import('./pages/admin/Students'));
const Submissions = lazy(() => import('./pages/admin/Submissions'));
const Applications = lazy(() => import('./pages/admin/Applications'));
const Enquiries = lazy(() => import('./pages/admin/Enquiries'));
const Payments = lazy(() => import('./pages/admin/Payments'));
const Unmapped = lazy(() => import('./pages/admin/Unmapped'));
const SeriesList = lazy(() => import('./pages/admin/series/SeriesList'));
const SeriesEditor = lazy(() => import('./pages/admin/series/SeriesEditor'));
const Bundles = lazy(() => import('./pages/admin/Bundles'));
const Coupons = lazy(() => import('./pages/admin/Coupons'));
const Proctoring = lazy(() => import('./pages/admin/Proctoring'));
const System = lazy(() => import('./pages/admin/System'));
const Feedbacks = lazy(() => import('./pages/admin/Feedbacks'));
const Website = lazy(() => import('./pages/admin/Website'));

const records = () => import('./pages/admin/school/records');
const school = () => import('./pages/admin/school/pages');
const Announcements = lazy(() => records().then((m) => ({ default: m.Announcements })));
const LiveClasses = lazy(() => records().then((m) => ({ default: m.LiveClasses })));
const Papers = lazy(() => records().then((m) => ({ default: m.Papers })));
const Fees = lazy(() => records().then((m) => ({ default: m.Fees })));
const Chat = lazy(() => school().then((m) => ({ default: m.Chat })));
const Invoice = lazy(() => school().then((m) => ({ default: m.Invoice })));
const StudentDetail = lazy(() => school().then((m) => ({ default: m.StudentDetail })));
const Batches = lazy(() => import('./pages/admin/school/Batches'));
const BulkUpload = lazy(() => import('./pages/admin/school/BulkUpload'));
const Settings = lazy(() => import('./pages/admin/school/Settings'));

const topicRoutes = {
  path: ':chapter',
  children: [
    { index: true, Component: Topics },
    { path: ':topic', Component: Questions },
  ],
};

const adminChildren = [
  { index: true, Component: Dashboard },
  { path: 'question-bank', Component: Subjects },
  { path: 'question-bank/unmapped', Component: Unmapped },
  { path: 'courses', Component: Courses },
  { path: 'courses/new', Component: CourseEditor },
  { path: 'courses/:courseId', Component: CourseEditor },
  { path: 'students', Component: Students },
  { path: 'students/:studentId', Component: StudentDetail },
  { path: 'chat', Component: Chat },
  { path: 'announcements', Component: Announcements },
  { path: 'live-classes', Component: LiveClasses },
  { path: 'batches', Component: Batches },
  { path: 'papers', Component: Papers },
  { path: 'fees', Component: Fees },
  { path: 'invoices/:orderId', Component: Invoice },
  { path: 'upload', Component: BulkUpload },
  { path: 'settings', Component: Settings },
  { path: 'website', Component: Website },
  { path: 'submissions', Component: Submissions },
  { path: 'applications', Component: Applications },
  { path: 'enquiries', Component: Enquiries },
  { path: 'messages', Component: Enquiries },
  { path: 'payments', Component: Payments },
  { path: 'test-series', Component: SeriesList },
  { path: 'test-series/new', Component: SeriesEditor },
  { path: 'test-series/:seriesId', Component: SeriesEditor },
  { path: 'bundles', Component: Bundles },
  { path: 'coupons', Component: Coupons },
  { path: 'proctoring', Component: Proctoring },
  { path: 'users', Component: Users },
  { path: 'feedbacks', Component: Feedbacks },
  { path: 'review', Component: ReviewQuestions },
  { path: 'system', Component: System },
  { path: 'questions/:questionId', Component: QuestionPage },
  {
    path: ':subject',
    children: [{ index: true, Component: Chapters }, topicRoutes],
  },
];

const routes = createBrowserRouter([
  // Sign-in pages. A static path ranks above the dynamic ":subject" route.
  ...PANELS.map((panel) => ({
    path: `/${panel}/login`,
    Component: Login,
    errorElement: createElement(RouteErrorBoundary),
  })),
  ...PANELS.map((panel) => ({
    path: `/${panel}`,
    Component: AdminLayout,
    errorElement: createElement(RouteErrorBoundary),
    children: adminChildren,
  })),
  { path: '/login', element: createElement(Navigate, { to: '/admin/login', replace: true }) },
  { path: '*', element: createElement(Navigate, { to: '/admin', replace: true }) },
]);

export default routes;

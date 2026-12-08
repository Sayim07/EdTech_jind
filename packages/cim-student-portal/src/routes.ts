import { createElement, lazy } from 'react';
import { Navigate, createBrowserRouter, redirect } from 'react-router';
import { RouteErrorBoundary } from 'cim-atoms';

import RootLayout from './layouts/RootLayout';
import AuthLayout from './layouts/AuthLayout';
import RequireAuth from './components/RequireAuth';
import LegacyRedirect from './components/LegacyRedirect';
import LearnLayout from './layouts/LearnLayout';
import Home from './pages/Home';
import { POLICIES } from './lib/policyList';

const Exam = lazy(() => import('./pages/exam/Exam'));
const History = lazy(() => import('./pages/profile/History'));
const ResultDetail = lazy(() => import('./pages/profile/ResultDetail'));
const WrongAnswers = lazy(() => import('./pages/profile/WrongAnswers'));
const Profile = lazy(() => import('./pages/profile/Profile'));
const StudentLogin = lazy(() => import('./pages/auth/StudentLogin'));
const StudentSignUp = lazy(() => import('./pages/auth/StudentSignUp'));
const ResetPassword = lazy(() => import('./pages/auth/ResetPassword'));
const CourseDetail = lazy(() => import('./pages/courses/CourseDetail'));
const Legal = lazy(() => import('./pages/legal/Legal'));
const Explore = lazy(() => import('./pages/shop/Explore'));
const SeriesDetail = lazy(() => import('./pages/shop/SeriesDetail'));
const BundleDetail = lazy(() => import('./pages/shop/BundleDetail'));
const Checkout = lazy(() => import('./pages/shop/Checkout'));
const Library = lazy(() => import('./pages/shop/Library'));
const TestPage = lazy(() => import('./pages/test/TestPage'));
const TestReportPage = lazy(() => import('./pages/test/TestReportPage'));
const Learn = lazy(() => import('./pages/learn/Learn'));
const EmbedSlides = lazy(() => import('./pages/learn/EmbedSlides'));

const school = () => import('./pages/school/pages');
const Chat = lazy(() => school().then((m) => ({ default: m.Chat })));
const Classes = lazy(() => school().then((m) => ({ default: m.Classes })));
const MyProgress = lazy(() => school().then((m) => ({ default: m.MyProgress })));
const Invoice = lazy(() => school().then((m) => ({ default: m.Invoice })));
const Papers = lazy(() => school().then((m) => ({ default: m.Papers })));
const Account = lazy(() => import('./pages/account/Account'));
const Apply = lazy(() => import('./pages/public/Apply'));
const Programmes = lazy(() => import('./pages/public/Programmes'));
const GetTheApp = lazy(() => import('./pages/public/GetTheApp'));
const verify = () => import('./pages/public/Verify');
const VerifyCertificate = lazy(() => verify().then((m) => ({ default: m.VerifyCertificate })));
const VerifyEmail = lazy(() => verify().then((m) => ({ default: m.VerifyEmail })));

// Addresses used before everything signed-in moved under /student
const MOVED = [
  '/library',
  '/profile',
  '/history/*',
  '/checkout/*',
  '/test-report/*',
  '/learn/*',
  '/test/*',
];

const routes = createBrowserRouter([
  // Login and sign-up have no site header
  {
    Component: AuthLayout,
    errorElement: createElement(RouteErrorBoundary),
    children: [
      { path: '/login', Component: StudentLogin },
      { path: '/student/sign-up', Component: StudentSignUp },
      { path: '/student/reset-password', Component: ResetPassword },
    ],
  },
  // Short aliases
  // Older login addresses
  ...['/student/login', '/signin', '/sign-in', '/forgot-password', '/reset-password'].map((path) => ({ path, loader: ({ request }: { request: Request }) => redirect(`/login${new URL(request.url).search}`) })),
  { path: '/dashboard', element: createElement(Navigate, { to: '/student/library', replace: true }) },
  { path: '/sign-up', element: createElement(Navigate, { to: '/student/sign-up', replace: true }) },
  { path: '/signup', element: createElement(Navigate, { to: '/student/sign-up', replace: true }) },
  { path: '/app', element: createElement(Navigate, { to: '/get-app', replace: true }) },
  { path: '/my-courses', element: createElement(Navigate, { to: '/student/library', replace: true }) },
  ...Object.entries({ '/all-courses': '/programmes', '/admission-form': '/apply', '/about-us': '/', '/contact-us': '/', '/blogs': '/' }).map(([path, to]) => ({ path, element: createElement(Navigate, { to, replace: true }) })),
  ...MOVED.map((path) => ({ path, Component: LegacyRedirect })),

  // Timed tests run on their own full-screen page
  {
    Component: RequireAuth,
    errorElement: createElement(RouteErrorBoundary),
    children: [
      { path: '/student/test/:seriesId/:testId', Component: TestPage },
      { path: '/embed/slides/:courseId/:lessonId', Component: EmbedSlides },
    ],
  },

  // Course player: wide layout, login required
  {
    Component: RequireAuth,
    errorElement: createElement(RouteErrorBoundary),
    children: [
      {
        Component: LearnLayout,
        children: [
          { path: '/student/learn/:courseId', Component: Learn },
          { path: '/student/learn/:courseId/:lessonId', Component: Learn },
        ],
      },
    ],
  },

  // The public website, plus the student's pages
  {
    path: '/',
    Component: RootLayout,
    errorElement: createElement(RouteErrorBoundary),
    children: [
      {
        index: true,
        Component: Home,
      },
      { path: 'get-app', Component: GetTheApp },
      { path: 'programmes', Component: Programmes },
      { path: 'apply', Component: Apply },
      { path: 'policies', Component: Legal },
      ...POLICIES.map(({ path }) => ({ path: path.slice(1), Component: Legal })),
      { path: 'verify/:code', Component: VerifyCertificate },
      { path: 'verify-email', Component: VerifyEmail },
      { path: 'explore', Component: Explore },
      { path: 'courses', Component: Explore },
      { path: 'test-series', loader: () => redirect('/courses') },
      { path: 'bundles', Component: Explore },
      { path: 'test-series/:seriesId', Component: SeriesDetail },
      { path: 'bundles/:bundleId', Component: BundleDetail },
      { path: 'courses/:courseId', Component: CourseDetail },
      {
        path: 'exam',
        children: [{ index: true, Component: Exam }],
      },
      {
        // These pages show a student's own data, so they need a login
        path: 'student',
        Component: RequireAuth,
        children: [
          // /student is the student's own area
          { index: true, element: createElement(Navigate, { to: '/student/library', replace: true }) },
          {
            path: 'history',
            children: [
              { index: true, Component: History },
              { path: 'wrong-answers', Component: WrongAnswers },
              { path: ':resultId', Component: ResultDetail },
            ],
          },
          {
            path: 'profile',
            Component: Profile,
          },
          { path: 'library', Component: Library },
          { path: 'chat', Component: Chat },
          { path: 'classes', Component: Classes },
          { path: 'progress', Component: MyProgress },
          { path: 'papers', Component: Papers },
          { path: 'account', Component: Account },
          { path: 'invoice/:orderId', Component: Invoice },
          { path: 'checkout/:kind/:id', Component: Checkout },
          { path: 'test-report/:attemptId', Component: TestReportPage },
        ],
      },
    ],
  },
]);

export default routes;

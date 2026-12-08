import { POLICIES } from './policyList';

const HOME = 'Central Institute of Management · Management programmes since 1978';

const PAGES: [RegExp, string][] = [
  [/^\/explore/, 'Explore'],
  [/^\/test-series/, 'Test series'],
  [/^\/courses/, 'Courses'],
  [/^\/bundles/, 'Bundles'],
  [/^\/get-app/, 'Get the app'],
  [/^\/exam(\/|$)/, 'Practice test'],
  [/^\/policies/, 'Terms and policies'],
  ...POLICIES.map((p): [RegExp, string] => [new RegExp(`^${p.path}`), p.title]),
  [/^\/verify/, 'Verify'],
  [/^\/student\/login/, 'Log in'],
  [/^\/student\/sign-up/, 'Create account'],
  [/^\/student\/library/, 'My library'],
  [/^\/student\/test/, 'Test'],
  [/^\/student\/learn/, 'Lesson'],
  [/^\/student\/chat/, 'Chat'],
  [/^\/student\/classes/, 'Live classes'],
  [/^\/student\/progress/, 'My progress'],
  [/^\/student\/papers/, 'Past papers'],
  [/^\/student\/history/, 'My results'],
  [/^\/student/, 'My account'],
];

/** The name shown on the browser tab for a page of the site. */
export function pageTitle(pathname: string) {
  const page = PAGES.find(([at]) => at.test(pathname));
  return page ? `${page[1]} · CIM India` : HOME;
}

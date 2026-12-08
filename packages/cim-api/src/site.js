// One address for the whole app. The staff site answers /admin, /faculty and /developer;
// the student site answers everything else. Real files are served by Cloudflare directly
// (see public/_headers); only page addresses reach this code.

const STAFF = /^\/(admin|faculty|developer)(\/|$)/;

export const shellFor = (pathname) => (STAFF.test(pathname) ? '/_staff/' : '/');

export async function serveSite(env, request, url) {
  if (!env.ASSETS) return new Response('The website has not been built.', { status: 404 });

  const staff = STAFF.test(url.pathname);
  const isFile = /\.[a-z0-9]+$/i.test(url.pathname);
  const res = await env.ASSETS.fetch(isFile ? request : new Request(new URL(shellFor(url.pathname), url), request));

  const headers = new Headers(res.headers);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('X-Frame-Options', staff ? 'DENY' : 'SAMEORIGIN');
  headers.set('Permissions-Policy', `camera=(${staff ? '' : 'self'}), microphone=(), geolocation=()`);
  if (staff) headers.set('X-Robots-Tag', 'noindex, nofollow');
  if (!isFile) headers.set('Cache-Control', 'no-cache');
  return new Response(res.body, { status: res.status, headers });
}

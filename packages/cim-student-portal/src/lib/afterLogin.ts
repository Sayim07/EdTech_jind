// One login page for everyone: where each person goes once they are in.
const STAFF = /^\/(admin|faculty|developer)(?=\/|\?|#|$)/;

export const isStaffPath = (path: string) => STAFF.test(path);

/**
 * `wanted` is the page they were trying to open. It is followed only when it is on this site and
 * their role may open it; otherwise they land on their own home.
 */
export function afterLogin(role: string, wanted?: string | null): string {
  const home = role === 'admin' || role === 'faculty' || role === 'developer' ? `/${role}` : '/';
  if (!wanted || !wanted.startsWith('/') || /^\/[/\\]/.test(wanted) || /^\/(student\/)?login\b/.test(wanted)) return home;
  const panel = wanted.match(STAFF)?.[1];
  if (panel) return role === 'admin' || role === panel ? wanted : home;
  // Staff who only came to log in belong in their panel, not on the public front page
  return wanted === '/' ? home : wanted;
}

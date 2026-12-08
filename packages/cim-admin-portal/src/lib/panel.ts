// The staff site has three areas, each with its own address: /admin, /faculty and /developer.
// They share pages; what differs is who may enter and which sections are offered.

export const PANELS = ['admin', 'faculty', 'developer'] as const;
export type Panel = (typeof PANELS)[number];

export const PANEL_NAMES: Record<Panel, string> = {
  admin: 'Admin',
  faculty: 'Faculty',
  developer: 'Developer',
};

export function panelOf(pathname: string): Panel {
  const first = pathname.split('/')[1];
  return PANELS.find((p) => p === first) ?? 'admin';
}

/** An address inside the area the person is currently in, e.g. panelPath('/courses') */
export const panelPath = (sub = '') => `/${panelOf(window.location.pathname)}${sub}`;

/** The part of the address after /admin, /faculty or /developer */
export const subPath = (pathname: string) => pathname.replace(/^\/(admin|faculty|developer)(?=\/|$)/, '') || '/';

export const isStaff = (role: unknown): role is Panel => PANELS.includes(role as Panel);

/** Admins may open every area; faculty and developers only their own. */
export const canEnter = (role: unknown, panel: Panel) => role === 'admin' || role === panel;

const SUBJECTS = ['physics', 'chemistry', 'biology', 'mathematics'];

/** The faculty pages, and which switched-on area each one needs. Admins choose these per teacher. */
const FACULTY_SECTIONS: Record<string, string | null> = {
  courses: 'courses',
  'test-series': 'courses',
  'question-bank': 'questions',
  review: 'questions',
  questions: 'questions',
  upload: 'questions',
  ...Object.fromEntries(SUBJECTS.map((s) => [s, 'questions'])),
  submissions: 'assignments',
  proctoring: 'proctoring',
  chat: 'chat',
  announcements: 'announcements',
  'live-classes': 'live',
  batches: 'batches',
  papers: 'papers',
  // Reported questions reach every teacher, whatever else is switched off
  feedbacks: null,
};

export const AREA_NAMES: Record<string, string> = {
  courses: 'Courses and test series',
  questions: 'Question bank',
  papers: 'Past papers',
  assignments: 'Assignments',
  proctoring: 'Proctoring',
  announcements: 'Announcements',
  live: 'Live classes',
  batches: 'Batches and attendance',
  chat: 'Chat with students',
};

/** Faculty teach: no revenue, orders, coupons, staff accounts or private messages. `areas` narrows a teacher further. */
export function hasSection(panel: Panel, pathname: string, areas?: string[] | null) {
  const section = subPath(pathname).split('/')[1] ?? '';
  if (section === 'system') return panel === 'developer';
  if (panel !== 'faculty') return true;
  const needs = FACULTY_SECTIONS[section];
  if (needs === null) return true;
  return Boolean(needs) && (!areas || areas.includes(needs!));
}

export function homeOf(panel: Panel, areas?: string[] | null) {
  if (panel !== 'faculty') return `/${panel}`;
  const first = Object.keys(FACULTY_SECTIONS).find((section) => !areas || areas.includes(FACULTY_SECTIONS[section] ?? ''));
  return `/faculty/${first ?? 'feedbacks'}`;
}

// The kinds of account. Each has its own area of the site: /student /parent /faculty /admin /developer
export const ROLES = ['student', 'parent', 'faculty', 'admin', 'developer'];

/** Full control: everything, including money and accounts. */
export const isAdmin = (user) => user?.role === 'admin' || user?.role === 'developer';

/** Teaching staff: courses, tests, question bank, assignments and proctoring. */
export const isTeacher = (user) => isAdmin(user) || user?.role === 'faculty';

/** The parts of the faculty area an admin can switch on or off for each teacher. */
export const AREAS = ['courses', 'questions', 'papers', 'assignments', 'proctoring', 'announcements', 'live', 'batches', 'chat'];

/** May this person work in this area? A teacher with no list saved may work in all of them. */
export const can = (user, area) => isAdmin(user) || (user?.role === 'faculty' && (!user.areas || user.areas.includes(area)));

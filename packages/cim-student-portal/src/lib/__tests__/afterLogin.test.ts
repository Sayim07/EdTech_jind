import { describe, expect, it } from 'vitest';
import { afterLogin } from '../afterLogin';

describe('where a login leads', () => {
  it('sends each role home', () => {
    expect(afterLogin('student')).toBe('/');
    expect(afterLogin('admin', '/')).toBe('/admin');
    expect(afterLogin('faculty')).toBe('/faculty');
    expect(afterLogin('developer')).toBe('/developer');
  });
  it('follows the wanted page only when the role may open it', () => {
    expect(afterLogin('admin', '/faculty/courses')).toBe('/faculty/courses');
    expect(afterLogin('faculty', '/admin/payments')).toBe('/faculty');
    expect(afterLogin('student', '/admin')).toBe('/');
    expect(afterLogin('student', '/student/library')).toBe('/student/library');
  });
  it('never leaves the site or loops back to the login page', () => {
    for (const bad of ['//evil.test', '/\\evil.test', 'https://evil.test', '/login', '/student/login?x=1']) {
      expect(afterLogin('student', bad)).toBe('/');
    }
  });
});

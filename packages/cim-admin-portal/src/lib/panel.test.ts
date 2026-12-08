import { describe, expect, it } from 'vitest';
import { canEnter, hasSection, homeOf, panelOf, subPath } from './panel';

describe('staff areas', () => {
  it('reads the area from the address', () => {
    expect(panelOf('/faculty/courses')).toBe('faculty');
    expect(panelOf('/developer')).toBe('developer');
    expect(panelOf('/')).toBe('admin');
    expect(subPath('/faculty/courses/new')).toBe('/courses/new');
    expect(subPath('/admin')).toBe('/');
  });

  it('lets admins everywhere and others only into their own area', () => {
    expect(canEnter('admin', 'developer')).toBe(true);
    expect(canEnter('faculty', 'faculty')).toBe(true);
    expect(canEnter('faculty', 'admin')).toBe(false);
    expect(canEnter('developer', 'faculty')).toBe(false);
    expect(canEnter('user', 'faculty')).toBe(false);
    expect(canEnter(undefined, 'admin')).toBe(false);
  });

  it('keeps money and accounts out of the faculty area', () => {
    for (const path of ['/faculty', '/faculty/payments', '/faculty/coupons', '/faculty/users', '/faculty/messages', '/faculty/system', '/faculty/fees', '/faculty/settings', '/faculty/students'])
      expect(hasSection('faculty', path)).toBe(false);
    expect(hasSection('faculty', '/faculty/courses')).toBe(true);
    expect(hasSection('faculty', '/faculty/management')).toBe(true);
    expect(hasSection('faculty', '/faculty/chat')).toBe(true);
    expect(hasSection('faculty', '/faculty/batches')).toBe(true);
    expect(hasSection('developer', '/developer/system')).toBe(true);
    expect(hasSection('admin', '/admin/system')).toBe(false);
    expect(hasSection('faculty', '/faculty/courses', ['questions'])).toBe(false);
    expect(hasSection('faculty', '/faculty/upload', ['questions'])).toBe(true);
    expect(homeOf('faculty', ['chat'])).toBe('/faculty/chat');
  });
});

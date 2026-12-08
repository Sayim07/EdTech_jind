import { describe, expect, it } from 'vitest';
import { isBlockedKey, protectContent } from '@/lib/protect';

const press = (key: string, more: Partial<KeyboardEvent> = {}) => ({ key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...more });

describe('content protection', () => {
  it('blocks saving, view source and inspect shortcuts but not ordinary typing', () => {
    expect(isBlockedKey(press('F12'))).toBe(true);
    expect(isBlockedKey(press('I', { ctrlKey: true, shiftKey: true }))).toBe(true);
    expect(isBlockedKey(press('s', { ctrlKey: true }))).toBe(true);
    expect(isBlockedKey(press('u', { metaKey: true }))).toBe(true);
    expect(isBlockedKey(press('c', { ctrlKey: true }))).toBe(false);
    expect(isBlockedKey(press('p', { ctrlKey: true }), true)).toBe(false);
    expect(isBlockedKey(press('s'))).toBe(false);
  });

  it('stops right-click and copy on the page, not in a form field', () => {
    document.body.innerHTML = '<p>question</p><input />';
    protectContent();
    const fire = (el: Element, name: string) => {
      const e = new Event(name, { bubbles: true, cancelable: true });
      el.dispatchEvent(e);
      return e.defaultPrevented;
    };
    expect(fire(document.querySelector('p')!, 'contextmenu')).toBe(true);
    expect(fire(document.querySelector('p')!, 'copy')).toBe(true);
    expect(fire(document.querySelector('input')!, 'copy')).toBe(false);
  });
});

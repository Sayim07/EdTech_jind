import { describe, expect, it } from 'vitest';
import { POLICY_TEXT } from '@/pages/legal/policies';
import { pageTitle } from '../pageTitle';
import { POLICIES } from '../policyList';

describe('policy pages', () => {
  it('names the browser tab after each policy', () => {
    for (const p of POLICIES) expect(pageTitle(p.path)).toBe(`${p.title} · CIM India`);
    expect(pageTitle('/exam')).toBe('Practice test · CIM India');
  });

  it('only links to policies that exist, apart from the account page', () => {
    const known: string[] = [...POLICIES.map((p) => p.path), '/student/account'];
    for (const doc of Object.values(POLICY_TEXT)) for (const l of doc.links ?? []) expect(known).toContain(l.to);
  });
});

import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Header } from '../Header';
import { MobileBottomNav } from '../MobileBottomNav';
import { StudentDashboardWidget } from '../Home/StudentDashboardWidget';

vi.mock('@/store/auth', () => ({
  useAuthStore: () => ({
    user: null,
    loading: false,
    signOut: vi.fn(),
  }),
}));

afterEach(cleanup);

describe('login entry points for guests', () => {
  it.each([
    ['header', Header],
    ['mobile navigation', MobileBottomNav],
    ['student dashboard', StudentDashboardWidget],
  ])('the %s links to /student/login', (_name, Component) => {
    render(
      <MemoryRouter>
        <Component />
      </MemoryRouter>,
    );

    const login = screen.getByRole('link', { name: 'Login' });
    expect(login).toHaveAttribute('href', '/student/login');
  });

  it('the header offers sign up at /student/sign-up', () => {
    render(
      <MemoryRouter>
        <Header />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: 'Sign up' })).toHaveAttribute(
      'href',
      '/student/sign-up',
    );
  });
});

import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router';

function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/** Scrolls to a section on the home page, navigating there first when needed. */
export function useGoToSection() {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  return useCallback(
    (id: string) => {
      if (pathname === '/') {
        scrollToId(id);
        return;
      }
      navigate('/');
      setTimeout(() => scrollToId(id), 300);
    },
    [pathname, navigate],
  );
}

import { useEffect, useState } from 'react';
import api from '../api/axios';

export function useTheme(initialTheme = 'light') {
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('theme') || initialTheme;
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggle = async () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    try { await api.patch('/auth/me/theme/', { theme: next }); } catch (_) {}
  };

  return { theme, toggle };
}
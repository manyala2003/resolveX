import { useTheme } from '../hooks/useTheme';

export default function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <button onClick={toggle} className="btn btn-ghost btn-icon" title="Toggle dark mode" style={{ fontSize: 16 }}>
      {theme === 'dark' ? '☀️' : '🌙'}
    </button>
  );
}
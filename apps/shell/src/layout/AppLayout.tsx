import { NavLink, Outlet } from 'react-router';
import './AppLayout.css';

const navItems = [
  { to: '/', label: 'Home', end: true },
  { to: '/catalog', label: 'Catalog', end: false },
];

export function AppLayout() {
  return (
    <div className="app">
      <header className="app__header">
        <span className="app__logo">Integrations Hub</span>
        <nav className="app__nav" aria-label="Main">
          {navItems.map(({ to, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                isActive ? 'app__nav-link app__nav-link--active' : 'app__nav-link'
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="app__content">
        <Outlet />
      </main>
    </div>
  );
}

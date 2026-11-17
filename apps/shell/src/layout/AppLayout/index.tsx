import cn from 'classnames';
import { NavLink, Outlet } from 'react-router';
import styles from './index.css';

const navItems = [
  { to: '/', label: 'Home', end: true },
  { to: '/catalog', label: 'Catalog', end: false },
];

export function AppLayout() {
  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <span className={styles.logo}>Integrations Hub</span>
        <nav className={styles.nav} aria-label="Main">
          {navItems.map(({ to, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => cn(styles.navLink, isActive && styles.navLinkActive)}
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className={styles.content}>
        <Outlet />
      </main>
    </div>
  );
}

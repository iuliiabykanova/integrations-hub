import cn from 'classnames';
import { useTranslation } from 'react-i18next';
import { NavLink, Outlet } from 'react-router';
import { LanguageSwitcher } from '../LanguageSwitcher';
import styles from './index.module.css';

const navItems = [
  { to: '/', labelKey: 'nav.home', end: true },
  { to: '/catalog', labelKey: 'nav.catalog', end: false },
] as const;

export function AppLayout() {
  const { t } = useTranslation();

  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <span className={styles.logo}>{t('app.title')}</span>
        <nav className={styles.nav} aria-label={t('nav.label')}>
          {navItems.map(({ to, labelKey, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => cn(styles.navLink, isActive && styles.navLinkActive)}
            >
              {t(labelKey)}
            </NavLink>
          ))}
        </nav>
        <div className={styles.headerEnd}>
          <LanguageSwitcher />
        </div>
      </header>
      <main className={styles.content}>
        <Outlet />
      </main>
    </div>
  );
}

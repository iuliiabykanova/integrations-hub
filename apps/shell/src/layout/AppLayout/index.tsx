import cn from 'classnames';
import { useTranslation } from 'react-i18next';
import { NavLink, Outlet, useNavigation } from 'react-router';
import { LanguageSwitcher } from '../LanguageSwitcher';
import { Notifications } from '../Notifications';
import styles from './index.module.css';

const navItems = [
  { to: '/', labelKey: 'nav.home', end: true },
  { to: '/catalog', labelKey: 'nav.catalog', end: false },
  { to: '/developer', labelKey: 'nav.developer', end: false },
] as const;

export function AppLayout() {
  const { t } = useTranslation();
  // "loading" while a route's loader (e.g. a remote) is running after a link click.
  const isLoading = useNavigation().state === 'loading';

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
        {isLoading && <div className={styles.progress} aria-hidden="true" />}
      </header>
      {/* Always rendered, so screen readers announce the change when loading starts. */}
      <div className={styles.visuallyHidden} role="status" aria-live="polite">
        {isLoading ? t('app.loading') : ''}
      </div>
      <main className={styles.content}>
        <Outlet />
      </main>
      <Notifications />
    </div>
  );
}
